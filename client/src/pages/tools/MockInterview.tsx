import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mic, MicOff, Play, Pause, SkipForward, MessageSquare, CheckCircle, Video, Save, BarChart, Sparkles, History } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { VideoRecorder } from "@/components/interview/VideoRecorder";
import { VideoReview } from "@/components/interview/VideoReview";
import { Interviewer } from "@/components/interview/Interviewer";

export default function MockInterview() {
  const { toast } = useToast();
  const [step, setStep] = useState("prep");
  const [jobTitle, setJobTitle] = useState("");
  const [industry, setIndustry] = useState("");
  const [experience, setExperience] = useState("");
  const [interviewType, setInterviewType] = useState("behavioral");
  const { user } = useAuth();
  const [isRecording, setIsRecording] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [responses, setResponses] = useState<Record<number, string>>({});
  const [videoResponses, setVideoResponses] = useState<Record<number, Blob>>({});
  const [feedback, setFeedback] = useState("");
  const [responseMode, setResponseMode] = useState<"text" | "video">("video");
  const [interviewScore, setInterviewScore] = useState(0);
  const [interviewerReady, setInterviewerReady] = useState(false);
  const [showQuestions, setShowQuestions] = useState(false);
  const [interviewerSpeaking, setInterviewerSpeaking] = useState(false);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [currentResponseFeedback, setCurrentResponseFeedback] = useState<{
    summary: string;
    score: number;
    strengths: string[];
    areasForImprovement: string[];
    tips: string[];
  } | null>(null);
  const [overallFeedback, setOverallFeedback] = useState<{
    strengths: string[];
    areasForImprovement: string[];
    tips: string[];
  }>({
    strengths: [
      "Clear communication style with appropriate Singlish phrases",
      "Good eye contact and professional demeanor valued in Singapore",
      "Strong responses to behavioral questions with local context",
      "Demonstrated enthusiasm and knowledge of Singapore's industry"
    ],
    areasForImprovement: [
      "Include more quantifiable results in S$ or local metrics",
      "Be more concise with technical explanations for Singapore's context",
      "Demonstrate familiarity with local regulatory frameworks",
      "Prepare examples relevant to Singapore's multicultural workplace"
    ],
    tips: [
      "Research Singapore-specific industry regulations before interviews",
      "Prepare examples that highlight regional accomplishments",
      "Practice speaking with clarity at a moderate pace"
    ]
  });

  // Default interview questions by type with Singaporean context (fallback if API fails)
  const defaultQuestions = {
    behavioral: [
      "Tell me about yourself and your educational background. Did you attend NUS, NTU, SMU, or another institution?",
      "What do you consider your greatest strengths and areas for improvement?",
      "Share about a challenging situation you faced at your previous company and how you overcame it.",
      "Why are you keen to join our organization, and what do you know about our place in Singapore's market?",
      "Where do you see your career progression in the next 3-5 years within Singapore's competitive landscape?"
    ],
    technical: [
      "Describe your technical skillset and experience with technologies relevant to Singapore's growing tech hub.",
      "Are you familiar with agile methodologies as practiced in Singaporean tech companies?",
      "Tell me about a complex technical challenge you solved at your previous role in Singapore.",
      "How do you stay updated with tech trends in Singapore's fast-evolving digital economy?",
      "How would you design a solution that addresses Singapore's Smart Nation initiatives?"
    ],
    situational: [
      "How would you handle a disagreement with a team member from a different cultural background?",
      "In Singapore's fast-paced work environment, how do you prioritize multiple urgent deadlines?",
      "If you noticed a process in our organization that could be improved, how would you approach it while respecting hierarchy?",
      "How would you handle constructive feedback from your supervisor in a professional manner?",
      "A client is upset about our service and has escalated to management. How would you handle this situation?"
    ]
  };
  
  const [interviewQuestions, setInterviewQuestions] = useState<Record<string, string[]>>(defaultQuestions);

  const activeQuestions = interviewQuestions[interviewType as keyof typeof interviewQuestions];

  // Define an interface that matches the backend schema
  interface InterviewQuestionRequest {
    jobTitle: string;
    industry?: string;
    experience: string;
    interviewType: string;
    count: number;
    country?: string;
  }
  
  // Generate personalized interview questions mutation
  const generateQuestions = useMutation({
    mutationFn: async (data: InterviewQuestionRequest) => {
      try {
        return await apiRequest({
          method: "POST",
          url: "/api/tools/generate-interview-questions",
          body: data
        });
      } catch (error) {
        console.error("Question generation exception:", error);
        throw error;
      }
    },
    onSuccess: (data) => {
      console.log("API Response:", data);
      
      if (data.questions && Array.isArray(data.questions) && data.questions.length > 0) {
        console.log("Setting questions:", data.questions);
        // Update the appropriate question type with personalized questions
        setInterviewQuestions(prev => ({
          ...prev,
          [interviewType]: data.questions
        }));
        
        toast({
          title: "Questions Generated",
          description: "Personalized interview questions ready.",
          variant: "default",
        });
      } else {
        console.error("Invalid questions data:", data);
        toast({
          title: "Error",
          description: "Failed to parse personalized questions. Using default questions instead.",
          variant: "destructive",
        });
      }
      setIsLoadingQuestions(false);
    },
    onError: (error: any) => {
      console.error("Question generation error:", error);
      
      // Try to extract the error message from the response if available
      let errorMessage = "Failed to generate personalized questions. Using default questions instead.";
      if (error.response && error.response.data && error.response.data.error) {
        errorMessage = `Error: ${error.response.data.error}`;
      } else if (error.message) {
        errorMessage = `Error: ${error.message}`;
      }
      
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
      setIsLoadingQuestions(false);
    }
  });

  // Generate mock interview mutation
  const generateInterview = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest({
        method: "POST",
        url: "/api/tools/mock-interview",
        body: data
      });
    },
    onSuccess: (data) => {
      toast({
        title: "Interview Generated",
        description: "Preparing your interviewer...",
        variant: "default",
      });
      // Reset all interview state
      setCurrentQuestion(0);
      setResponses({});
      setVideoResponses({});
      setInterviewScore(0);
      setCurrentResponseFeedback(null);
      
      // Only after state is reset, move to interview screen
      setStep("interview");
      
      // Show loading state while interviewer is being prepared
      setInterviewerReady(false);
      setShowQuestions(false);
      
      // Force interviewer ready after a maximum timeout to prevent infinite loading
      setTimeout(() => {
        setInterviewerReady(true);
        // After a slight delay, show questions
        setTimeout(() => {
          setShowQuestions(true);
        }, 300);
      }, 3000);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to generate mock interview. Please try again.",
        variant: "destructive",
      });
    }
  });
  
  // Analyze single response mutation
  const analyzeResponse = useMutation({
    mutationFn: async (data: {
      transcript: string;
      question: string;
      jobRole: string;
      industry?: string;
      experience?: string;
    }) => {
      return await apiRequest({
        method: "POST",
        url: "/api/tools/analyze-response",
        body: data
      });
    },
    onSuccess: (data) => {
      setCurrentResponseFeedback(data);
      toast({
        title: "Response Analyzed",
        description: "Your response has been analyzed successfully!",
        variant: "default",
      });
    },
    onError: (error) => {
      console.error("Error analyzing response:", error);
      toast({
        title: "Error",
        description: "Failed to analyze your response. Please try again.",
        variant: "destructive",
      });
    }
  });
  
  // Save interview results mutation
  const saveInterviewResults = useMutation({
    mutationFn: async () => {
      const videoResponseUrls: Record<string, string> = {};
      
      // We would typically upload video blobs to a storage service and store the URLs
      // For now, just indicate we have videos
      if (Object.keys(videoResponses).length > 0) {
        Object.keys(videoResponses).forEach(questionIndex => {
          videoResponseUrls[questionIndex] = `video_${questionIndex}`;
        });
      }
      
      const data = {
        jobTitle,
        industry,
        interviewType,
        questions: activeQuestions,
        responses,
        videoResponseUrls: Object.keys(videoResponseUrls).length > 0 ? videoResponseUrls : undefined,
        feedback,
        score: interviewScore,
        // Add the detailed feedback components
        strengths: overallFeedback.strengths,
        areasForImprovement: overallFeedback.areasForImprovement,
        tips: overallFeedback.tips
      };
      
      return await apiRequest({
        method: "POST",
        url: "/api/tools/save-interview",
        body: data
      });
    },
    onSuccess: () => {
      // Import queryClient directly from our queryClient module
      import("@/lib/queryClient").then(({ queryClient }) => {
        // Invalidate the user interviews query to force a refresh when viewing interview history
        queryClient.invalidateQueries({ queryKey: ["/api/users/2/interviews"] });
        queryClient.invalidateQueries({ queryKey: ["/api/users/*/interviews"] });
      });
      
      toast({
        title: "Interview Saved",
        description: "Your interview results have been saved successfully!",
        variant: "default",
      });
    },
    onError: (error) => {
      console.error("Error saving interview:", error);
      toast({
        title: "Error",
        description: "Failed to save interview results. Please try again.",
        variant: "destructive",
      });
    }
  });

  const handleStartInterview = () => {
    if (!jobTitle) {
      toast({
        title: "Missing Information",
        description: "Please enter a job title.",
        variant: "destructive",
      });
      return;
    }

    // First generate personalized questions
    setIsLoadingQuestions(true);
    
    toast({
      title: "Generating Questions",
      description: "Personalizing questions for your interview...",
      variant: "default",
    });
    
    // Generate personalized questions based on job title, industry, etc.
    generateQuestions.mutate({
      jobTitle,
      industry: industry || undefined,
      experience: experience || "entry-level", // Using enum value that matches the schema
      interviewType,
      count: 5, // Requesting 5 questions
      country: "Singapore" // Add the country parameter
    });
    
    // Then start the interview
    generateInterview.mutate({
      jobTitle,
      industry,
      experience,
      interviewType
    });
  };

  const handleToggleRecording = () => {
    const newRecordingState = !isRecording;
    
    if (newRecordingState) {
      // If starting recording, first make interviewer speak
      console.log("Starting recording, triggering interviewer to speak");
      setInterviewerSpeaking(true);
      
      // Then start the recording after a brief delay so camera has time to initialize
      setTimeout(() => {
        console.log("Setting recording state to true after delay");
        setIsRecording(true);
      }, 700); // Use a slightly longer delay for camera initialization
    } else {
      // When stopping recording, update recording state immediately
      setIsRecording(false);
      console.log("Stopping recording, keeping interviewer in current state");
      // Don't change interviewer speaking state - allow it to finish speaking
    }
  };

  // Analyze entire interview mutation
  const analyzeInterview = useMutation({
    mutationFn: async (data: {
      jobTitle: string;
      industry?: string;
      interviewType: string;
      questions: string[];
      responses: Record<number, string>;
      responseCount: number;
      experience?: string;
    }) => {
      return await apiRequest({
        method: "POST",
        url: "/api/tools/analyze-interview",
        body: data
      });
    },
    onSuccess: (data) => {
      // Set the feedback received from the AI
      setFeedback(data.summary);
      
      // Update the score with the AI-generated score
      setInterviewScore(data.score);
      
      // Update overall feedback with AI-generated feedback components
      if (data.strengths && data.areasForImprovement) {
        setOverallFeedback({
          strengths: data.strengths,
          areasForImprovement: data.areasForImprovement,
          tips: data.tips || overallFeedback.tips
        });
      }
      
      toast({
        title: "Feedback Generated",
        description: "Your interview has been analyzed successfully!",
        variant: "default",
      });
    },
    onError: (error: any) => {
      console.error("Error analyzing interview:", error);
      
      // Check if we received fallback data from the server
      if (error?.response?.data?.fallback) {
        const fallback = error.response.data.fallback;
        setFeedback(fallback.summary);
        setInterviewScore(fallback.score);
        
        // Update feedback with fallback values
        setOverallFeedback({
          strengths: fallback.strengths || overallFeedback.strengths,
          areasForImprovement: fallback.areasForImprovement || overallFeedback.areasForImprovement,
          tips: fallback.tips || overallFeedback.tips
        });
        
        toast({
          title: "Using Backup Feedback",
          description: "We had trouble processing your interview with AI, but we've provided simplified feedback.",
          variant: "default",
        });
      } else {
        // If no fallback data, generate basic feedback
        toast({
          title: "Error Analyzing Interview",
          description: "We couldn't analyze your interview. Using simplified feedback instead.",
          variant: "destructive",
        });
        
        // Fallback to a simple score based on completion
        const totalQuestions = activeQuestions.length;
        const answeredQuestions = Object.keys({...responses, ...videoResponses}).length;
        const completionScore = Math.floor((answeredQuestions / totalQuestions) * 100);
        setInterviewScore(completionScore);
        
        // Fallback feedback
        setFeedback("Your responses demonstrate confidence and clarity. I'd recommend including more specific examples from your Singapore work experience with measurable results. Your answers to behavioral questions were strong, showing your understanding of our local work culture. Technical explanations could be more concise and tailored to Singapore's market context. Overall, you've shown good communication skills and the professional demeanor valued by employers in Singapore.");
      }
    }
  });

  const handleNextQuestion = () => {
    if (currentQuestion < activeQuestions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
      setIsRecording(false);
      setInterviewerSpeaking(false);
      
      // Keep interviewer ready state true
      setInterviewerReady(true);
      
      // If in text mode, always show questions immediately
      if (responseMode === "text") {
        setShowQuestions(true);
      } else {
        // Only in video mode, we temporarily hide questions
        setShowQuestions(false);
        // But make sure they reappear soon
        setTimeout(() => {
          setShowQuestions(true);
        }, 500);
      }
    } else {
      // End interview and move to feedback step
      setStep("feedback");
      
      // Convert video responses to text if possible for better analysis
      // In a real implementation, you would need to transcribe video responses
      // Here we'll just count video responses as submitted without transcription
      const combinedResponses: Record<number, string> = { ...responses };
      
      // Add placeholders for video responses that don't have text
      Object.keys(videoResponses).forEach((questionIndex) => {
        const index = parseInt(questionIndex);
        if (!combinedResponses[index]) {
          combinedResponses[index] = "[Video response submitted]";
        }
      });
      
      // Analyze the interview with OpenAI
      analyzeInterview.mutate({
        jobTitle,
        industry: industry || undefined,
        interviewType,
        questions: activeQuestions,
        responses: combinedResponses,
        responseCount: Object.keys(combinedResponses).length,
        experience: experience || undefined
      });
    }
  };

  const handleTextResponse = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setResponses({
      ...responses,
      [currentQuestion]: e.target.value
    });
  };
  
  // Function to analyze the current response using OpenAI
  const handleAnalyzeResponse = () => {
    // Check if we have a response for the current question
    const responseText = responses[currentQuestion];
    const videoBlob = videoResponses[currentQuestion];
    
    if (!responseText && !videoBlob) {
      toast({
        title: "No Response",
        description: "Please provide a response before requesting analysis.",
        variant: "destructive",
      });
      return;
    }
    
    // For now, we can only analyze text responses
    // In a production app, we would transcribe the video first
    if (!responseText && videoBlob) {
      toast({
        title: "Video Transcription Required",
        description: "Currently we can only analyze text responses. Please use the text response tab.",
        variant: "destructive",
      });
      return;
    }
    
    // Prepare data for analysis
    analyzeResponse.mutate({
      transcript: responseText,
      question: activeQuestions[currentQuestion],
      jobRole: jobTitle,
      industry: industry || undefined,
      experience: experience || undefined
    });
  };

  const handleStartOver = () => {
    setStep("prep");
    setCurrentQuestion(0);
    setResponses({});
    setVideoResponses({});
    setFeedback("");
    setIsRecording(false);
    setResponseMode("video");
    // Reset interviewer states
    setInterviewerReady(false);
    setShowQuestions(false);
    setInterviewerSpeaking(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Mock Interview Simulator</h1>
      </div>

      <Card>
        <CardContent className="p-6">
          {step === "prep" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">Set Up Your Mock Interview</h2>
                <p className="text-gray-600 mb-6">
                  Prepare for your upcoming interviews by practicing with our AI-powered mock interview simulator. 
                  Customize your session below to get targeted practice.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="job-title" className="text-[#4A4A4A]">Job Title</Label>
                    <input
                      id="job-title"
                      type="text"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      className="w-full p-2 mt-1 border rounded-md focus:outline-none focus:ring-2 focus:ring-[#4A90E2]"
                      placeholder="e.g. Software Engineer"
                    />
                  </div>
                  <div>
                    <Label htmlFor="industry" className="text-[#4A4A4A]">Industry</Label>
                    <input
                      id="industry"
                      type="text"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full p-2 mt-1 border rounded-md focus:outline-none focus:ring-2 focus:ring-[#4A90E2]"
                      placeholder="e.g. Technology"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label htmlFor="experience" className="text-[#4A4A4A]">Experience Level</Label>
                    <Select value={experience} onValueChange={setExperience}>
                      <SelectTrigger id="experience" className="w-full">
                        <SelectValue placeholder="Select experience level" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="entry-level">Entry Level (0-2 years)</SelectItem>
                        <SelectItem value="mid-level">Mid Level (3-5 years)</SelectItem>
                        <SelectItem value="senior-level">Senior Level (6+ years)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="interview-type" className="text-[#4A4A4A]">Interview Type</Label>
                    <Select value={interviewType} onValueChange={setInterviewType}>
                      <SelectTrigger id="interview-type" className="w-full">
                        <SelectValue placeholder="Select interview type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="behavioral">Behavioral Interview</SelectItem>
                        <SelectItem value="technical">Technical Interview</SelectItem>
                        <SelectItem value="situational">Situational Interview</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="bg-blue-50 p-4 rounded-md border border-blue-100">
                <h3 className="text-[#4A4A4A] font-medium mb-2">Singapore Interview Tips</h3>
                <ul className="text-sm text-gray-600 space-y-2 list-disc pl-5">
                  <li>Prepare in a quiet environment with good lighting and a stable internet connection.</li>
                  <li>Dress professionally - business formal is still preferred in Singapore's corporate culture.</li>
                  <li>Speak clearly at a moderate pace, avoiding excessive Singlish in formal interviews.</li>
                  <li>Use the STAR method with examples from Singapore or regional Southeast Asian contexts.</li>
                  <li>Be prepared to discuss your educational background, especially if you've attended local institutions.</li>
                  <li>Research Singapore's industry regulations and standards relevant to your field.</li>
                </ul>
              </div>

              <div className="flex justify-end">
                <Button 
                  onClick={handleStartInterview}
                  className="bg-[#4A90E2] hover:bg-opacity-90"
                  disabled={generateInterview.isPending || generateQuestions.isPending || isLoadingQuestions}
                >
                  {generateInterview.isPending || generateQuestions.isPending || isLoadingQuestions ? (
                    <>
                      <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                      {isLoadingQuestions ? "Generating Questions..." : "Setting Up..."}
                    </>
                  ) : (
                    "Start Interview"
                  )}
                </Button>
              </div>
            </div>
          )}

          {step === "interview" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-[#4A4A4A]">
                  {jobTitle} Interview
                </h2>
                <Badge variant="outline" className="bg-blue-50 text-blue-700">
                  Question {currentQuestion + 1} of {activeQuestions.length}
                </Badge>
              </div>

              <Progress value={(currentQuestion / (activeQuestions.length - 1)) * 100} />
              
              {showQuestions && (
                <div className="bg-blue-50 p-4 rounded-md">
                  <p className="text-[#4A4A4A] font-medium">{activeQuestions[currentQuestion]}</p>
                </div>
              )}

              {responseMode === "text" ? (
                /* For text mode, don't display video components */
                null
              ) : (
                /* Only display video components for video mode */
                <div className="relative flex flex-col sm:flex-row gap-4 items-center justify-center">
                  {/* Interviewer column */}
                  <div className="bg-black rounded-lg shadow-sm overflow-hidden relative" style={{ width: "180px", height: "320px" }}>
                    <Interviewer 
                      question={activeQuestions[currentQuestion]}
                      speaking={interviewerSpeaking} // Only speak when recording is started
                      onFinishedSpeaking={() => {
                        console.log("Interviewer finished speaking in MockInterview");
                        
                        // Make sure we're not actively speaking anymore
                        setInterviewerSpeaking(false);
                        
                        if (!interviewerReady) {
                          console.log("Setting interviewerReady to true");
                          setInterviewerReady(true);
                          // Delay showing questions for a brief moment to ensure avatar is visible
                          setTimeout(() => {
                            console.log("Showing questions after delay");
                            setShowQuestions(true);
                          }, 300);
                        } else {
                          console.log("Interviewer was already ready");
                          setShowQuestions(true);
                        }
                      }}
                      className="w-full h-full"
                    />
                  </div>
                  
                  {/* Response area column - match the same dimensions */}
                  <div className="bg-black rounded-lg shadow-sm overflow-hidden" style={{ width: "180px", height: "320px" }}>
                    {responseMode === "video" && !videoResponses[currentQuestion] ? (
                      <VideoRecorder 
                        isRecording={isRecording}
                        onRecordingStateChange={setIsRecording}
                        onVideoSaved={(blob) => {
                          setVideoResponses({
                            ...videoResponses,
                            [currentQuestion]: blob
                          });
                        }}
                      />
                    ) : responseMode === "video" && videoResponses[currentQuestion] ? (
                      <VideoReview 
                        videoBlob={videoResponses[currentQuestion]}
                        questionText={activeQuestions[currentQuestion]}
                        questionNumber={currentQuestion + 1}
                        disableControls={true}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gray-100">
                        <div className="text-center p-4">
                          <p className="text-gray-500 mb-2">Select "Video Response" to record</p>
                          <p className="text-sm text-gray-400">Or use text mode to type your response</p>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* Loading overlay while the interviewer avatar is being prepared */}
                  {!interviewerReady && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-white bg-opacity-95 z-10 rounded-lg backdrop-blur-sm">
                      <div className="relative mb-6">
                        <div className="animate-spin h-16 w-16 border-4 border-blue-500 border-t-transparent rounded-full"></div>
                        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-blue-600 font-bold">
                          3s
                        </div>
                      </div>
                      <p className="text-gray-700 font-medium">Preparing your interviewer...</p>
                      <p className="text-gray-500 text-sm mt-2">This may take a few moments</p>
                    </div>
                  )}
                </div>
              )}

              <Tabs defaultValue="video" className="w-full" onValueChange={(value) => {
                  const newMode = value as "text" | "video";
                  setResponseMode(newMode);
                  
                  // If switching to text mode, ensure questions are shown and interviewer is marked as ready
                  if (newMode === "text") {
                    setInterviewerReady(true);
                    setShowQuestions(true);
                  }
                }}>
                <TabsList className="mb-4">
                  <TabsTrigger value="video">
                    <Video className="h-4 w-4 mr-2" />
                    Video Response
                  </TabsTrigger>
                  <TabsTrigger value="text">
                    <MessageSquare className="h-4 w-4 mr-2" />
                    Text Response
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="video" className="space-y-4">
                  {/* Only show recording controls here - the video preview is already in the right column */}
                  <div className="flex justify-center mt-4">
                    <Button
                      onClick={handleToggleRecording}
                      className={`${isRecording ? 'bg-red-500 hover:bg-red-600' : 'bg-[#4A90E2] hover:bg-opacity-90'}`}
                    >
                      {isRecording ? (
                        <>
                          <MicOff className="h-4 w-4 mr-2" />
                          Stop Recording
                        </>
                      ) : (
                        <>
                          <Mic className="h-4 w-4 mr-2" />
                          Start Recording
                        </>
                      )}
                    </Button>
                  </div>
                  
                  <Alert className={isRecording ? 'bg-red-50 border-red-200' : 'hidden'}>
                    <AlertDescription>
                      Your answer is being recorded. Try to speak clearly and maintain eye contact with the camera.
                    </AlertDescription>
                  </Alert>
                </TabsContent>
                
                <TabsContent value="text" className="space-y-4">
                  <Textarea
                    placeholder="Type your response here..."
                    className="min-h-[150px]"
                    value={responses[currentQuestion] || ''}
                    onChange={handleTextResponse}
                  />
                  
                  <div className="flex justify-end">
                    <Button
                      onClick={handleAnalyzeResponse}
                      variant="outline"
                      className="gap-2"
                      disabled={analyzeResponse.isPending || !responses[currentQuestion]}
                    >
                      {analyzeResponse.isPending ? (
                        <>
                          <span className="animate-spin h-4 w-4 border-b-2 border-blue-600 rounded-full"></span>
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          Analyze Response
                        </>
                      )}
                    </Button>
                  </div>
                  
                  {currentResponseFeedback && (
                    <div className="mt-6 border rounded-lg p-4 bg-blue-50">
                      <h3 className="font-semibold text-lg mb-3">Response Analysis</h3>
                      
                      <div className="mb-4">
                        <h4 className="font-medium text-sm text-gray-500 mb-1">Summary</h4>
                        <p className="text-gray-700">{currentResponseFeedback.summary}</p>
                      </div>
                      
                      <div className="flex items-center mb-4">
                        <h4 className="font-medium text-sm text-gray-500 mr-2">Score:</h4>
                        <div className="flex items-center">
                          <span className="text-lg font-bold text-blue-600">{currentResponseFeedback.score}/10</span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <h4 className="font-medium text-sm text-gray-500 mb-2">Strengths</h4>
                          <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">
                            {currentResponseFeedback.strengths.map((strength, index) => (
                              <li key={index}>{strength}</li>
                            ))}
                          </ul>
                        </div>
                        
                        <div>
                          <h4 className="font-medium text-sm text-gray-500 mb-2">Areas for Improvement</h4>
                          <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">
                            {currentResponseFeedback.areasForImprovement.map((area, index) => (
                              <li key={index}>{area}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      
                      <div className="mt-4">
                        <h4 className="font-medium text-sm text-gray-500 mb-2">Tips</h4>
                        <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">
                          {currentResponseFeedback.tips.map((tip, index) => (
                            <li key={index}>{tip}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </TabsContent>
              </Tabs>

              <div className="flex justify-between mt-8">
                <Button variant="outline" onClick={handleStartOver}>
                  Start Over
                </Button>
                <Button
                  onClick={handleNextQuestion}
                  className="bg-[#4A90E2] hover:bg-opacity-90"
                >
                  {currentQuestion < activeQuestions.length - 1 ? (
                    <>
                      Next Question
                      <SkipForward className="ml-2 h-4 w-4" />
                    </>
                  ) : (
                    'Finish Interview'
                  )}
                </Button>
              </div>
            </div>
          )}

          {step === "feedback" && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="inline-flex items-center justify-center p-4 bg-green-100 rounded-full mb-4">
                  <CheckCircle className="h-10 w-10 text-green-600" />
                </div>
                <h2 className="text-xl font-semibold text-[#4A4A4A] mb-3">
                  Interview Completed!
                </h2>
                
                <div className="flex justify-center mb-5">
                  <div className="bg-white border shadow-sm rounded-xl p-4 w-64">
                    <div className="flex items-center justify-center mb-2">
                      <div className="relative w-24 h-24">
                        {/* Background circle */}
                        <div className="absolute inset-0 rounded-full border-8 border-gray-100"></div>
                        
                        {/* Progress circle - dynamically sized based on score */}
                        <svg className="absolute inset-0" width="100%" height="100%" viewBox="0 0 100 100">
                          <circle 
                            cx="50" cy="50" r="46" 
                            fill="none"
                            stroke="#EDF2F7" 
                            strokeWidth="8"
                          />
                          <circle 
                            cx="50" cy="50" r="46" 
                            fill="none"
                            stroke={interviewScore >= 80 ? "#48BB78" : interviewScore >= 60 ? "#ED8936" : "#F56565"} 
                            strokeWidth="8"
                            strokeDasharray={`${interviewScore * 2.89}, 1000`}
                            transform="rotate(-90, 50, 50)"
                            strokeLinecap="round"
                          />
                        </svg>
                        
                        {/* Score text */}
                        <div className="absolute inset-0 flex items-center justify-center">
                          {analyzeInterview.isPending ? (
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
                          ) : (
                            <div className="text-2xl font-bold">{interviewScore}%</div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-sm font-medium text-gray-700">Overall Interview Score</div>
                      <div className="text-xs text-gray-500 mt-1">Based on your responses</div>
                    </div>
                  </div>
                </div>
                
                <p className="text-gray-600">
                  {analyzeInterview.isPending ? (
                    <span className="flex items-center gap-2">
                      <span className="animate-spin h-4 w-4 border-t-2 border-b-2 border-blue-500 rounded-full"></span>
                      Generating personalized feedback...
                    </span>
                  ) : (
                    "Great job! Here's your personalized feedback from the interviewer."
                  )}
                </p>
              </div>

              <div className="flex justify-center my-8">
                <div className="flex justify-center">
                  <div className="bg-black rounded-lg shadow-md overflow-hidden" style={{ width: "180px", height: "320px" }}>
                    <Interviewer 
                      question={feedback}
                      speaking={step === "feedback"} // Only speak in feedback step
                      onFinishedSpeaking={() => {
                        // Keep the interviewer visible after speaking
                        console.log("Interviewer finished speaking feedback");
                      }}
                      className="w-full h-full"
                    />
                  </div>
                </div>
              </div>
              
              {/* Video Responses Section */}
              {Object.keys(videoResponses).length > 0 && (
                <div className="space-y-5 mt-8">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg text-[#4A4A4A]">
                      Your Video Responses
                    </h3>
                    <Badge variant="outline" className="bg-blue-50 text-blue-700 ml-2">
                      {Object.keys(videoResponses).length} {Object.keys(videoResponses).length === 1 ? 'Response' : 'Responses'}
                    </Badge>
                  </div>
                  
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {Object.entries(videoResponses).map(([questionIndex, blob]) => (
                      <div key={questionIndex} className="bg-white shadow-sm border rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="font-medium text-gray-700 mb-2 flex items-center">
                          <div className="bg-blue-100 text-blue-800 w-6 h-6 rounded-full flex items-center justify-center mr-2 text-xs font-bold">
                            {parseInt(questionIndex) + 1}
                          </div>
                          <div className="text-sm">{activeQuestions[parseInt(questionIndex)].substring(0, 70)}...</div>
                        </div>
                        <VideoReview 
                          videoBlob={blob} 
                          questionText={activeQuestions[parseInt(questionIndex)]}
                          questionNumber={parseInt(questionIndex) + 1}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Text Responses Section */}
              {Object.keys(responses).length > 0 && (
                <div className="space-y-5 mt-8">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg text-[#4A4A4A]">
                      Your Text Responses
                    </h3>
                    <Badge variant="outline" className="bg-green-50 text-green-700 ml-2">
                      {Object.keys(responses).length} {Object.keys(responses).length === 1 ? 'Response' : 'Responses'}
                    </Badge>
                  </div>
                  
                  <div className="space-y-4">
                    {Object.entries(responses).map(([questionIndex, response]) => (
                      <div key={questionIndex} className="bg-white shadow-sm border rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="font-medium text-gray-700 mb-2 flex items-center">
                          <div className="bg-green-100 text-green-800 w-6 h-6 rounded-full flex items-center justify-center mr-2 text-xs font-bold">
                            {parseInt(questionIndex) + 1}
                          </div>
                          <span>{activeQuestions[parseInt(questionIndex)]}</span>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-md text-gray-600">
                          {response}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="bg-blue-50 p-4 rounded-md border border-blue-100">
                  <h3 className="text-[#4A4A4A] font-medium mb-2">Strengths</h3>
                  <ul className="text-sm text-gray-600 space-y-2 list-disc pl-5">
                    {analyzeInterview.isPending ? (
                      <li className="flex items-center gap-2">
                        <span className="animate-pulse h-2 w-2 bg-blue-500 rounded-full"></span>
                        Analyzing your strengths...
                      </li>
                    ) : analyzeInterview.data?.strengths ? (
                      analyzeInterview.data.strengths.map((strength: string, index: number) => (
                        <li key={index}>{strength}</li>
                      ))
                    ) : overallFeedback.strengths.map((strength, index) => (
                      <li key={index}>{strength}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-amber-50 p-4 rounded-md border border-amber-100">
                  <h3 className="text-[#4A4A4A] font-medium mb-2">Areas for Improvement</h3>
                  <ul className="text-sm text-gray-600 space-y-2 list-disc pl-5">
                    {analyzeInterview.isPending ? (
                      <li className="flex items-center gap-2">
                        <span className="animate-pulse h-2 w-2 bg-amber-500 rounded-full"></span>
                        Analyzing areas for improvement...
                      </li>
                    ) : analyzeInterview.data?.areasForImprovement ? (
                      analyzeInterview.data.areasForImprovement.map((area: string, index: number) => (
                        <li key={index}>{area}</li>
                      ))
                    ) : overallFeedback.areasForImprovement.map((area, index) => (
                      <li key={index}>{area}</li>
                    ))}
                  </ul>
                </div>
              </div>
              
              <div className="bg-green-50 p-4 rounded-md border border-green-100 mb-6">
                <h3 className="text-[#4A4A4A] font-medium mb-2">Tips for Next Interview</h3>
                <ul className="text-sm text-gray-600 space-y-2 list-disc pl-5">
                  {analyzeInterview.isPending ? (
                    <li className="flex items-center gap-2">
                      <span className="animate-pulse h-2 w-2 bg-green-500 rounded-full"></span>
                      Generating interview tips...
                    </li>
                  ) : analyzeInterview.data?.tips ? (
                    analyzeInterview.data.tips.map((tip: string, index: number) => (
                      <li key={index}>{tip}</li>
                    ))
                  ) : overallFeedback.tips.map((tip, index) => (
                    <li key={index}>{tip}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col space-y-4 mt-8">
                <div className="flex justify-between">
                  <Button variant="outline" onClick={handleStartOver}>
                    Start New Interview
                  </Button>
                  <Button 
                    className="bg-[#4A90E2] hover:bg-opacity-90"
                    disabled={Object.keys(videoResponses).length === 0 && Object.keys(responses).length === 0 || saveInterviewResults.isPending}
                    onClick={() => saveInterviewResults.mutate()}
                  >
                    {saveInterviewResults.isPending ? (
                      <>
                        <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" />
                        Save Results
                      </>
                    )}
                  </Button>
                </div>
                <div className="flex justify-center">
                  <Link href="/tools/interview-history">
                    <Button variant="ghost" className="text-[#4A90E2]">
                      <History className="h-4 w-4 mr-2" />
                      View Interview History
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Helper component for progress bar (missing from imports)
function Progress({ value }: { value: number }) {
  return (
    <div className="w-full bg-gray-200 rounded-full h-2.5">
      <div 
        className="bg-[#4A90E2] h-2.5 rounded-full" 
        style={{ width: `${value}%` }}
      ></div>
    </div>
  );
}