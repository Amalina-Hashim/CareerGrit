import OpenAI from "openai";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { fileURLToPath } from 'url';

// Get the directory path for the current module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize the OpenAI client with error handling for missing API key
export const getOpenAI = () => {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OpenAI API key is missing. Please provide a valid API key.");
  }
  
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    organization: "org-NgL7NRAOPpqIVT8vZBCPTrB4",
    defaultHeaders: {
      "OpenAI-Project": "proj_r5Rq0bHRPf8MEK4Z1HdYacMY"
    }
  });
};

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user

/**
 * Generate speech from text using OpenAI's TTS API
 * @param text The text to convert to speech
 * @param voice The voice to use (default: alloy)
 * @returns Path to the generated audio file
 */
export async function generateSpeech(text: string, voice: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer' = 'nova'): Promise<{ audioPath: string, audioDuration: number }> {
  try {
    const openai = getOpenAI();
    
    const mp3 = await openai.audio.speech.create({
      model: "tts-1",
      voice: voice,
      input: text,
    });

    const buffer = Buffer.from(await mp3.arrayBuffer());
    
    // Ensure directory exists
    const audioDir = path.join(__dirname, '../public/audio');
    if (!fs.existsSync(audioDir)){
      fs.mkdirSync(audioDir, { recursive: true });
    }
    
    // Create a unique filename
    const fileName = `speech_${Date.now()}.mp3`;
    const filePath = path.join(audioDir, fileName);
    
    // Write the audio file
    fs.writeFileSync(filePath, buffer);
    
    // Calculate approximate duration (avg speaking rate ~150 words per minute)
    // This is a rough estimate since we don't have precise duration info from OpenAI
    const wordCount = text.split(/\s+/).length;
    const estimatedDuration = (wordCount / 150) * 60; // in seconds
    
    return { 
      audioPath: `/audio/${fileName}`,
      audioDuration: estimatedDuration
    };
  } catch (error) {
    console.error("Error generating speech:", error);
    throw new Error("Failed to generate speech");
  }
}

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

// Schema for interview response data to be analyzed
export const interviewFeedbackSchema = z.object({
  jobTitle: z.string(),
  industry: z.string().optional(),
  interviewType: z.string(),
  questions: z.array(z.string()),
  responses: z.record(z.string(), z.string()).optional(),
  responseCount: z.number(),
  context: z.object({
    experience: z.string().optional(),
    country: z.string().default("Singapore"),
  }).optional(),
});

// Schema for Sora video generation
export const soraVideoGenerationSchema = z.object({
  prompt: z.string().min(5).max(1000),
  duration: z.number().int().min(1).max(60).default(10), // Duration in seconds
  resolution: z.enum(["1080p", "720p", "480p"]).default("720p"),
  style: z.enum(["realistic", "cinematic", "stylized"]).default("realistic"),
  context: z.object({
    interviewType: z.enum(["behavioral", "technical", "situational"]).optional(),
    interviewer: z.object({
      gender: z.enum(["male", "female"]).optional(),
      ethnicity: z.enum(["chinese", "malay", "indian", "other"]).optional(),
      age: z.enum(["young", "middle-aged", "senior"]).optional(),
      style: z.enum(["formal", "casual", "professional"]).default("professional"),
    }).optional(),
    setting: z.enum(["office", "meeting-room", "virtual"]).default("office"),
  }).optional(),
});

// Type for video generation response
export interface SoraVideoGenerationResult {
  url: string;
  duration: number;
  prompt: string;
  metadata: {
    resolution: string;
    format: string;
    fileSize: number;
  };
}

/**
 * Generate a video using OpenAI's Sora model
 * 
 * Since Sora API is not yet public, this implementation generates a description
 * of the video that would be created and returns a placeholder URL
 * to a demo video asset. When the actual Sora API becomes available,
 * this function should be updated to use it.
 */
export async function generateSoraVideo(
  data: z.infer<typeof soraVideoGenerationSchema>
): Promise<SoraVideoGenerationResult> {
  try {
    // Check if we have an API key
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OpenAI API key is missing. Please provide a valid API key.");
    }
    
    const openai = getOpenAI();
    
    // For now, use GPT-4o to generate a description of what the video would look like
    // and to help with mocking a realistic response
    const prompt = `
    Generate a detailed description of how a video would look based on this prompt:
    
    "${data.prompt}"
    
    Context:
    - Duration: ${data.duration} seconds
    - Resolution: ${data.resolution}
    - Style: ${data.style}
    ${data.context ? `
    - Interview Type: ${data.context.interviewType || 'Not specified'}
    - Setting: ${data.context.setting || 'Office'}
    ${data.context.interviewer ? `
    - Interviewer: ${data.context.interviewer.gender || 'Not specified'} 
                  ${data.context.interviewer.ethnicity || 'Not specified'} 
                  ${data.context.interviewer.age || 'Not specified'} 
                  ${data.context.interviewer.style || 'professional'}` : ''}
    ` : ''}
    
    Format your response as valid JSON with the following structure:
    {
      "description": "Detailed description of what the video would look like",
      "mockUrl": "https://example.com/interviewer-video.mp4",
      "fileSize": A realistic file size estimate in bytes
    }
    `;
    
    // Call GPT-4o to generate a description and mock response
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { 
          role: "system", 
          content: "You are an expert video generator API that produces realistic descriptions of videos. Provide detailed, vivid descriptions that could be used by a video production team." 
        },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
    });
    
    const responseContent = response.choices[0].message.content;
    if (!responseContent) {
      throw new Error("Empty response from OpenAI");
    }
    
    const parsedResponse = JSON.parse(responseContent);
    
    // For demonstration purposes, return a mocked SoraVideoGenerationResult with a public demo video URL
    // In a real implementation, we would call the Sora API and return the actual video URL
    return {
      // Using a publicly available sample video with audio for demo purposes
      url: "https://media.w3.org/2010/05/sintel/trailer.mp4",
      duration: data.duration,
      prompt: data.prompt,
      metadata: {
        resolution: data.resolution,
        format: "mp4",
        fileSize: parsedResponse.fileSize || 5242880 // Default 5MB if not provided
      }
    };
  } catch (error) {
    console.error("Error generating video with Sora:", error);
    throw new Error("Failed to generate video: " + (error as Error).message);
  }
}

// Schema for individual interview response analysis
export const singleResponseFeedbackSchema = z.object({
  transcript: z.string(),
  question: z.string(),
  jobRole: z.string(),
  industry: z.string().optional(),
  experience: z.string().optional(),
});

// Interface for structured interview feedback
export interface InterviewFeedback {
  summary: string;
  score: number;
  strengths: string[];
  areasForImprovement: string[];
  tips: string[];
}

/**
 * Generate AI-powered feedback for mock interview responses
 */
export async function generateInterviewFeedback(
  data: z.infer<typeof interviewFeedbackSchema>
): Promise<InterviewFeedback> {
  try {
    // Check if no responses were provided or if response count is zero
    const hasResponses = data.responses && Object.keys(data.responses).length > 0;
    const noResponsesProvided = data.responseCount === 0 || !hasResponses;
    
    if (noResponsesProvided) {
      // Return feedback specifically for no responses
      return {
        summary: "You did not provide any responses to the interview questions. To get valuable feedback, please attempt to answer the questions to the best of your ability.",
        score: 0,
        strengths: [
          "You took the initiative to start a mock interview, which shows your interest in improving.",
          "You're using tools to help prepare for your job search.",
          "You're open to receiving feedback to enhance your interview skills."
        ],
        areasForImprovement: [
          "Attempt to answer all questions, even if you're unsure. This will help you practice and get meaningful feedback.",
          "Prepare some basic responses for common interview questions before starting the interview.",
          "Consider researching the job role and industry to help formulate relevant answers."
        ],
        tips: [
          "Even a brief answer is better than no answer for practice purposes.",
          "Use the STAR method (Situation, Task, Action, Result) to structure your responses.",
          "Remember that the purpose of mock interviews is to practice and improve, so don't worry about perfect answers."
        ]
      };
    }

    const openai = getOpenAI();
    
    // Construct the analysis prompt with Singapore-specific cultural context
    const prompt = `
    Please analyze the following mock interview for a ${data.jobTitle} position in ${data.industry || "the industry"}.
    
    Interview type: ${data.interviewType}
    
    Questions asked:
    ${data.questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}
    
    Responses provided:
    ${data.responses 
      ? Object.entries(data.responses).map(([qIndex, response]) => {
          const questionIndex = parseInt(qIndex);
          return `Question: ${data.questions[questionIndex]}\nResponse: ${response}\n`;
        }).join('\n')
      : "The candidate provided video responses that cannot be transcribed here. They answered " + data.responseCount + " out of " + data.questions.length + " questions."
    }
    
    Context: The interview is for a job in Singapore. 
    ${data.context?.experience ? `The candidate has ${data.context.experience} level of experience.` : ""}
    
    Please provide comprehensive feedback for this interview in JSON format with the following structure:
    {
      "summary": "A paragraph summarizing the overall interview performance with specific feedback for Singapore's work context",
      "score": [A number between 0-100 representing the interview performance],
      "strengths": [An array of 3-4 specific strengths demonstrated in the interview, adapted to Singapore's business culture],
      "areasForImprovement": [An array of 3-4 specific areas for improvement with actionable advice, considering Singapore's job market],
      "tips": [An array of 2-3 practical tips for future interviews in Singapore]
    }
    
    Make the feedback specific, actionable, and tailored to Singapore's professional context. Include cultural considerations, local business etiquette, and relevant technical knowledge expectations.
    `;
    
    // Call the OpenAI API
    // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert interview coach with deep knowledge of Singapore's professional landscape and cultural norms. You provide detailed, constructive feedback to help job seekers improve their interview skills specifically for Singapore's job market."
        },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
    });
    
    // Parse the JSON response
    const feedbackContent = response.choices[0].message.content || '{}';
    const feedbackData = JSON.parse(feedbackContent) as InterviewFeedback;
    
    // Ensure all expected fields are present
    return {
      summary: feedbackData.summary || "Your interview showed both strengths and areas for improvement.",
      score: feedbackData.score || Math.floor(data.responseCount / data.questions.length * 100),
      strengths: feedbackData.strengths || ["Clear communication", "Professional demeanor"],
      areasForImprovement: feedbackData.areasForImprovement || ["Provide more specific examples", "Be more concise"],
      tips: feedbackData.tips || ["Prepare more thoroughly for technical questions", "Research the company more deeply"]
    };
  } catch (error) {
    console.error("Error generating interview feedback with OpenAI:", error);
    
    // Return fallback feedback if API fails
    return {
      summary: "Based on your interview responses, you demonstrated confidence and clarity. To improve, consider providing more specific examples relevant to Singapore's business context and being more concise with technical explanations.",
      score: Math.floor(data.responseCount / data.questions.length * 100),
      strengths: [
        "Clear communication style appropriate for Singapore's business environment",
        "Professional demeanor valued in Singapore",
        "Good understanding of the role requirements"
      ],
      areasForImprovement: [
        "Include more quantifiable results in S$ or local metrics",
        "Demonstrate more familiarity with Singapore's regulatory framework",
        "Prepare examples more relevant to Singapore's multicultural workplace"
      ],
      tips: [
        "Research industry-specific regulations in Singapore before your interview",
        "Prepare examples that highlight cross-cultural collaboration experience",
        "Be ready to discuss your familiarity with local business practices"
      ]
    };
  }
}

/**
 * Generate AI-powered feedback for a single interview response
 */
export async function analyzeSingleResponse(
  data: z.infer<typeof singleResponseFeedbackSchema>
): Promise<InterviewFeedback> {
  try {
    const openai = getOpenAI();
    
    // Construct the analysis prompt with Singapore-specific cultural context
    const prompt = `
    Please analyze the following interview response for a ${data.jobRole} position ${data.industry ? `in the ${data.industry} industry` : ""}.
    
    Question asked: "${data.question}"
    
    Response transcript: "${data.transcript}"
    
    Context: The interview is for a job in Singapore. 
    ${data.experience ? `The candidate has ${data.experience} level of experience.` : ""}
    
    Please provide comprehensive feedback for this response in JSON format with the following structure:
    {
      "summary": "A paragraph summarizing the response quality with specific feedback for Singapore's work context",
      "score": [A number between 0-100 representing the response quality],
      "strengths": [An array of 3-4 specific strengths demonstrated in the response, adapted to Singapore's business culture],
      "areasForImprovement": [An array of 3-4 specific areas for improvement with actionable advice, considering Singapore's job market],
      "tips": [An array of 2-3 practical tips for improving this specific response in future interviews]
    }
    
    Make the feedback specific, actionable, and tailored to Singapore's professional context, including cultural considerations and local business etiquette.
    `;
    
    // Call the OpenAI API
    // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert interview coach with deep knowledge of Singapore's professional landscape and cultural norms. You provide detailed, constructive feedback to help job seekers improve their interview skills specifically for Singapore's job market."
        },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
    });
    
    // Parse the JSON response
    const feedbackContent = response.choices[0].message.content || '{}';
    const feedbackData = JSON.parse(feedbackContent) as InterviewFeedback;
    
    // Ensure all expected fields are present
    return {
      summary: feedbackData.summary || "Your response showed both strengths and areas for improvement.",
      score: feedbackData.score || 70, // Default moderate score
      strengths: feedbackData.strengths || ["Clear communication", "Professional demeanor"],
      areasForImprovement: feedbackData.areasForImprovement || ["Provide more specific examples", "Be more concise"],
      tips: feedbackData.tips || ["Prepare more thoroughly for this type of question", "Use the STAR method for structured responses"]
    };
  } catch (error) {
    console.error("Error analyzing interview response with OpenAI:", error);
    
    // Return fallback feedback if API fails
    return {
      summary: "Based on your response, you demonstrated confidence in your approach. To improve, consider providing more specific examples relevant to Singapore's context.",
      score: 65, // Default score
      strengths: [
        "Clear communication style appropriate for Singapore's business environment",
        "Professional tone that matches local expectations",
        "Good attempt at addressing the question directly"
      ],
      areasForImprovement: [
        "Include more quantifiable results using local context (e.g., S$ savings)",
        "Add more Singapore-specific examples or references",
        "Structure your response more clearly using the STAR method"
      ],
      tips: [
        "Research Singapore's industry standards and mention them in your answer",
        "Practice concise delivery while maintaining sufficient detail",
        "Consider adding a brief mention of cross-cultural collaboration in Singapore's diverse work environment"
      ]
    };
  }
}