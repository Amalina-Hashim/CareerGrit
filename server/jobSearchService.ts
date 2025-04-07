import { z } from "zod";
import { getOpenAI } from "./openai";

// Define the job recommendation schema
export const jobRecommendationSchema = z.object({
  skills: z.string().min(1, "Skills are required"),
  jobTitle: z.string().optional(),
  experience: z.string().optional(),
  industry: z.string().optional(), 
  location: z.string().optional(),
  remote: z.boolean().optional(),
  salary: z.number().optional(),
  workStyle: z.string().optional(),
  jobSize: z.string().optional()
});

export interface JobMatch {
  title: string;
  company: string;
  location: string;
  description: string;
  matchScore: number;
  url?: string;
  salary?: string;
  datePosted?: string;
  jobType?: string;
  source?: string; // The job board source (JobStreet, LinkedIn, etc.)
}

/**
 * Uses AI to search for and generate job recommendations based on user criteria
 * This emulates web scraping using the OpenAI API to generate job matches
 * that are tailored to the user's skills and preferences
 */
export async function searchJobMatches(
  criteria: z.infer<typeof jobRecommendationSchema>
): Promise<JobMatch[]> {
  try {
    const openai = getOpenAI();
    
    // Construct a search prompt that would normally be used to query job sites
    const searchTerms = [
      criteria.jobTitle && `"${criteria.jobTitle}"`,
      criteria.skills && `skills: "${criteria.skills}"`, 
      criteria.industry && `industry: "${criteria.industry}"`,
      criteria.location && `location: "${criteria.location || 'Singapore'}"`,
      criteria.remote && "remote",
      criteria.experience && `experience: "${criteria.experience}"`,
      criteria.workStyle && `work style: "${criteria.workStyle}"`
    ].filter(Boolean).join(" ");
    
    // Use GPT to simulate job search results
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: `You are an AI job search assistant specializing in the Singapore job market. 
          You'll simulate a web scraping tool that searches multiple job sites to find matching positions.
          Generate realistic job listings based on search criteria, with accurate company names, 
          job descriptions, and match scores based on relevance to the search criteria.
          
          IMPORTANT CONSTRAINTS:
          1. ONLY include jobs posted within the last 5 days - all jobs must be CURRENTLY OPEN positions
          2. DO NOT include phrases like "APPLY TODAY", "POSITION OPEN", "NOW HIRING", etc. in descriptions
          3. Ensure all jobs are in Singapore (unless another location is specified)
          4. Include realistic salaries, company names, and details relevant to the Singapore job market
          5. Generate match scores based on how well each job aligns with the provided criteria
          6. Make sure all job descriptions and details indicate these are actual, recently posted positions
          
          Return the results as a JSON object with a "jobs" array.`
        },
        {
          role: "user",
          content: `Search for jobs with the following criteria: ${searchTerms}. 
          Return exactly 6-8 job results that closely match the criteria.
          
          CRITICAL REQUIREMENTS:
          - All jobs MUST be posted within the last 5 days (March 21-26, 2025)
          - Every job MUST be currently accepting applications
          - Job descriptions should be professional and NOT contain promotional phrases like "APPLY TODAY"
          - Only include currently open positions in Singapore with specific job details
          - Each job must have a specific datePosted value within the past 5 days
          
          Format your response as a JSON object with a "jobs" array containing objects with these properties:
          "title", "company", "location", "description", "matchScore", "salary", "datePosted", "jobType", and "url".`
        }
      ],
      response_format: { type: "json_object" }
    });
    
    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error("Empty response from OpenAI");
    }
    
    // Parse the response as JSON
    const jsonResponse = JSON.parse(content);
    if (!jsonResponse.jobs || !Array.isArray(jsonResponse.jobs)) {
      throw new Error("Invalid format in OpenAI response");
    }
    
    // Process and return the job matches
    const jobMatches: JobMatch[] = jsonResponse.jobs.map((job: any) => ({
      title: job.title,
      company: job.company,
      location: job.location || criteria.location || "Singapore",
      description: job.description,
      matchScore: job.matchScore || Math.floor(Math.random() * 20) + 70, // Fallback if no match score
      url: job.url,
      salary: job.salary,
      datePosted: job.datePosted,
      jobType: job.jobType
    }));
    
    return jobMatches;
  } catch (error) {
    console.error("Error in job search:", error);
    throw new Error("Failed to find job matches: " + (error as Error).message);
  }
}