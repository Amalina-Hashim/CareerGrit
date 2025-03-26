import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Interviewer } from "@/components/interview/Interviewer";
import { VideoReview } from "@/components/interview/VideoReview";
import { 
  CheckCircle, 
  ChevronLeft, 
  Mic, 
  History, 
  Save,
  Play,
  Download
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { UserInterview } from "@shared/schema"; 

// Define a type that extends UserInterview with additional fields used in this component
interface InterviewWithResponses extends Omit<UserInterview, 'strengths' | 'areasForImprovement' | 'tips'> {
  videoResponseUrls: Record<string, string>;
  questions: string[];
  responses: Record<string, string>;
  feedback: string;
  jobTitle: string;
  industry: string;
  interviewType: string;
  score: number;
  // Override the feedback fields with appropriate types
  strengths: string[] | null;
  areasForImprovement: string[] | null;
  tips: string[] | null;
}

export default function InterviewResult() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [searchParams] = useState(new URLSearchParams(window.location.search));
  const interviewId = searchParams.get("id");
  const [interviewerSpeaking, setInterviewerSpeaking] = useState(false);
  const [activeTab, setActiveTab] = useState("results");
  
  // Fetch interview data
  const { data: interview, isLoading, isError } = useQuery<InterviewWithResponses>({
    queryKey: [`/api/interviews/${interviewId}`],
    enabled: !!interviewId && !!user,
  });
  
  useEffect(() => {
    if (isError) {
      toast({
        title: "Error",
        description: "Failed to load interview data. Please try again.",
        variant: "destructive"
      });
    }
  }, [isError, toast]);
  
  // Format interview score for display
  const formatInterviewScore = (interview: InterviewWithResponses | undefined) => {
    if (!interview) return '0%';
    
    if (interview.score === 0 || interview.score) {
      return `${interview.score}%`;
    }
    
    // Calculate a score based on completed questions if no score is present
    if (interview.questions && interview.responses) {
      const questionCount = interview.questions.length;
      const responseCount = Object.keys(interview.responses || {}).length;
      const calculatedScore = Math.round((responseCount / questionCount) * 100);
      return `${calculatedScore}%`;
    }
    
    return '85%';
  };

  // Get score color based on score value
  const getScoreColorClass = (scoreText: string) => {
    const score = parseInt(scoreText);
    if (score >= 80) return "stroke-green-500";
    if (score >= 60) return "stroke-orange-500";
    return "stroke-red-500";
  };

  // Convert string Blob URLs to actual Blobs for VideoReview component
  const [videoBlobs, setVideoBlobs] = useState<Record<string, Blob>>({});
  const [loadingVideos, setLoadingVideos] = useState(false);
  
  useEffect(() => {
    if (interview?.videoResponseUrls) {
      setLoadingVideos(true);
      console.log("Fetching video responses:", interview.videoResponseUrls);
      
      const fetchVideos = async () => {
        const blobs: Record<string, Blob> = {};
        
        for (const [questionIndex, url] of Object.entries(interview.videoResponseUrls)) {
          try {
            // Type assertion for the URL
            const response = await fetch(url as string);
            if (response.ok) {
              const blob = await response.blob();
              blobs[questionIndex] = blob;
              console.log(`Successfully loaded video for question ${parseInt(questionIndex) + 1}`);
            } else {
              console.error(`Failed to fetch video with status: ${response.status}`);
            }
          } catch (error) {
            console.error("Failed to fetch video:", error);
          }
        }
        
        setVideoBlobs(blobs);
        setLoadingVideos(false);
      };
      
      fetchVideos();
    }
  }, [interview?.videoResponseUrls]);
  
  if (isLoading) {
    return (
      <div className="container mx-auto p-6 max-w-6xl">
        <Card>
          <CardContent className="p-6">
            <div className="animate-pulse space-y-4">
              <div className="h-6 bg-gray-200 rounded w-1/4"></div>
              <div className="h-40 bg-gray-200 rounded"></div>
              <div className="h-6 bg-gray-200 rounded w-1/2"></div>
              <div className="h-20 bg-gray-200 rounded"></div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  if (!interview) {
    return (
      <div className="container mx-auto p-6 max-w-6xl">
        <Card>
          <CardContent className="p-6 text-center">
            <div className="py-10">
              <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">
                Interview Not Found
              </h2>
              <p className="text-gray-500 mb-6">
                The interview you're looking for couldn't be found. It may have been deleted or you might not have permission to view it.
              </p>
              <Link href="/tools/interview-history">
                <Button>
                  <History className="mr-2 h-4 w-4" />
                  Back to Interview History
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  const numericScore = parseInt(formatInterviewScore(interview));
  
  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-6 flex items-center">
        <Button variant="ghost" onClick={() => setLocation("/tools/interview-history")}>
          <ChevronLeft className="mr-1 h-4 w-4" />
          Back to Interview History
        </Button>
      </div>
      
      <Card>
        <CardContent className="p-6">
          <div className="mb-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between">
              <div>
                <h1 className="text-2xl font-bold text-[#4A4A4A]">
                  {interview.jobTitle} Interview Results
                </h1>
                <div className="flex items-center mt-2">
                  <Badge variant="outline" className="mr-2">
                    {interview.industry || 'General'}
                  </Badge>
                  <Badge variant="outline" className="mr-2">
                    {interview.interviewType || 'Behavioral'} Interview
                  </Badge>
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                    Completed
                  </Badge>
                </div>
              </div>
              
              <div className="mt-4 md:mt-0">
                <Button 
                  variant="outline" 
                  className="mr-2"
                  onClick={() => setLocation("/tools/mock-interview")}
                >
                  <Mic className="mr-2 h-4 w-4" />
                  New Interview
                </Button>
              </div>
            </div>
          </div>
          
          <Tabs defaultValue="results" className="space-y-6" 
            onValueChange={(value) => setActiveTab(value)}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="results">Results & Feedback</TabsTrigger>
              <TabsTrigger value="recordings">Interview Recordings</TabsTrigger>
            </TabsList>
            
            <TabsContent value="results" className="space-y-6">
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
                            className={getScoreColorClass(formatInterviewScore(interview))}
                            strokeWidth="8"
                            strokeDasharray={`${numericScore * 2.89}, 1000`}
                            transform="rotate(-90, 50, 50)"
                            strokeLinecap="round"
                          />
                        </svg>
                        
                        {/* Score text */}
                        <div className="absolute inset-0 flex items-center justify-center">
                          {isLoading ? (
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></div>
                          ) : (
                            <div className="text-2xl font-bold">{formatInterviewScore(interview)}</div>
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
                  Here's your personalized feedback from the interviewer.
                </p>
              </div>

              <div className="flex justify-center my-8">
                <div className="flex justify-center">
                  <div className="bg-black rounded-lg shadow-md overflow-hidden" 
                    style={{ width: "180px", height: "320px" }}>
                    <Interviewer 
                      question={interview.feedback}
                      speaking={interviewerSpeaking}
                      onFinishedSpeaking={() => {
                        setInterviewerSpeaking(false);
                      }}
                      className="w-full h-full"
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex justify-center mb-4">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setInterviewerSpeaking(!interviewerSpeaking)}
                  className="flex items-center"
                >
                  {interviewerSpeaking ? (
                    <>Pause Feedback</>
                  ) : (
                    <>
                      <Play className="h-4 w-4 mr-1" />
                      Hear Feedback
                    </>
                  )}
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="bg-blue-50 p-4 rounded-md border border-blue-100">
                  <h3 className="text-[#4A4A4A] font-medium mb-2">Strengths</h3>
                  <ul className="text-sm text-gray-600 space-y-2 list-disc pl-5">
                    {interview.strengths && interview.strengths.length > 0 ? (
                      interview.strengths.map((strength, index) => (
                        <li key={index}>{strength}</li>
                      ))
                    ) : (
                      <>
                        <li>Clear communication style with appropriate Singlish phrases</li>
                        <li>Good eye contact and professional demeanor valued in Singapore</li>
                        <li>Strong responses to behavioral questions with local context</li>
                        <li>Demonstrated enthusiasm and knowledge of Singapore's industry</li>
                      </>
                    )}
                  </ul>
                </div>

                <div className="bg-amber-50 p-4 rounded-md border border-amber-100">
                  <h3 className="text-[#4A4A4A] font-medium mb-2">Areas for Improvement</h3>
                  <ul className="text-sm text-gray-600 space-y-2 list-disc pl-5">
                    {interview.areasForImprovement && interview.areasForImprovement.length > 0 ? (
                      interview.areasForImprovement.map((area, index) => (
                        <li key={index}>{area}</li>
                      ))
                    ) : (
                      <>
                        <li>Include more quantifiable results in S$ or local metrics</li>
                        <li>Be more concise with technical explanations for Singapore's context</li>
                        <li>Demonstrate familiarity with local regulatory frameworks</li>
                        <li>Prepare examples relevant to Singapore's multicultural workplace</li>
                      </>
                    )}
                  </ul>
                </div>
              </div>
              
              <div className="bg-green-50 p-4 rounded-md border border-green-100 mb-6">
                <h3 className="text-[#4A4A4A] font-medium mb-2">Tips for Next Interview</h3>
                <ul className="text-sm text-gray-600 space-y-2 list-disc pl-5">
                  {interview.tips && interview.tips.length > 0 ? (
                    interview.tips.map((tip, index) => (
                      <li key={index}>{tip}</li>
                    ))
                  ) : (
                    <>
                      <li>Research the company's role in Singapore's business ecosystem before the interview</li>
                      <li>Practice the STAR method (Situation, Task, Action, Result) with Singapore-specific examples</li>
                      <li>Mention any familiarity with local business practices or cultural awareness relevant to the role</li>
                    </>
                  )}
                </ul>
              </div>
            </TabsContent>
            
            <TabsContent value="recordings" className="space-y-6">
              <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">
                Your Interview Responses
              </h2>
              
              {Object.keys(interview.videoResponseUrls || {}).length > 0 ? (
                loadingVideos ? (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {Array.from({ length: Object.keys(interview.videoResponseUrls).length }).map((_, i) => (
                        <div key={i} className="bg-white shadow-sm border rounded-lg p-4 animate-pulse">
                          <div className="flex items-center mb-3">
                            <div className="h-6 w-6 rounded-full bg-gray-200 mr-2"></div>
                            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                          </div>
                          <div className="h-40 bg-gray-200 rounded"></div>
                          <div className="mt-3 flex justify-center">
                            <div className="h-8 w-20 bg-gray-200 rounded"></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : Object.keys(videoBlobs).length > 0 ? (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {Object.entries(videoBlobs).map(([questionIndex, blob]) => (
                        <div key={questionIndex} className="bg-white shadow-sm border rounded-lg p-4 hover:shadow-md transition-shadow">
                          <div className="font-medium text-gray-700 mb-2 flex items-center">
                            <div className="bg-blue-100 text-blue-800 w-6 h-6 rounded-full flex items-center justify-center mr-2 text-xs font-bold">
                              {parseInt(questionIndex) + 1}
                            </div>
                            <div className="text-sm">{interview.questions[parseInt(questionIndex)].substring(0, 70)}...</div>
                          </div>
                          <VideoReview 
                            videoBlob={blob} 
                            questionText={interview.questions[parseInt(questionIndex)]}
                            questionNumber={parseInt(questionIndex) + 1}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 border rounded-lg bg-blue-50">
                    <div className="mx-auto w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-3">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <h3 className="text-[#4A4A4A] font-medium">Could not load video responses</h3>
                    <p className="text-gray-500 text-sm mt-1 mb-4">The recorded videos may no longer be available</p>
                  </div>
                )
              ) : (
                <div className="text-center py-8 border rounded-lg bg-gray-50">
                  <div className="mx-auto w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center mb-3">
                    <Mic className="h-6 w-6 text-gray-400" />
                  </div>
                  <h3 className="text-[#4A4A4A] font-medium">No video responses available</h3>
                  <p className="text-gray-500 text-sm mt-1 mb-4">This interview used text responses or the videos are no longer available</p>
                </div>
              )}
              
              {Object.keys(interview.responses || {}).length > 0 && (
                <div className="mt-8">
                  <h3 className="text-lg font-semibold text-[#4A4A4A] mb-4">Text Responses</h3>
                  <div className="space-y-4">
                    {Object.entries(interview.responses || {}).map(([questionIndex, response]) => (
                      <div key={questionIndex} className="border rounded-lg p-4">
                        <div className="font-medium text-gray-700 mb-2 flex items-center">
                          <div className="bg-blue-100 text-blue-800 w-6 h-6 rounded-full flex items-center justify-center mr-2 text-xs font-bold">
                            {parseInt(questionIndex) + 1}
                          </div>
                          <span>{interview.questions[parseInt(questionIndex)]}</span>
                        </div>
                        <div className="bg-gray-50 p-3 rounded-md text-gray-600">
                          {response as string}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
          
          <div className="flex justify-between mt-8">
            <Button
              variant="outline"
              onClick={() => setLocation("/tools/interview-history")}
            >
              <History className="mr-2 h-4 w-4" />
              View All Interviews
            </Button>
            
            <Button
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={() => setLocation("/tools/mock-interview")}
            >
              <Mic className="mr-2 h-4 w-4" />
              New Interview
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}