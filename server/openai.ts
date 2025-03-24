import OpenAI from "openai";
import { z } from "zod";

// Initialize the OpenAI client with error handling for missing API key
const getOpenAI = () => {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OpenAI API key is missing. Please provide a valid API key.");
  }
  
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
};

// Define the resume generation schema
const resumeGenerationSchema = z.object({
  personalInfo: z.object({
    name: z.string(),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    location: z.string().optional(),
  }),
  summary: z.string().optional(),
  resumeType: z.string().optional(),
  workExperience: z.array(
    z.object({
      title: z.string(),
      company: z.string(),
      dates: z.string(),
      description: z.string().optional(),
    })
  ).optional(),
  education: z.array(
    z.object({
      title: z.string(),
      institution: z.string(),
      dates: z.string(),
      description: z.string().optional(),
    })
  ).optional(),
  skills: z.array(z.string()).optional(),
  certifications: z.array(
    z.object({
      name: z.string(),
      issuingOrganization: z.string().optional(),
      date: z.string().optional(),
    })
  ).optional(),
  additionalInfo: z.string().optional(),
});

// Type for our resume sections
export interface ResumeSection {
  type: string;
  content: string | string[] | Record<string, any>;
  items?: {
    title: string;
    company?: string;
    institution?: string;
    dates: string;
    description: string;
  }[];
}

// Generate a resume with ChatGPT
export async function generateResume(formData: z.infer<typeof resumeGenerationSchema>): Promise<ResumeSection[]> {
  try {
    // Construct the prompt for ChatGPT
    const prompt = `
      Generate a professional resume based on the following information:
      
      Name: ${formData.personalInfo.name}
      ${formData.personalInfo.email ? `Email: ${formData.personalInfo.email}` : ''}
      ${formData.personalInfo.phone ? `Phone: ${formData.personalInfo.phone}` : ''}
      ${formData.personalInfo.location ? `Location: ${formData.personalInfo.location}` : ''}
      ${formData.summary ? `Summary: ${formData.summary}` : ''}
      
      ${formData.workExperience && formData.workExperience.length > 0
        ? `Work Experience:
      ${formData.workExperience.map(job => `
        - ${job.title} at ${job.company}
        - ${job.dates}
        - ${job.description || ''}
      `).join('\n')}`
        : ''}
      
      ${formData.education && formData.education.length > 0
        ? `Education:
      ${formData.education.map(edu => `
        - ${edu.title} from ${edu.institution}
        - ${edu.dates}
        - ${edu.description || ''}
      `).join('\n')}`
        : ''}
      
      ${formData.skills && formData.skills.length > 0
        ? `Skills: ${formData.skills.join(', ')}`
        : ''}
      
      Resume Type: ${formData.resumeType || 'Professional'}
      
      Format the resume content as a JSON array of sections. Each section should have a "type" (e.g., "summary", "experience", "education", "skills") and "content". 
      
      For contact information, use an object format like:
      { "type": "contact", "content": { "name": "Full Name", "email": "email@example.com", "phone": "+65 9123 4567", "location": "Singapore" } }
      
      For sections with list items like experience, include an "items" array with each item having fields like "title", "company", "dates", and "description".
      
      Also provide improvement suggestions for this resume that the user can apply to make it more effective.
    `;

    // Call the OpenAI API
    // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: "You are a professional resume writer with expertise in creating effective, ATS-friendly resumes for job seekers." },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
    });

    // Extract the resume content
    const responseText = response.choices[0].message.content || '';
    
    // Try to extract the JSON content
    const jsonMatch = responseText.match(/```json([\s\S]*?)```/) || 
                     responseText.match(/\[([\s\S]*?)\]/) ||
                     responseText.match(/\{([\s\S]*?)\}/);
    
    let resumeSections: ResumeSection[] = [];
    
    if (jsonMatch) {
      try {
        // Extract and parse the JSON
        const jsonString = jsonMatch[0].replace(/```json|```/g, '').trim();
        resumeSections = JSON.parse(jsonString);
        
        // Extract improvement suggestions if they exist
        const suggestionMatch = responseText.split(/```json([\s\S]*?)```/)[2] || 
                               responseText.split(/\[([\s\S]*?)\]/)[2] ||
                               responseText.split(/\{([\s\S]*?)\}/)[2];
        
        if (suggestionMatch && suggestionMatch.trim()) {
          resumeSections.push({
            type: "suggestions",
            content: suggestionMatch.trim()
          });
        }
      } catch (error) {
        console.error("Error parsing JSON from OpenAI response:", error);
        // Fallback: Create a basic structure
        resumeSections = createFallbackResume(formData);
      }
    } else {
      // No JSON found, try to parse the text response
      try {
        // Attempt to extract structured data from text response
        resumeSections = parseTextResponse(responseText, formData);
      } catch (error) {
        console.error("Error parsing text response from OpenAI:", error);
        resumeSections = createFallbackResume(formData);
      }
    }
    
    return resumeSections;
  } catch (error) {
    console.error("Error generating resume with OpenAI:", error);
    throw new Error("Failed to generate resume. Please try again later.");
  }
}

// Helper function to create a fallback resume if AI generation fails
function createFallbackResume(formData: z.infer<typeof resumeGenerationSchema>): ResumeSection[] {
  const sections: ResumeSection[] = [];
  
  // Header with just the name
  sections.push({
    type: "header",
    content: formData.personalInfo.name
  });
  
  // Contact information as an object
  sections.push({
    type: "contact",
    content: {
      name: formData.personalInfo.name,
      email: formData.personalInfo.email || '',
      phone: formData.personalInfo.phone || '',
      location: formData.personalInfo.location || ''
    }
  });
  
  // Summary
  if (formData.summary) {
    sections.push({
      type: "summary",
      content: formData.summary
    });
  }
  
  // Work Experience
  if (formData.workExperience && formData.workExperience.length > 0) {
    sections.push({
      type: "experience",
      content: "Work Experience",
      items: formData.workExperience.map(job => ({
        title: job.title,
        company: job.company,
        dates: job.dates,
        description: job.description || ''
      }))
    });
  }
  
  // Education
  if (formData.education && formData.education.length > 0) {
    sections.push({
      type: "education",
      content: "Education",
      items: formData.education.map(edu => ({
        title: edu.title,
        institution: edu.institution,
        dates: edu.dates,
        description: edu.description || ''
      }))
    });
  }
  
  // Skills
  if (formData.skills && formData.skills.length > 0) {
    sections.push({
      type: "skills",
      content: formData.skills
    });
  }
  
  return sections;
}

// Helper function to parse unstructured text response
function parseTextResponse(text: string, formData: z.infer<typeof resumeGenerationSchema>): ResumeSection[] {
  // This is a simplified parser - in production, you'd want something more robust
  const sections: ResumeSection[] = [];
  
  // Add header with name
  sections.push({
    type: "header",
    content: formData.personalInfo.name
  });
  
  // Add contact information as an object
  sections.push({
    type: "contact",
    content: {
      name: formData.personalInfo.name,
      email: formData.personalInfo.email || '',
      phone: formData.personalInfo.phone || '',
      location: formData.personalInfo.location || ''
    }
  });
  
  // Look for section headers in the text
  const summaryMatch = text.match(/(?:SUMMARY|PROFESSIONAL SUMMARY|PROFILE|OBJECTIVE)[\s\S]*?(?=EXPERIENCE|EDUCATION|SKILLS|$)/i);
  if (summaryMatch) {
    sections.push({
      type: "summary",
      content: summaryMatch[0].replace(/(?:SUMMARY|PROFESSIONAL SUMMARY|PROFILE|OBJECTIVE)/i, '').trim()
    });
  } else if (formData.summary) {
    sections.push({
      type: "summary",
      content: formData.summary
    });
  }
  
  // Extract experience section
  const experienceMatch = text.match(/(?:EXPERIENCE|WORK EXPERIENCE|EMPLOYMENT)[\s\S]*?(?=EDUCATION|SKILLS|$)/i);
  if (experienceMatch && formData.workExperience) {
    const experienceItems = formData.workExperience.map(job => ({
      title: job.title,
      company: job.company,
      dates: job.dates,
      description: job.description || ''
    }));
    
    sections.push({
      type: "experience",
      content: "Work Experience",
      items: experienceItems
    });
  }
  
  // Extract education section
  const educationMatch = text.match(/(?:EDUCATION|ACADEMIC)[\s\S]*?(?=SKILLS|CERTIFICATIONS|$)/i);
  if (educationMatch && formData.education) {
    const educationItems = formData.education.map(edu => ({
      title: edu.title,
      institution: edu.institution,
      dates: edu.dates,
      description: edu.description || ''
    }));
    
    sections.push({
      type: "education",
      content: "Education",
      items: educationItems
    });
  }
  
  // Extract skills section
  const skillsMatch = text.match(/(?:SKILLS|TECHNICAL SKILLS)[\s\S]*?(?=CERTIFICATIONS|ADDITIONAL|$)/i);
  if (skillsMatch && formData.skills) {
    sections.push({
      type: "skills",
      content: formData.skills
    });
  }
  
  return sections;
}

// Function to analyze resume and provide suggestions
export async function analyzeResume(resumeText: string): Promise<string> {
  try {
    // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a professional resume reviewer with expertise in helping job seekers improve their resumes for ATS compatibility and hiring manager appeal."
        },
        {
          role: "user",
          content: `Please analyze the following resume and provide 3-5 specific, actionable suggestions for improvement. Focus on content, format, ATS optimization, and impact. Here's the resume:\n\n${resumeText}`
        }
      ],
      temperature: 0.7,
    });

    return response.choices[0].message.content || "No suggestions available.";
  } catch (error) {
    console.error("Error analyzing resume with OpenAI:", error);
    return "Unable to analyze resume at this time. Please try again later.";
  }
}