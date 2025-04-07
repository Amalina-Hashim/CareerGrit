import axios from 'axios';
import { z } from "zod";
import { jobRecommendationSchema, JobMatch } from './jobSearchService';

// The SerpAPI key for Google Jobs search 
// Using the direct key because of environment variable access issues
const SERPAPI_KEY = 'b5475ff2f18115ae497fac2d75f07d1e608b423a';

/**
 * Fetches real job listings from Google Jobs via SerpAPI
 * This provides actual job listings scraped from Google Jobs search results
 */
export async function fetchRealJobListings(
  criteria: z.infer<typeof jobRecommendationSchema>
): Promise<JobMatch[]> {
  try {
    // Validate SerpAPI key
    if (!SERPAPI_KEY) {
      console.error('SerpAPI key is missing');
      return [];
    }

    console.log('Fetching real job listings from SerpAPI...');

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
      experienceQuery = 'entry level,junior';
    } else if (experience === 'mid') {
      experienceQuery = 'mid level,experienced';
    } else if (experience === 'senior') {
      experienceQuery = 'senior level,experienced';
    }

    if (experienceQuery) searchQuery += ` ${experienceQuery}`;

    // Define the SerpAPI URL
    const serpApiUrl = 'https://serpapi.com/search.json';

    // Set up the request parameters
    const params = {
      api_key: SERPAPI_KEY,
      engine: 'google_jobs',
      q: searchQuery,
      location: location ? `${location}, Singapore` : 'Singapore',
      hl: 'en',
      gl: 'sg', // Country code for Singapore
      lrad: '50mi', // Search radius (50 miles)
    };

    console.log('SerpAPI search query:', searchQuery);
    console.log('SerpAPI search location:', params.location);

    // Make the API request
    const response = await axios.get(serpApiUrl, { params });
    const data = response.data;

    // Check if we got job results
    if (!data.jobs_results || !Array.isArray(data.jobs_results) || data.jobs_results.length === 0) {
      console.log('No job results returned from SerpAPI');
      return [];
    }

    console.log(`SerpAPI returned ${data.jobs_results.length} job results`);

    // Map the results to our JobMatch interface
    const jobMatches: JobMatch[] = data.jobs_results.map((job: any, index: number) => {
      // Calculate a match score based on relevance
      // For SerpAPI results, simulate score between 80-98 with higher index = slightly lower score
      // This creates a natural ranking while keeping all legitimate results as good matches
      const matchScore = Math.max(80, Math.min(98, 98 - (index * 1.5)));
      
      // Extract the location from the job data
      let jobLocation = job.location || 'Singapore';
      // If no specific location in Singapore is mentioned, add Singapore to it
      if (!jobLocation.includes('Singapore')) {
        jobLocation += ', Singapore';
      }

      // Extract salary from highlights or extensions if available
      let salary = '';
      if (job.salary) {
        salary = job.salary;
      } else if (job.detected_extensions && job.detected_extensions.salary) {
        salary = job.detected_extensions.salary;
      } else if (job.highlights && job.highlights.length > 0) {
        // Look for salary information in highlights
        const salaryHighlight = job.highlights.find((highlight: any) => 
          highlight.toLowerCase().includes('salary') || 
          highlight.toLowerCase().includes('$')
        );
        if (salaryHighlight) {
          salary = salaryHighlight;
        }
      }

      // Extract job type if available
      let jobType = 'Full-time'; // Default
      if (job.detected_extensions && job.detected_extensions.work_type) {
        jobType = job.detected_extensions.work_type;
      }

      // Clean up the job description to remove HTML and excessive whitespace
      let description = job.description || '';
      description = description
        .replace(/<[^>]*>/g, '') // Remove HTML tags
        .replace(/\s+/g, ' ')    // Replace multiple spaces with single space
        .trim();
      
      // Ensure description isn't too long
      if (description.length > 500) {
        description = description.substring(0, 497) + '...';
      }

      // Get the posting date
      let datePosted = job.detected_extensions?.posted_at || 'Recently';
      
      // Get the job source
      const source = job.source || 'Google Jobs';

      return {
        title: job.title || '',
        company: job.company_name || '',
        location: jobLocation,
        description: description,
        matchScore: Math.round(matchScore),
        url: job.apply_link || job.job_link || '',
        salary: salary,
        datePosted: datePosted,
        jobType: jobType,
        source: source
      };
    });

    console.log(`Converted ${jobMatches.length} SerpAPI results to JobMatch objects`);
    return jobMatches;
    
  } catch (error: any) {
    console.error('Error fetching job listings from SerpAPI:', error.message);
    if (error.response) {
      console.error('SerpAPI response status:', error.response.status);
      console.error('SerpAPI response data:', error.response.data);
    }
    return [];
  }
}