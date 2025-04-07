import axios from 'axios';
import { z } from "zod";
import { jobRecommendationSchema, JobMatch } from './jobSearchService';

// The Serper.dev API key for Google search
const SERPER_API_KEY = 'b5475ff2f18115ae497fac2d75f07d1e608b423a';

/**
 * Fetches real job listings from Google using Serper.dev API
 * This provides actual job listings scraped from Google search results
 */
export async function fetchRealJobListings(
  criteria: z.infer<typeof jobRecommendationSchema>
): Promise<JobMatch[]> {
  try {
    // Validate Serper API key
    if (!SERPER_API_KEY) {
      console.error('Serper API key is missing');
      return [];
    }

    console.log('Fetching real job listings from Serper.dev...');

    // Construct search query
    const jobTitle = criteria.jobTitle || '';
    const location = criteria.location || 'Singapore'; // Default to Singapore
    const industry = criteria.industry && criteria.industry !== 'any' ? criteria.industry : '';
    const remote = criteria.remote ? 'remote' : '';
    const experience = criteria.experience || 'mid';

    // Build search query
    let searchQuery = jobTitle;
    if (industry) searchQuery += ` ${industry}`;
    if (remote) searchQuery += ` ${remote}`;

    // Map experience level to search terms
    let experienceQuery = '';
    if (experience === 'entry') {
      experienceQuery = 'entry level junior';
    } else if (experience === 'mid') {
      experienceQuery = 'mid level experienced';
    } else if (experience === 'senior') {
      experienceQuery = 'senior level experienced';
    }

    if (experienceQuery) searchQuery += ` ${experienceQuery}`;

    // Add location to make it specific to Singapore jobs
    searchQuery += ` jobs in ${location ? location + ',' : ''} Singapore`;

    // Define the Serper.dev API URL for organic search
    const serperUrl = 'https://google.serper.dev/search';

    // Prepare the request data
    const requestData = {
      q: searchQuery,
      gl: 'sg', // Country code for Singapore
      hl: 'en', // Language: English
      num: 10   // Number of results
    };

    console.log('Serper.dev search query:', searchQuery);

    // Make the API request
    const response = await axios.post(serperUrl, requestData, {
      headers: {
        'X-API-KEY': SERPER_API_KEY,
        'Content-Type': 'application/json'
      }
    });
    
    const data = response.data;

    // Check if we got organic results
    if (!data.organic || !Array.isArray(data.organic) || data.organic.length === 0) {
      console.log('No organic results returned from Serper.dev');
      return [];
    }

    console.log(`Serper.dev returned ${data.organic.length} organic results`);

    // Filter results to likely job listings
    const jobResults = data.organic.filter((result: any) => {
      const title = (result.title || '').toLowerCase();
      const snippet = (result.snippet || '').toLowerCase();
      
      // Only include if it's likely a job listing
      return (
        (title.includes('job') || title.includes('career') || title.includes('hiring') || title.includes('position')) &&
        !title.includes('not hiring') &&
        !title.includes('no longer')
      );
    });

    if (jobResults.length === 0) {
      console.log('No job-related results filtered from Serper.dev results');
      return [];
    }

    console.log(`Filtered ${jobResults.length} job-related results from Serper.dev`);

    // Map the results to our JobMatch interface
    const jobMatches: JobMatch[] = jobResults.map((result: any, index: number) => {
      // Calculate a match score based on relevance
      // For Serper.dev results, simulate score between 80-98 with higher index = slightly lower score
      const matchScore = Math.max(80, Math.min(98, 98 - (index * 1.5)));
      
      // Extract the title - clean it up
      let title = result.title || '';
      // Remove site name from title if present (e.g., "Job Title - LinkedIn")
      const titleParts = title.split(' - ');
      if (titleParts.length > 1) {
        // Check if the last part is a known job site
        const lastPart = titleParts[titleParts.length - 1].toLowerCase();
        if (lastPart.includes('linkedin') || lastPart.includes('indeed') || lastPart.includes('jobstreet') || 
            lastPart.includes('glassdoor') || lastPart.includes('mycareersfuture')) {
          title = titleParts.slice(0, -1).join(' - ');
        }
      }
      
      // Extract company and title from the job listing if possible
      let company = '';
      if (title.includes(' at ')) {
        const parts = title.split(' at ');
        title = parts[0].trim();
        company = parts[1].trim();
      }
      
      // Set default location to Singapore
      let jobLocation = 'Singapore';
      
      // Try to extract a more specific location from the snippet
      const snippet = result.snippet || '';
      const locationMatches = snippet.match(/in ([A-Za-z\s]+), Singapore/);
      if (locationMatches && locationMatches[1]) {
        jobLocation = `${locationMatches[1]}, Singapore`;
      }

      // Extract source
      const url = result.link || '';
      let source = 'Google Jobs';
      
      if (url.includes('linkedin.com')) {
        source = 'LinkedIn';
      } else if (url.includes('indeed.com')) {
        source = 'Indeed';
      } else if (url.includes('jobstreet.com')) {
        source = 'JobStreet';
      } else if (url.includes('mycareersfuture.gov.sg')) {
        source = 'MyCareersFuture';
      } else if (url.includes('glassdoor.com')) {
        source = 'Glassdoor';
      } else if (url.includes('monster.com')) {
        source = 'Monster';
      }

      // Make snippets more job-description like
      let description = snippet;
      // Remove "..." at beginning
      description = description.replace(/^\.\.\./, '').trim();
      // Format as job description if it's not already
      if (!description.toLowerCase().includes('responsibilities') && 
          !description.toLowerCase().includes('requirements') &&
          !description.toLowerCase().includes('looking for') &&
          !description.toLowerCase().includes('seeking')) {
            
        description = `${title} position in ${company || 'Singapore'}. ${description}`;
      }
      
      // Ensure description isn't too long
      if (description.length > 500) {
        description = description.substring(0, 497) + '...';
      }

      // Extract job type and salary information from snippet if possible
      let jobType = 'Full-time'; // Default
      let salary = '';
      
      if (snippet.toLowerCase().includes('part-time') || snippet.toLowerCase().includes('part time')) {
        jobType = 'Part-time';
      } else if (snippet.toLowerCase().includes('contract')) {
        jobType = 'Contract';
      } else if (snippet.toLowerCase().includes('freelance')) {
        jobType = 'Freelance';
      } else if (snippet.toLowerCase().includes('internship')) {
        jobType = 'Internship';
      }
      
      // Try to extract salary information using regex
      const salaryRegex = /S?\\$\s?[\d,]+([\s-]+[\d,]+)?(\/month|\/year|\/hr|\/hour|per month|per year|per hour|per annum|\/annum|k|K)/;
      const salaryMatch = snippet.match(salaryRegex);
      if (salaryMatch) {
        salary = salaryMatch[0];
      }

      return {
        title: title,
        company: company || `Singapore ${industry || 'Technology'} Company`,
        location: jobLocation,
        description: description,
        matchScore: Math.round(matchScore),
        url: url,
        salary: salary,
        datePosted: 'Recently', // Serper doesn't provide posting dates
        jobType: jobType,
        source: source
      };
    });

    console.log(`Converted ${jobMatches.length} Serper.dev results to JobMatch objects`);
    return jobMatches;
    
  } catch (error: any) {
    console.error('Error fetching job listings from Serper.dev:', error.message);
    if (error.response) {
      console.error('Serper.dev response status:', error.response.status);
      console.error('Serper.dev response data:', error.response.data);
    }
    return [];
  }
}