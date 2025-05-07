import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BarChart,
  Calendar,
  Clipboard,
  Mic,
  FileText,
  Briefcase,
  Star,
  CalendarCheck,
  Lock,
  Eye,
  Download,
  RefreshCw
} from "lucide-react";
import { getAuthToken, refreshUserData } from "@/lib/auth";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { UserInterview } from "@shared/schema";
import { queryClient } from "@/lib/queryClient";
import EventsBanner from "@/components/events/EventsBanner";

export default function UserDashboard() {
  const { user } = useAuth();
  const [resumeDialogOpen, setResumeDialogOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
  // Refresh user data on component mount
  useEffect(() => {
    const updateUserData = async () => {
      try {
        setRefreshing(true);
        const updatedUser = await refreshUserData();
        if (updatedUser) {
          console.log("Dashboard: Successfully refreshed user data");
          // Force refresh all queries
          queryClient.invalidateQueries();
        }
      } catch (error) {
        console.error("Dashboard: Error refreshing user data:", error);
      } finally {
        setRefreshing(false);
      }
    };
    
    updateUserData();
  }, []);
  
  // Fetch user recommendations
  const { data: recommendations, isLoading: recommendationsLoading } = useQuery({
    queryKey: ["/api/recommendations"],
    enabled: !!user,
  });

  // Fetch user achievements
  const { data: achievements, isLoading: achievementsLoading } = useQuery({
    queryKey: user ? [`/api/users/${user.id}/achievements`] : ["no-achievements"],
    enabled: !!user,
  });

  // Fetch user assessment results
  const { data: assessmentResults, isLoading: assessmentResultsLoading } = useQuery({
    queryKey: user ? [`/api/users/${user.id}/assessment-results`] : ["no-assessment-results"],
    enabled: !!user,
  });
  
  // Define types for resume data
  interface ResumeSection {
    type: string;
    content: string | string[];
    items?: {
      title: string;
      company?: string;
      institution?: string;
      dates: string;
      description: string;
    }[];
  }

  interface ResumeData {
    id?: number;
    userId?: number;
    content: ResumeSection[];
    status?: string;
    version?: number;
    createdAt?: string;
    updatedAt?: string;
    suggestions?: string[];
  }
  
  // Fetch user's latest resume
  const { data: latestResume, isLoading: resumeLoading, refetch: refetchResume } = useQuery<ResumeData>({
    queryKey: user ? [`/api/users/${user.id}/latest-resume`] : ["no-resume"],
    enabled: !!user,
    refetchOnWindowFocus: true,
    staleTime: 10 * 1000, // 10 seconds
  });
  
  // Fetch user's interview history
  const { data: interviews, isLoading: interviewsLoading } = useQuery({
    queryKey: user ? [`/api/users/${user.id}/interviews`] : ["no-interviews"],
    enabled: !!user,
  });
  
  // Format interview data for display
  const formatInterviewScore = (interview: any) => {
    // Handle all possible cases of score data
    if (interview.score === 0 || interview.score) {
      return `${interview.score}%`;
    }
    
    // Calculate a score based on completed questions if no score is present
    if (interview.questions && interview.responses) {
      const questionCount = interview.questions.length;
      const responseCount = Object.keys(interview.responses).length;
      const calculatedScore = Math.round((responseCount / questionCount) * 100);
      return `${calculatedScore}%`;
    }
    
    // Fallback
    return '85%';
  };

  // Use the career readiness score directly from the user object
  // This score is calculated on the server based on profile completeness
  const getReadinessScore = () => {
    if (!user) return 0;
    // Use the career readiness score from the database
    return user.careerReadinessScore || 0;
  };

  // Get activity statuses
  const getActivityStatus = (activityType: 'assessment' | 'resume' | 'interview' | 'jobSearch') => {
    switch (activityType) {
      case 'assessment':
        return Array.isArray(assessmentResults) && assessmentResults.length > 0 
          ? 'Complete' 
          : 'Not Started';
      case 'resume':
        // Check if latest resume exists
        if (latestResume && latestResume.content && Array.isArray(latestResume.content) && latestResume.content.length > 0) {
          return 'Complete';
        }
        // Use a portion of the readiness score to indicate resume progress
        const resumeScore = user?.careerReadinessScore ? Math.floor(user.careerReadinessScore / 4) : 0;
        return resumeScore > 0 ? 'In Progress' : 'Not Started';
      case 'interview':
        return Array.isArray(interviews) && interviews.length > 0
          ? 'Complete'
          : 'Not Started';
      case 'jobSearch':
        // We should fetch this from job search activity
        return 'Not Started';
      default:
        return 'Not Started';
    }
  };

  // Get badge color based on status
  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'Complete':
        return 'bg-green-100 text-green-800';
      case 'In Progress':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const readinessScore = getReadinessScore();

  // Progress circle SVG component
  const ProgressCircle = ({ percentage = readinessScore }: { percentage?: number }) => (
    <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
      {/* Background circle */}
      <circle 
        cx="50" 
        cy="50" 
        r="40" 
        fill="none" 
        className="stroke-current text-gray-200" 
        strokeWidth="8"
      />
      
      {/* Progress arc - using circle with strokeDasharray for better cross-browser support */}
      <circle 
        cx="50" 
        cy="50" 
        r="40" 
        fill="none" 
        className="stroke-current text-[#4A90E2]" 
        strokeWidth="8"
        strokeDasharray={`${percentage * 0.01 * 2 * Math.PI * 40}, ${2 * Math.PI * 40}`}
        transform="rotate(-90, 50, 50)"
        strokeLinecap="round"
      />
      
      {/* Percentage text */}
      <text 
        x="50" 
        y="57" 
        className="text-2xl md:text-3xl font-bold" 
        textAnchor="middle"
        dominantBaseline="middle"
        fill="#4A4A4A"
      >
        {percentage}%
      </text>
    </svg>
  );

  // Function to manually refresh user data
  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      const updatedUser = await refreshUserData();
      if (updatedUser) {
        console.log("Dashboard: Successfully refreshed user data:", updatedUser);
        // Force refresh all queries
        queryClient.invalidateQueries();
      }
    } catch (error) {
      console.error("Dashboard: Error refreshing user data:", error);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div className="flex items-center">
          <h1 className="text-2xl font-bold text-[#4A4A4A]">Your Dashboard</h1>
          <Button 
            variant="ghost" 
            size="icon" 
            className="ml-2" 
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        <div className="mt-4 md:mt-0 flex gap-2">
          <Link href="/tools/coach-scheduler">
            <Button className="bg-[#FF6F61] text-white hover:bg-opacity-90">
              <Calendar className="mr-2 h-4 w-4" />
              Schedule Coaching
            </Button>
          </Link>
        </div>
      </div>

      {/* Overall Progress Section */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">
            Your Career Journey
          </h2>
          <div className="flex flex-col md:flex-row md:items-center">
            <div className="flex justify-center items-center h-44 w-full md:h-40 md:w-40 lg:h-44 lg:w-44 mx-auto md:mx-0 px-4 py-2">
              <div className="w-40 h-40 md:w-36 md:h-36 lg:w-40 lg:h-40">
                <ProgressCircle />
              </div>
            </div>
            <div className="ml-0 md:ml-8 mt-4 md:mt-0">
              <h3 className="text-lg font-medium text-[#4A4A4A]">
                Career Readiness Score
              </h3>
              <p className="text-gray-600 mb-4">
                You're making good progress on your career journey!
              </p>
              <div className="flex flex-wrap gap-2">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeColor(getActivityStatus('assessment'))}`}>
                  Assessment: {getActivityStatus('assessment')}
                </span>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeColor(getActivityStatus('resume'))}`}>
                  Resume: {getActivityStatus('resume')}
                </span>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeColor(getActivityStatus('interview'))}`}>
                  Mock Interview: {getActivityStatus('interview')}
                </span>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeColor(getActivityStatus('jobSearch'))}`}>
                  Job Search: {getActivityStatus('jobSearch')}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Upcoming Events Banner */}
      <EventsBanner />

      {/* Priority Tasks */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">
            Priority Actions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recommendationsLoading ? (
              Array(3).fill(0).map((_, i) => (
                <div key={i} className="border rounded-lg overflow-hidden shadow-sm animate-pulse">
                  <div className="bg-gray-200 h-2"></div>
                  <div className="p-4">
                    <div className="flex justify-between items-start">
                      <div className="h-4 bg-gray-200 w-3/4 rounded"></div>
                      <div className="h-4 bg-gray-200 w-1/4 rounded"></div>
                    </div>
                    <div className="h-12 bg-gray-200 w-full rounded mt-2"></div>
                    <div className="mt-4 flex justify-between items-center">
                      <div className="h-3 bg-gray-200 w-1/4 rounded"></div>
                      <div className="h-6 bg-gray-200 w-1/4 rounded"></div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <>
                {(!latestResume || !latestResume.content || latestResume.content.length === 0) && (
                  <div className="border rounded-lg overflow-hidden shadow-sm">
                    <div className="bg-[#4A90E2] h-2"></div>
                    <div className="p-4">
                      <div className="flex justify-between items-start">
                        <h3 className="font-semibold text-[#4A4A4A]">Complete Resume Review</h3>
                        <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2.5 py-0.5 rounded">High Priority</span>
                      </div>
                      <p className="text-sm text-gray-600 mt-2">Get personalized feedback on your resume from AI and career experts.</p>
                      <div className="mt-4 flex justify-between items-center">
                        <span className="text-xs text-gray-500">Est. time: 20 min</span>
                        <Link href="/tools/resume-builder">
                          <Button size="sm" className="bg-[#4A90E2] text-white hover:bg-opacity-90">Start Now</Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
                
                {latestResume && latestResume.content && latestResume.content.length > 0 && (
                  <div className="border rounded-lg overflow-hidden shadow-sm">
                    <div className="bg-green-500 h-2"></div>
                    <div className="p-4">
                      <div className="flex justify-between items-start">
                        <h3 className="font-semibold text-[#4A4A4A]">Improve Your Resume</h3>
                        <span className="bg-green-100 text-green-800 text-xs font-medium px-2.5 py-0.5 rounded">Ongoing</span>
                      </div>
                      <p className="text-sm text-gray-600 mt-2">Regularly update your resume to highlight your growing skills and experiences.</p>
                      <div className="mt-4 flex justify-between items-center">
                        <span className="text-xs text-gray-500">Est. time: 15 min</span>
                        <Link href="/tools/resume-builder">
                          <Button size="sm" className="bg-green-500 text-white hover:bg-opacity-90">Update Resume</Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                )}

                <div className="border rounded-lg overflow-hidden shadow-sm">
                  <div className="bg-[#FF6F61] h-2"></div>
                  <div className="p-4">
                    <div className="flex justify-between items-start">
                      <h3 className="font-semibold text-[#4A4A4A]">Practice Interview Skills</h3>
                      <span className="bg-red-100 text-red-800 text-xs font-medium px-2.5 py-0.5 rounded">Critical</span>
                    </div>
                    <p className="text-sm text-gray-600 mt-2">Practice with our AI-powered mock interview tool to prepare for your upcoming interviews.</p>
                    <div className="mt-4 flex justify-between items-center">
                      <span className="text-xs text-gray-500">Est. time: 45 min</span>
                      <Link href="/tools/mock-interview">
                        <Button size="sm" className="bg-[#FF6F61] text-white hover:bg-opacity-90">Start Practice</Button>
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="border rounded-lg overflow-hidden shadow-sm">
                  <div className="bg-[#4A90E2] h-2"></div>
                  <div className="p-4">
                    <div className="flex justify-between items-start">
                      <h3 className="font-semibold text-[#4A4A4A]">Update LinkedIn Profile</h3>
                      <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2.5 py-0.5 rounded">High Priority</span>
                    </div>
                    <p className="text-sm text-gray-600 mt-2">Follow our guide to optimize your LinkedIn profile for better visibility.</p>
                    <div className="mt-4 flex justify-between items-center">
                      <span className="text-xs text-gray-500">Est. time: 30 min</span>
                      <Link href="/recommendations">
                        <Button size="sm" className="bg-[#4A90E2] text-white hover:bg-opacity-90">View Guide</Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Quick Access Tools */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">
            Career Toolkit
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            <Link href="/assessment" className="flex flex-col items-center p-4 border rounded-lg hover:bg-[#F4F4F4] transition">
              <div className="h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center text-[#4A90E2] mb-3">
                <Clipboard className="h-6 w-6" />
              </div>
              <span className="text-center font-medium text-[#4A4A4A]">Assessment</span>
            </Link>

            <Link href="/tools/mock-interview" className="flex flex-col items-center p-4 border rounded-lg hover:bg-[#F4F4F4] transition">
              <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center text-green-600 mb-3">
                <Mic className="h-6 w-6" />
              </div>
              <span className="text-center font-medium text-[#4A4A4A]">Mock Interview</span>
            </Link>

            <Link href="/tools/resume-builder" className="flex flex-col items-center p-4 border rounded-lg hover:bg-[#F4F4F4] transition">
              <div className="h-12 w-12 bg-purple-100 rounded-full flex items-center justify-center text-purple-600 mb-3">
                <FileText className="h-6 w-6" />
              </div>
              <span className="text-center font-medium text-[#4A4A4A]">Resume Builder</span>
            </Link>

            <Link href="/tools/job-recommender" className="flex flex-col items-center p-4 border rounded-lg hover:bg-[#F4F4F4] transition">
              <div className="h-12 w-12 bg-amber-100 rounded-full flex items-center justify-center text-amber-600 mb-3">
                <Briefcase className="h-6 w-6" />
              </div>
              <span className="text-center font-medium text-[#4A4A4A]">Job Finder</span>
            </Link>
          </div>
          
          {latestResume && latestResume.content && (
            <div className="mt-6 border-t pt-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-semibold text-[#4A4A4A]">Latest Resume</h3>
                  <p className="text-sm text-gray-600">Your most recent resume is available for review</p>
                </div>
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="flex items-center"
                    onClick={() => setResumeDialogOpen(true)}
                  >
                    <Eye className="mr-1 h-4 w-4" />
                    View
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="flex items-center"
                  >
                    <Download className="mr-1 h-4 w-4" />
                    Download
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Resume Preview Dialog */}
      <Dialog open={resumeDialogOpen} onOpenChange={setResumeDialogOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Your Resume</DialogTitle>
            <DialogDescription>
              This is a preview of your latest resume
            </DialogDescription>
          </DialogHeader>
          <div className="bg-white rounded-md border p-6 max-h-[70vh] overflow-y-auto">
            {latestResume?.content && Array.isArray(latestResume.content) && (
              <div className="space-y-6">
                {latestResume.content.map((section: ResumeSection, index: number) => (
                  <div key={index} className="space-y-2">
                    {section.type === 'summary' && (
                      <>
                        <h2 className="text-lg font-bold border-b pb-1">Professional Summary</h2>
                        <p>{section.content as string}</p>
                      </>
                    )}
                    
                    {section.type === 'skills' && (
                      <>
                        <h2 className="text-lg font-bold border-b pb-1">Skills</h2>
                        <div className="flex flex-wrap gap-2">
                          {Array.isArray(section.content) ? (
                            section.content.map((skill: string, i: number) => (
                              <span key={i} className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
                                {skill}
                              </span>
                            ))
                          ) : (
                            <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
                              {section.content}
                            </span>
                          )}
                        </div>
                      </>
                    )}
                    
                    {section.type === 'experience' && section.items && (
                      <>
                        <h2 className="text-lg font-bold border-b pb-1">Work Experience</h2>
                        <div className="space-y-4">
                          {section.items.map((item: {
                            title: string;
                            company?: string;
                            dates: string;
                            description: string;
                          }, i: number) => (
                            <div key={i}>
                              <div className="flex justify-between items-start">
                                <h3 className="font-medium">{item.title}</h3>
                                <span className="text-sm text-gray-600">{item.dates}</span>
                              </div>
                              <p className="text-sm font-medium text-gray-700">{item.company}</p>
                              <p className="text-sm mt-1">{item.description}</p>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                    
                    {section.type === 'education' && section.items && (
                      <>
                        <h2 className="text-lg font-bold border-b pb-1">Education</h2>
                        <div className="space-y-4">
                          {section.items.map((item: {
                            title: string;
                            institution?: string;
                            dates: string;
                            description: string;
                          }, i: number) => (
                            <div key={i}>
                              <div className="flex justify-between items-start">
                                <h3 className="font-medium">{item.title}</h3>
                                <span className="text-sm text-gray-600">{item.dates}</span>
                              </div>
                              <p className="text-sm font-medium text-gray-700">{item.institution}</p>
                              <p className="text-sm mt-1">{item.description}</p>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
            
            {latestResume?.suggestions && Array.isArray(latestResume.suggestions) && (
              <div className="mt-8 bg-blue-50 p-4 rounded-md">
                <h3 className="font-semibold text-blue-800 mb-2">Improvement Suggestions</h3>
                <ul className="list-disc pl-5 space-y-1">
                  {latestResume.suggestions.map((suggestion: string, i: number) => (
                    <li key={i} className="text-sm text-blue-900">{suggestion}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Recent Interviews Section */}
      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-[#4A4A4A]">
              Recent Interviews
            </h2>
            <div className="flex gap-4">
              <Link href="/tools/interview-history" className="text-[#4A90E2] hover:underline text-sm">
                View All
              </Link>
              <Link href="/tools/mock-interview" className="text-[#4A90E2] hover:underline text-sm">
                Practice More
              </Link>
            </div>
          </div>
          
          {interviewsLoading ? (
            <div className="space-y-4">
              {Array(2).fill(0).map((_, i) => (
                <div key={i} className="border rounded-lg p-4 animate-pulse">
                  <div className="flex justify-between items-start">
                    <div className="h-4 bg-gray-200 w-1/3 rounded mb-2"></div>
                    <div className="h-4 bg-gray-200 w-1/6 rounded"></div>
                  </div>
                  <div className="h-3 bg-gray-200 w-1/2 rounded mb-4"></div>
                  <div className="flex justify-between items-center">
                    <div className="h-3 bg-gray-200 w-1/4 rounded"></div>
                    <div className="h-6 bg-gray-200 w-1/5 rounded"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : Array.isArray(interviews) && interviews.length > 0 ? (
            <div className="space-y-4">
              {[...interviews]
                .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
                .slice(0, 3)
                .map((interview) => (
                <div key={interview.id} className="border rounded-lg p-4">
                  <div className="flex justify-between items-start">
                    <h3 className="font-semibold text-[#4A4A4A]">{interview.jobTitle}</h3>
                    <div className="flex items-center bg-blue-50 px-2 py-1 rounded-full">
                      <span className="text-sm font-medium text-blue-700 mr-1">Score:</span>
                      <span className="text-sm font-bold text-blue-700">{formatInterviewScore(interview)}</span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 mb-2">{interview.industry || 'General'} · {interview.interviewType || 'Behavioral'} Interview</p>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-500">Recently completed</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                        Completed
                      </Badge>
                      <Link href={`/tools/interview-result?id=${interview.id}`}>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="h-7 px-2 text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-50"
                        >
                          <BarChart className="h-3 w-3 mr-1" />
                          View Details
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 border rounded-lg">
              <div className="mx-auto w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                <Mic className="h-6 w-6 text-gray-400" />
              </div>
              <h3 className="text-[#4A4A4A] font-medium">No interviews yet</h3>
              <p className="text-gray-500 text-sm mt-1 mb-4">Practice with our mock interview tool</p>
              <Link href="/tools/mock-interview">
                <Button size="sm" className="bg-[#4A90E2] hover:bg-opacity-90">
                  Start Interview
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Achievements Section */}
      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-[#4A4A4A]">
              Your Achievements
            </h2>
            <Link href="/achievements" className="text-[#4A90E2] hover:underline text-sm">
              View All
            </Link>
          </div>
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center space-x-3">
              <div className="h-12 w-12 bg-yellow-100 rounded-full flex items-center justify-center text-yellow-600">
                <Star className="h-6 w-6" />
              </div>
              <div>
                <p className="font-medium text-[#4A4A4A]">Assessment Completer</p>
                <p className="text-xs text-gray-500">Completed your career assessment</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className="h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
                <CalendarCheck className="h-6 w-6" />
              </div>
              <div>
                <p className="font-medium text-[#4A4A4A]">First Coaching Session</p>
                <p className="text-xs text-gray-500">Completed your first coaching session</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className={`h-12 w-12 rounded-full flex items-center justify-center ${latestResume ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>
                {latestResume ? <FileText className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
              </div>
              <div>
                <p className={`font-medium ${latestResume ? 'text-[#4A4A4A]' : 'text-gray-400'}`}>Resume Master</p>
                <p className="text-xs text-gray-500">{latestResume ? 'Created professional resume' : 'Complete resume optimization'}</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              <div className={`h-12 w-12 rounded-full flex items-center justify-center ${Array.isArray(interviews) && interviews.length > 0 ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                {Array.isArray(interviews) && interviews.length > 0 ? <Mic className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
              </div>
              <div>
                <p className={`font-medium ${Array.isArray(interviews) && interviews.length > 0 ? 'text-[#4A4A4A]' : 'text-gray-400'}`}>Interview Master</p>
                <p className="text-xs text-gray-500">{Array.isArray(interviews) && interviews.length > 0 ? 'Completed interview practice' : 'Complete a mock interview'}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
