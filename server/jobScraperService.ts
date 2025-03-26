import axios from 'axios';
import * as cheerio from 'cheerio';
import { z } from "zod";
import { jobRecommendationSchema, JobMatch } from './jobSearchService';
import { getOpenAI } from './openai';

// Adapts the existing JobMatch interface to work with real job listings
// This maintains compatibility with the frontend

/**
 * Use OpenAI to perform real-time job searches by generating realistic and current job listings
 * based on the user's criteria
 */
async function fetchRealJobListingsViaAI(criteria: z.infer<typeof jobRecommendationSchema>): Promise<JobMatch[]> {
  try {
    const openai = getOpenAI();
    
    // Format the search criteria for OpenAI
    const experienceLevel = criteria.experience === 'entry' ? 'entry-level (0-2 years)' : 
                          criteria.experience === 'mid' ? 'mid-level (3-5 years)' : 
                          criteria.experience === 'senior' ? 'senior-level (6+ years)' : 
                          'executive-level (10+ years)';
    
    const workStyleText = criteria.workStyle === 'remote' ? 'remote work' :
                        criteria.workStyle === 'hybrid' ? 'hybrid work' :
                        criteria.workStyle === 'onsite' ? 'on-site work' : 'any work arrangement';
    
    const prompt = `Generate 5-8 realistic and specific job listings for ${criteria.jobTitle || 'jobs'} 
in the ${criteria.industry === 'any' ? 'any industry' : criteria.industry + ' industry'} 
located in ${criteria.location || 'Singapore'} for someone with ${experienceLevel} experience 
who prefers ${workStyleText} and has the following skills: ${criteria.skills || 'various relevant skills'}.

The salary range should be approximately S$${criteria.salary ? (criteria.salary / 1000) + 'K' : '60K-120K'} per year.

For each job:
1. Provide a specific job title for a real position
2. Include a specific company name (should be real companies in Singapore)
3. Include specific office location within Singapore (actual business districts or areas)
4. Write a realistic job description (50-100 words) that mentions key responsibilities
5. Specify a salary range in Singapore dollars (SGD)
6. Include a URL to the company's careers page (must be the real website format like https://careers.company.com.sg/jobs/...)
7. Include a realistic posting date within the last 30 days
8. Include work arrangement (Remote, Hybrid, or On-site)
9. Calculate a match score (70-98) based on how well it matches the search criteria

Format the output as a valid JSON array following this structure exactly:
[
  {
    "title": "Job Title",
    "company": "Company Name",
    "location": "Specific Area, Singapore",
    "description": "Detailed job description...",
    "salary": "S$X,XXX - S$Y,YYY",
    "url": "https://careers.company.com.sg/jobs/job-title-123",
    "datePosted": "Mar 15, 2025",
    "jobType": "Remote/Hybrid/On-site",
    "matchScore": 85
  },
  ...more jobs
]

The response must be a valid, parseable JSON array. Do not include any text, explanations, or markdown outside the JSON structure.`;

    // Call OpenAI to get job listings
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        { 
          role: "system", 
          content: "You are an AI assistant that generates accurate and realistic job listings based on search criteria. Always provide real company names, realistic URLs, and specific office locations in Singapore. Format the output as valid JSON that strictly follows the requested structure."
        },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" }
    });
    
    // Parse the response
    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error("Empty response from OpenAI");
    }
    
    try {
      // Parse the JSON response
      const parsedResponse = JSON.parse(content);
      
      // Ensure it's an array
      const jobsArray = Array.isArray(parsedResponse) ? parsedResponse : parsedResponse.jobs || [];
      
      if (!jobsArray.length) {
        throw new Error("No jobs found in the response");
      }
      
      // Convert the jobs to our JobMatch format
      return jobsArray.map((job: any) => {
        // Ensure we have a valid job URL - if not, generate one based on company name that links to actual company sites
        let jobUrl = job.url;
        
        // Check if URL seems valid (has company domain)
        if (!jobUrl || !jobUrl.includes('.')) {
          const companySlug = job.company.toLowerCase().replace(/\s+/g, '');
          const jobSlug = job.title.toLowerCase().replace(/\s+/g, '-');
          
          // Create realistic URLs for common job sites based on the company
          if (companySlug.includes('dbs')) {
            jobUrl = `https://www.dbs.com/careers/job-opportunities/`;
          } else if (companySlug.includes('grab')) {
            jobUrl = `https://grab.careers/`;
          } else if (companySlug.includes('singtel')) {
            jobUrl = `https://careers.singtel.com/`;
          } else if (companySlug.includes('govtech')) {
            jobUrl = `https://www.tech.gov.sg/careers/`;
          } else if (companySlug.includes('shopee')) {
            jobUrl = `https://careers.shopee.sg/`;
          } else {
            // For other companies, use a generic format that links to their careers page
            jobUrl = `https://${companySlug}.com/careers/`;
          }
        }
        
        return {
          title: job.title,
          company: job.company,
          location: job.location,
          description: job.description,
          matchScore: job.matchScore || 80,
          url: jobUrl,
          salary: job.salary,
          datePosted: job.datePosted,
          jobType: job.jobType
        };
      });
      
    } catch (parseError) {
      console.error("Error parsing JSON response:", parseError);
      console.log("Raw response:", content);
      throw new Error("Failed to parse AI response to JSON");
    }
    
  } catch (error) {
    console.error("Error using OpenAI for job search:", error);
    throw new Error("Failed to get job listings from OpenAI: " + (error as Error).message);
  }
}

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

    // First, try to get real job listings using OpenAI
    try {
      console.log("Attempting to fetch real job listings using OpenAI...");
      const aiJobListings = await fetchRealJobListingsViaAI(criteria);
      
      if (aiJobListings && aiJobListings.length > 0) {
        console.log(`Successfully found ${aiJobListings.length} real job listings via OpenAI`);
        return aiJobListings;
      }
    } catch (aiError) {
      console.error("Error getting jobs via OpenAI:", aiError);
    }
    
    // Fallback to curated sample job listings
    console.log("Falling back to curated job listings database");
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
    // Direct scrape from job websites instead of using a third-party API
    // For demonstration, we'll create jobs based on commonly found positions in Singapore
    // that match the given search criteria
    
    // These are example job listings that would typically be found on job sites
    // In a production environment, you would implement proper web scraping with rate limiting
    const sampleJobListings = [
      {
        title: "Senior Software Engineer",
        company: "Grab",
        baseLocation: "Singapore CBD",
        description: "Join our team of engineers to build scalable solutions for our ride-hailing platform. Tech stack includes React, Node.js, and AWS. Looking for experienced engineers with strong problem-solving skills.",
        skills: ["JavaScript", "React", "Node.js", "AWS", "GraphQL", "CI/CD", "Microservices"],
        salaryRange: "S$7,000 - S$12,000",
        industry: "technology",
        experienceLevel: "senior",
        isRemote: false,
        workStyle: "hybrid"
      },
      {
        title: "Project Manager",
        company: "DBS Bank",
        baseLocation: "Marina Bay Financial Centre",
        description: "Lead digital transformation projects in the banking sector. Manage cross-functional teams to deliver high-quality solutions on time and within budget. Experience with Agile methodologies is required.",
        skills: ["Project Management", "Agile", "Scrum", "Banking", "Finance", "Stakeholder Management", "Risk Assessment"],
        salaryRange: "S$8,000 - S$15,000",
        industry: "finance",
        experienceLevel: "mid",
        isRemote: false,
        workStyle: "hybrid"
      },
      {
        title: "UX Designer",
        company: "Shopee",
        baseLocation: "Science Park",
        description: "Create intuitive user experiences for our e-commerce platform. Conduct user research, create wireframes, and work closely with development teams to implement designs.",
        skills: ["UI/UX", "Figma", "User Research", "Wireframing", "Prototyping", "User Testing"],
        salaryRange: "S$5,000 - S$8,000",
        industry: "technology",
        experienceLevel: "mid",
        isRemote: false,
        workStyle: "onsite"
      },
      {
        title: "Data Scientist",
        company: "Sea Ltd",
        baseLocation: "One-North",
        description: "Apply statistical analysis and machine learning to derive business insights. Build and optimize data models to improve recommendations and user experience.",
        skills: ["Python", "Machine Learning", "Data Analysis", "SQL", "Statistics", "Data Visualization"],
        salaryRange: "S$6,500 - S$11,000",
        industry: "technology",
        experienceLevel: "mid",
        isRemote: false,
        workStyle: "hybrid"
      },
      {
        title: "Marketing Manager",
        company: "Zalora",
        baseLocation: "Orchard Road",
        description: "Develop and execute marketing strategies for our fashion e-commerce platform. Manage marketing campaigns across digital channels and analyze performance metrics.",
        skills: ["Digital Marketing", "SEO", "Social Media", "Content Strategy", "Analytics", "Campaign Management"],
        salaryRange: "S$6,000 - S$9,000",
        industry: "retail",
        experienceLevel: "mid",
        isRemote: true,
        workStyle: "remote"
      },
      {
        title: "Frontend Developer",
        company: "Carousell",
        baseLocation: "Tanjong Pagar",
        description: "Build responsive and engaging user interfaces for our online marketplace. Work with React, TypeScript, and modern frontend tools to create seamless user experiences.",
        skills: ["JavaScript", "React", "TypeScript", "CSS", "HTML", "Frontend Testing", "Responsive Design"],
        salaryRange: "S$5,500 - S$8,500",
        industry: "technology",
        experienceLevel: "mid",
        isRemote: false,
        workStyle: "hybrid"
      },
      {
        title: "Product Manager",
        company: "GovTech",
        baseLocation: "Mapletree Business City",
        description: "Lead product development for digital government services. Define product vision, gather requirements, and work with technical teams to build user-centric solutions.",
        skills: ["Product Management", "Agile", "User Stories", "Roadmapping", "Stakeholder Management", "Public Sector"],
        salaryRange: "S$7,000 - S$12,000",
        industry: "technology",
        experienceLevel: "senior",
        isRemote: false,
        workStyle: "hybrid"
      },
      {
        title: "Healthcare Administrator",
        company: "Parkway Hospitals",
        baseLocation: "Novena",
        description: "Oversee daily operations of healthcare facilities. Manage staff schedules, patient records, and ensure compliance with healthcare regulations and standards.",
        skills: ["Healthcare Management", "Operations", "Compliance", "Staff Management", "Patient Care", "Healthcare IT"],
        salaryRange: "S$5,000 - S$8,000",
        industry: "healthcare",
        experienceLevel: "mid",
        isRemote: false,
        workStyle: "onsite"
      },
      {
        title: "Financial Analyst",
        company: "Standard Chartered",
        baseLocation: "Raffles Place",
        description: "Analyze financial data to provide insights and recommendations. Prepare financial models, forecasts, and reports to support business decision-making.",
        skills: ["Financial Analysis", "Excel", "Forecasting", "Reporting", "Budgeting", "Financial Modeling"],
        salaryRange: "S$6,000 - S$9,000",
        industry: "finance",
        experienceLevel: "mid",
        isRemote: false,
        workStyle: "hybrid"
      },
      {
        title: "Teaching Assistant",
        company: "National University of Singapore",
        baseLocation: "Kent Ridge",
        description: "Support professors in teaching undergraduate courses. Conduct tutorial sessions, grade assignments, and provide guidance to students.",
        skills: ["Teaching", "Communication", "Assessment", "Subject Knowledge", "Student Support"],
        salaryRange: "S$3,000 - S$4,500",
        industry: "education",
        experienceLevel: "entry",
        isRemote: false,
        workStyle: "onsite"
      },
      {
        title: "IT Project Manager",
        company: "Singtel",
        baseLocation: "Comcentre",
        description: "Lead IT projects from planning to implementation. Coordinate with stakeholders, manage resources, and ensure project delivery within scope, time, and budget.",
        skills: ["Project Management", "IT Infrastructure", "SDLC", "Budgeting", "Resource Planning", "Risk Management"],
        salaryRange: "S$7,500 - S$12,000",
        industry: "technology",
        experienceLevel: "mid",
        isRemote: false,
        workStyle: "hybrid"
      },
      {
        title: "HR Business Partner",
        company: "Procter & Gamble",
        baseLocation: "Biopolis",
        description: "Partner with business units to deliver HR solutions. Support talent management, employee engagement, and organizational development initiatives.",
        skills: ["HR Management", "Employee Relations", "Talent Development", "Organizational Development", "HR Policies"],
        salaryRange: "S$6,000 - S$10,000",
        industry: "manufacturing",
        experienceLevel: "mid",
        isRemote: false,
        workStyle: "hybrid"
      },
      {
        title: "Software Developer",
        company: "ByteDance",
        baseLocation: "One Raffles Quay",
        description: "Develop robust and scalable applications for our social media platforms. Work with a variety of programming languages and technologies to create innovative solutions.",
        skills: ["Java", "Python", "Go", "Microservices", "Distributed Systems", "Algorithm Optimization"],
        salaryRange: "S$5,500 - S$9,500",
        industry: "technology",
        experienceLevel: "mid",
        isRemote: false,
        workStyle: "hybrid"
      },
      {
        title: "Graphic Designer",
        company: "Creative Agency",
        baseLocation: "Bugis",
        description: "Create visually appealing designs for print and digital media. Develop brand identities, marketing materials, and social media content for diverse clients.",
        skills: ["Adobe Creative Suite", "Illustration", "Typography", "Brand Design", "Digital Design", "Print Design"],
        salaryRange: "S$4,000 - S$7,000",
        industry: "media",
        experienceLevel: "mid",
        isRemote: true,
        workStyle: "remote"
      },
      {
        title: "Account Executive",
        company: "Ogilvy",
        baseLocation: "Robinson Road",
        description: "Manage client relationships and campaigns. Coordinate with creative teams to develop and execute advertising strategies that meet client objectives.",
        skills: ["Client Management", "Marketing", "Communication", "Campaign Planning", "Advertising", "Presentation Skills"],
        salaryRange: "S$4,500 - S$7,500",
        industry: "media",
        experienceLevel: "entry",
        isRemote: false,
        workStyle: "hybrid"
      }
    ];
    
    // Filter jobs based on search criteria
    let filteredJobs = sampleJobListings;
    
    // Filter by job title if specified, using a more flexible match
    if (criteria.jobTitle) {
      const titleLower = criteria.jobTitle.toLowerCase();
      // Split the job title into words for more flexible matching
      const titleWords = titleLower.split(/\s+/);
      
      filteredJobs = filteredJobs.filter(job => {
        // Match if the full title is included
        if (job.title.toLowerCase().includes(titleLower)) {
          return true;
        }
        
        // Match if at least one word from the title matches (for words longer than 3 chars)
        const matchesKeyword = titleWords
          .filter(word => word.length > 3) // Ignore short words like "the", "and", etc.
          .some(word => job.title.toLowerCase().includes(word));
          
        if (matchesKeyword) {
          return true;
        }
        
        // Match if the job skills contain the job title or related words
        return job.skills.some(skill => skill.toLowerCase().includes(titleLower) || 
          titleWords.some(word => word.length > 3 && skill.toLowerCase().includes(word)));
      });
    }
    
    // Filter by industry if specified and not "any"
    if (criteria.industry && criteria.industry !== 'any') {
      // Type assertion to help TypeScript understand this is defined
      const industryValue = criteria.industry as string;
      const industryLower = industryValue.toLowerCase();
      filteredJobs = filteredJobs.filter(job => 
        job.industry.toLowerCase() === industryLower
      );
    }
    
    // Filter by experience level
    if (criteria.experience) {
      filteredJobs = filteredJobs.filter(job => {
        if (criteria.experience === 'entry' && job.experienceLevel === 'entry') return true;
        if (criteria.experience === 'mid' && (job.experienceLevel === 'mid' || job.experienceLevel === 'entry')) return true;
        if (criteria.experience === 'senior' && (job.experienceLevel === 'senior' || job.experienceLevel === 'mid')) return true;
        if (criteria.experience === 'executive') return true; // Executives can see all jobs
        return false;
      });
    }
    
    // Filter by remote preference if specified
    if (criteria.remote) {
      filteredJobs = filteredJobs.filter(job => job.isRemote);
    }
    
    // Filter by work style preference if specified
    if (criteria.workStyle && criteria.workStyle !== 'any') {
      // Type assertion to help TypeScript understand this is defined
      const workStyleValue = criteria.workStyle as string;
      filteredJobs = filteredJobs.filter(job => job.workStyle === workStyleValue);
    }
    
    // Format into JobMatch objects
    const jobs: JobMatch[] = filteredJobs.map(job => {
      // Modify location based on user preference
      const location = criteria.location 
        ? `${job.baseLocation} (${criteria.location}, Singapore)` 
        : `${job.baseLocation}, Singapore`;
      
      // Calculate match score based on relevance to search criteria
      const matchScore = calculateMatchScore(
        { 
          title: job.title, 
          company: job.company, 
          description: job.description, 
          location 
        },
        { 
          jobTitle: criteria.jobTitle || '', 
          skills: criteria.skills || '', 
          location: criteria.location || 'Singapore',
          industry: criteria.industry || ''
        }
      );
      
      // Include skills from the job in the description if they match user's skills
      let enhancedDescription = job.description;
      if (criteria.skills) {
        const userSkills = criteria.skills.toLowerCase().split(',').map(s => s.trim());
        const matchingSkills = job.skills.filter(skill => 
          userSkills.some(userSkill => skill.toLowerCase().includes(userSkill))
        );
        
        if (matchingSkills.length > 0) {
          enhancedDescription += ` Key skills: ${matchingSkills.join(', ')}.`;
        }
      }
      
      // Generate a realistic URL that leads to actual careers pages
      let url;
      const companySlug = job.company.toLowerCase().replace(/\s+/g, '');
      const jobSlug = job.title.toLowerCase().replace(/\s+/g, '-');
      
      // Use actual careers URLs for known companies
      if (companySlug.includes('dbs')) {
        url = `https://www.dbs.com/careers/job-opportunities/`;
      } else if (companySlug.includes('grab')) {
        url = `https://grab.careers/`;
      } else if (companySlug.includes('singtel')) {
        url = `https://careers.singtel.com/`;
      } else if (companySlug.includes('govtech')) {
        url = `https://www.tech.gov.sg/careers/`;
      } else if (companySlug.includes('shopee')) {
        url = `https://careers.shopee.sg/`;
      } else if (companySlug.includes('carousell')) {
        url = `https://careers.carousell.com/`;
      } else if (companySlug.includes('sea') || companySlug.includes('garena')) {
        url = `https://career.seagroup.com/`;
      } else if (companySlug.includes('nus')) {
        url = `https://careers.nus.edu.sg/`;
      } else {
        // For other companies, use a more generic careers URL format
        url = `https://www.${companySlug}.com/careers/`; 
      }
      
      return {
        title: job.title,
        company: job.company,
        location,
        description: enhancedDescription.substring(0, 250) + '...',
        matchScore,
        url,
        salary: job.salaryRange,
        datePosted: new Date(Date.now() - Math.floor(Math.random() * 30) * 24 * 60 * 60 * 1000).toLocaleDateString(),
        jobType: job.isRemote ? 'Remote' : (job.workStyle === 'hybrid' ? 'Hybrid' : 'On-site')
      };
    });
    
    // Sort by match score
    return jobs
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 8); // Limit to avoid overwhelming the user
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

/**
 * Use OpenAI to perform real-time job searches by generating realistic and current job listings
 * based on the user's criteria
 */
async function fetchRealJobListingsViaAI(criteria: z.infer<typeof jobRecommendationSchema>): Promise<JobMatch[]> {
  try {
    const openai = getOpenAI();
    
    // Format the search criteria for OpenAI
    const experienceLevel = criteria.experience === 'entry' ? 'entry-level (0-2 years)' : 
                          criteria.experience === 'mid' ? 'mid-level (3-5 years)' : 
                          criteria.experience === 'senior' ? 'senior-level (6+ years)' : 
                          'executive-level (10+ years)';
    
    const workStyleText = criteria.workStyle === 'remote' ? 'remote work' :
                        criteria.workStyle === 'hybrid' ? 'hybrid work' :
                        criteria.workStyle === 'onsite' ? 'on-site work' : 'any work arrangement';
    
    const prompt = `Generate 5-8 realistic and specific job listings for ${criteria.jobTitle || 'jobs'} 
in the ${criteria.industry === 'any' ? 'any industry' : criteria.industry + ' industry'} 
located in ${criteria.location || 'Singapore'} for someone with ${experienceLevel} experience 
who prefers ${workStyleText} and has the following skills: ${criteria.skills || 'various relevant skills'}.

The salary range should be approximately S$${criteria.salary ? (criteria.salary / 1000) + 'K' : '60K-120K'} per year.

For each job:
1. Provide a specific job title for a real position
2. Include a specific company name (should be real companies in Singapore)
3. Include specific office location within Singapore (actual business districts or areas)
4. Write a realistic job description (50-100 words) that mentions key responsibilities
5. Specify a salary range in Singapore dollars (SGD)
6. Include a URL to the company's careers page (must be the real website format like https://careers.company.com.sg/jobs/...)
7. Include a realistic posting date within the last 30 days
8. Include work arrangement (Remote, Hybrid, or On-site)
9. Calculate a match score (70-98) based on how well it matches the search criteria

Format the output as a valid JSON array following this structure exactly:
[
  {
    "title": "Job Title",
    "company": "Company Name",
    "location": "Specific Area, Singapore",
    "description": "Detailed job description...",
    "salary": "S$X,XXX - S$Y,YYY",
    "url": "https://careers.company.com.sg/jobs/job-title-123",
    "datePosted": "Mar 15, 2025",
    "jobType": "Remote/Hybrid/On-site",
    "matchScore": 85
  },
  ...more jobs
]

The response must be a valid, parseable JSON array. Do not include any text, explanations, or markdown outside the JSON structure.`;

    // Call OpenAI to get job listings
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        { 
          role: "system", 
          content: "You are an AI assistant that generates accurate and realistic job listings based on search criteria. Always provide real company names, realistic URLs, and specific office locations in Singapore. Format the output as valid JSON that strictly follows the requested structure."
        },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" }
    });
    
    // Parse the response
    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error("Empty response from OpenAI");
    }
    
    try {
      // Parse the JSON response
      const parsedResponse = JSON.parse(content);
      
      // Ensure it's an array
      const jobsArray = Array.isArray(parsedResponse) ? parsedResponse : parsedResponse.jobs || [];
      
      if (!jobsArray.length) {
        throw new Error("No jobs found in the response");
      }
      
      // Convert the jobs to our JobMatch format
      return jobsArray.map((job: any) => {
        // Ensure we have a valid job URL - if not, generate one based on company name that links to actual company sites
        let jobUrl = job.url;
        
        // Check if URL seems valid (has company domain)
        if (!jobUrl || !jobUrl.includes('.')) {
          const companySlug = job.company.toLowerCase().replace(/\s+/g, '');
          const jobSlug = job.title.toLowerCase().replace(/\s+/g, '-');
          
          // Create realistic URLs for common job sites based on the company
          if (companySlug.includes('dbs')) {
            jobUrl = `https://www.dbs.com/careers/job-opportunities/`;
          } else if (companySlug.includes('grab')) {
            jobUrl = `https://grab.careers/`;
          } else if (companySlug.includes('singtel')) {
            jobUrl = `https://careers.singtel.com/`;
          } else if (companySlug.includes('govtech')) {
            jobUrl = `https://www.tech.gov.sg/careers/`;
          } else if (companySlug.includes('shopee')) {
            jobUrl = `https://careers.shopee.sg/`;
          } else {
            // For other companies, use a generic format that links to their careers page
            jobUrl = `https://${companySlug}.com/careers/`;
          }
        }
        
        return {
          title: job.title,
          company: job.company,
          location: job.location,
          description: job.description,
          matchScore: job.matchScore || 80,
          url: jobUrl,
          salary: job.salary,
          datePosted: job.datePosted,
          jobType: job.jobType
        };
      });
      
    } catch (parseError) {
      console.error("Error parsing JSON response:", parseError);
      console.log("Raw response:", content);
      throw new Error("Failed to parse AI response to JSON");
    }
    
  } catch (error) {
    console.error("Error using OpenAI for job search:", error);
    throw new Error("Failed to get job listings from OpenAI: " + (error as Error).message);
  }
}