import { z } from "zod";
import { getOpenAI } from "./openai";

// Schema for interview question generation
export const interviewQuestionGenerationSchema = z.object({
  jobTitle: z.string(),
  industry: z.string().optional(),
  experience: z.enum(["entry-level", "mid-level", "senior-level"]).default("mid-level"),
  interviewType: z.enum(["behavioral", "technical", "situational"]).default("behavioral"),
  count: z.number().int().min(1).max(10).default(5),
  country: z.string().default("Singapore")
});

/**
 * Generate AI-powered interview questions based on job title, industry, experience level, and interview type
 */
export async function generateInterviewQuestions(
  data: z.infer<typeof interviewQuestionGenerationSchema>
): Promise<string[]> {
  try {
    const openai = getOpenAI();
    
    // Construct the generation prompt with specific context
    const prompt = `
    Please generate ${data.count} relevant interview questions for a ${data.jobTitle} position 
    ${data.industry ? `in the ${data.industry} industry` : ""}.
    
    Context:
    - Experience level: ${data.experience}
    - Interview type: ${data.interviewType}
    - Country/Location: ${data.country}
    
    For behavioral interviews, focus on past experiences and how the candidate handled specific situations.
    For technical interviews, focus on job-specific technical skills and knowledge assessment.
    For situational interviews, focus on hypothetical scenarios the candidate might face in this role.
    
    Include questions that are specifically relevant to the ${data.country} job market and cultural context.
    Each question should be appropriate for the experience level specified.
    
    Please provide the questions in JSON format as an array of strings.
    `;
    
    // Call the OpenAI API
    // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert interview question generator with knowledge of different industries, job roles, and interview types. You create relevant, challenging, and fair interview questions adapted to specific contexts and regions."
        },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
    });
    
    // Parse the JSON response
    const content = response.choices[0].message.content || '{"questions":[]}';
    const parsedResponse = JSON.parse(content);
    
    // Extract the questions array
    const questions = Array.isArray(parsedResponse.questions) 
      ? parsedResponse.questions 
      : Array.isArray(parsedResponse) ? parsedResponse : [];
    
    if (questions.length === 0) {
      // Fallback questions if parsing fails
      return generateFallbackQuestions(data);
    }
    
    return questions.slice(0, data.count);
  } catch (error) {
    console.error("Error generating interview questions with OpenAI:", error);
    return generateFallbackQuestions(data);
  }
}

/**
 * Generate fallback questions based on interview type if OpenAI API fails
 */
function generateFallbackQuestions(data: z.infer<typeof interviewQuestionGenerationSchema>): string[] {
  const fallbackQuestions = {
    behavioral: [
      `Tell me about a challenging situation you faced while working as a ${data.jobTitle} and how you overcame it.`,
      `Describe a time when you had to meet a tight deadline in your previous role. How did you handle it?`,
      `Give an example of a situation where you had to work with a difficult team member. How did you handle it?`,
      `Describe a project you're particularly proud of and your contribution to its success.`,
      `Tell me about a time when you had to adapt to a significant change at work.`
    ],
    technical: [
      `What technical skills do you consider most important for this ${data.jobTitle} role?`,
      `Walk me through your approach to solving complex technical problems.`,
      `What tools or technologies are you most experienced with that relate to this position?`,
      `Describe a technical challenge you've faced recently and how you resolved it.`,
      `How do you stay updated with the latest developments relevant to this field?`
    ],
    situational: [
      `If you were hired for this ${data.jobTitle} position, what would your first 30 days look like?`,
      `How would you handle a situation where you disagree with your manager's approach to a problem?`,
      `Imagine you're given a project with unclear requirements. How would you proceed?`,
      `How would you prioritize your tasks if you had multiple important deadlines approaching?`,
      `If you noticed a colleague was struggling with their workload, how would you approach the situation?`
    ]
  };
  
  // Add Singapore-specific context to some questions
  const singaporeContextQuestions = [
    `How would you adapt your ${data.jobTitle} skills to Singapore's unique business environment?`,
    `What do you know about ${data.industry || 'industry'} regulations in Singapore that might impact this role?`,
    `How would you handle cultural differences in a diverse Singaporean workplace?`,
    `What experience do you have working in Singapore or with Singaporean businesses?`,
    `How would you apply your experience to the specific challenges faced by companies in Singapore?`
  ];
  
  // Combine generic type-based questions with Singapore-specific ones
  const combinedQuestions = [
    ...fallbackQuestions[data.interviewType].slice(0, 3),
    ...singaporeContextQuestions.slice(0, 2)
  ];
  
  return combinedQuestions.slice(0, data.count);
}