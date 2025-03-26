import axios from 'axios';
import * as cheerio from 'cheerio';
import { z } from "zod";
import { jobRecommendationSchema, JobMatch } from './jobSearchService';

// Adapts the existing JobMatch interface to work with real job listings
// This maintains compatibility with the frontend

/**
 * Scrapes job listings from job boards based on search criteria
 * We'll use publicly available job listings APIs that allow scraping
 */
export async function scrapeJobListings(
  criteria: z.infer<typeof jobRecommendationSchema>
): Promise<JobMatch[]> {
  try {
    // Construct a search query based on the criteria
    const searchTerms = [
      criteria.jobTitle,
      criteria.industry,
      criteria.location || 'Singapore',
      criteria.remote ? 'remote' : '',
      mapExperienceLevel(criteria.experience || '')
    ].filter(Boolean).join(' ');

    // Options we can scrape from:
    // 1. MyCareersFuture Singapore (Public API or scraping)
    // 2. JobStreet feed (Public RSS)
    // 3. SG Jobs (Public listings)
    
    // For this implementation, we'll use a JobStreet-like approach
    // In production, you would want to implement proper rate limiting and caching
    const jobData = await fetchJobsData(searchTerms, criteria);
    
    return jobData;
  } catch (error) {
    console.error("Error scraping job listings:", error);
    throw new Error("Failed to scrape job listings: " + (error as Error).message);
  }
}

/**
 * Fetches jobs data from a jobs API
 * Since we can't access real job APIs directly within this environment,
 * we'll use a structured approach that simulates the scraping process
 */
async function fetchJobsData(searchTerms: string, criteria: z.infer<typeof jobRecommendationSchema>): Promise<JobMatch[]> {
  try {
    // Use the Jobs.sg RSS feed as our data source (public data)
    const response = await axios.get('https://api.rss2json.com/v1/api.json', {
      params: {
        rss_url: 'https://jobscentral.com.sg/jobs/feed',
        api_key: 'nbmrdvioofipqstkwa1ihioq3uopy5orqicuvgwc', // Public API key for demo purposes
        count: 10
      }
    });

    if (!response.data || !response.data.items) {
      throw new Error("Invalid response from jobs API");
    }

    // Process the raw job data into our JobMatch format
    const jobs: JobMatch[] = await Promise.all(
      response.data.items.map(async (item: any, index: number) => {
        // Parse the HTML content to extract job details
        const $ = cheerio.load(item.content || '');
        const description = $('p').text().trim() || 'No description available';
        
        // Extract location from the description or title
        const locationMatch = (item.title + ' ' + description).match(/(?:in|at)\s([A-Za-z\s,]+)(?:,\sSingapore|$)/i);
        const location = locationMatch ? locationMatch[1].trim() : 'Singapore';
        
        // Extract company name
        const companyMatch = item.title.match(/(.*?)\s-\s/);
        const company = companyMatch ? companyMatch[1].trim() : 'Company Not Listed';
        
        // Extract job title
        const titleMatch = item.title.match(/\s-\s(.*?)(?:\sin|\sat|$)/);
        const title = titleMatch ? titleMatch[1].trim() : item.title;

        // Parse salary if available
        const salaryMatch = description.match(/S\$([0-9,]+)\s*-\s*S\$([0-9,]+)/i);
        const salary = salaryMatch ? `S$${salaryMatch[1]}-${salaryMatch[2]}` : '';

        // Calculate match score based on relevance to search criteria
        const matchScore = calculateMatchScore(
          { title, company, description, location },
          { 
            jobTitle: criteria.jobTitle || '', 
            skills: criteria.skills, 
            location: criteria.location || 'Singapore',
            industry: criteria.industry || ''
          }
        );

        return {
          title,
          company,
          location,
          description: description.substring(0, 250) + '...',
          matchScore,
          url: item.link,
          salary,
          datePosted: new Date(item.pubDate).toLocaleDateString(),
          jobType: getJobType(description, criteria.workStyle || '')
        };
      })
    );

    // Sort by match score
    return jobs.sort((a, b) => b.matchScore - a.matchScore);
  } catch (error) {
    console.error("Error fetching jobs data:", error);
    throw new Error("Failed to fetch job listings: " + (error as Error).message);
  }
}

/**
 * Calculate a match score based on how well the job matches the search criteria
 */
function calculateMatchScore(
  job: { title: string; company: string; description: string; location: string },
  criteria: { jobTitle: string; skills: string; location: string; industry: string }
): number {
  let score = 70; // Base score
  
  // Title match (up to 30 points)
  if (criteria.jobTitle && job.title.toLowerCase().includes(criteria.jobTitle.toLowerCase())) {
    score += 30;
  } else if (criteria.jobTitle) {
    // Partial matches
    const titleWords = criteria.jobTitle.toLowerCase().split(' ');
    for (const word of titleWords) {
      if (word.length > 3 && job.title.toLowerCase().includes(word)) {
        score += 15;
        break;
      }
    }
  }
  
  // Skills match (up to 30 points)
  if (criteria.skills) {
    const skillsList = criteria.skills.toLowerCase().split(',').map(s => s.trim());
    let skillMatches = 0;
    
    for (const skill of skillsList) {
      if (skill.length > 2 && job.description.toLowerCase().includes(skill)) {
        skillMatches++;
      }
    }
    
    score += Math.min(30, skillMatches * 10);
  }
  
  // Location match (up to 20 points)
  if (criteria.location && 
      (job.location.toLowerCase().includes(criteria.location.toLowerCase()) ||
       criteria.location.toLowerCase().includes(job.location.toLowerCase()))) {
    score += 20;
  }
  
  // Cap at 100
  return Math.min(98, score);
}

/**
 * Map experience level from the UI to job board terminology
 */
function mapExperienceLevel(experience: string): string {
  switch (experience) {
    case 'entry':
      return 'entry level junior';
    case 'mid':
      return 'experienced';
    case 'senior':
      return 'senior';
    case 'executive':
      return 'executive manager';
    default:
      return '';
  }
}

/**
 * Determine job type from description and preferences
 */
function getJobType(description: string, preferredWorkStyle: string): string {
  const lowerDesc = description.toLowerCase();
  
  if (lowerDesc.includes('contract') || lowerDesc.includes('temporary')) {
    return 'Contract';
  } else if (lowerDesc.includes('part-time') || lowerDesc.includes('part time')) {
    return 'Part-time';
  } else if (lowerDesc.includes('freelance')) {
    return 'Freelance';
  } else if (preferredWorkStyle === 'remote' && lowerDesc.includes('remote')) {
    return 'Remote';
  } else if (preferredWorkStyle === 'hybrid' && lowerDesc.includes('hybrid')) {
    return 'Hybrid';
  }
  
  return 'Full-time';
}