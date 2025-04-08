import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Briefcase, Building, MapPin, ArrowRight, Star, ExternalLink, Calendar } from "lucide-react";

interface JobRecommendation {
  title: string;
  company: string;
  location: string;
  description: string;
  matchScore: number;
  url?: string;
  salary?: string;
  datePosted?: string;
  jobType?: string;
  source?: string; // The job board source (JobStreet, LinkedIn, Indeed, etc.)
}

interface JobResponse {
  jobs: JobRecommendation[];
  source?: 'ai-generated' | 'scraped' | 'mixed';
  message?: string;
}

export default function JobRecommender() {
  const { toast } = useToast();
  const [step, setStep] = useState("form");
  const [skills, setSkills] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [experience, setExperience] = useState("mid");
  const [industry, setIndustry] = useState("technology");
  const [location, setLocation] = useState("");
  const [remote, setRemote] = useState(false);
  const [salary, setSalary] = useState([75000]);
  const [workStyle, setWorkStyle] = useState("hybrid");
  const [jobSize, setJobSize] = useState("any");
  const [recommendations, setRecommendations] = useState<JobRecommendation[]>([]);
  const [jobSource, setJobSource] = useState<'ai-generated' | 'scraped' | 'mixed' | undefined>(undefined);

  // Generate job recommendations mutation
  const generateRecommendations = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest({
        method: "POST",
        url: "/api/tools/job-recommendations",
        body: data
      });
    },
    onSuccess: (data: JobResponse) => {
      const jobs = data.jobs || [];
      setRecommendations(jobs);
      
      // Check if all jobs have source "AI-Generated"
      const hasOnlyAiGeneratedJobs = jobs.length > 0 && jobs.every(job => job.source === "AI-Generated");
      const hasSomeAiGeneratedJobs = jobs.some(job => job.source === "AI-Generated");
      
      if (hasOnlyAiGeneratedJobs) {
        setJobSource('ai-generated');
        toast({
          title: "AI Job Suggestions Only",
          description: "We couldn't find real job listings that match your criteria, so we've generated some example jobs to help guide your search.",
          variant: "default",
        });
      } else if (hasSomeAiGeneratedJobs) {
        setJobSource('mixed');
        toast({
          title: "Mixed Job Recommendations",
          description: "We found some real job listings and added AI-generated suggestions. Check the source badge on each listing.",
          variant: "default",
        });
      } else {
        setJobSource('scraped');
        toast({
          title: "Job Recommendations Ready",
          description: "We've found real job listings that match your profile.",
          variant: "default",
        });
      }
      
      setStep("results");
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to generate job recommendations. Please try again.",
        variant: "destructive",
      });
    }
  });

  const handleGenerateRecommendations = () => {
    if (!skills) {
      toast({
        title: "Missing Information",
        description: "Please enter your skills.",
        variant: "destructive",
      });
      return;
    }

    generateRecommendations.mutate({
      skills,
      jobTitle,
      experience,
      industry,
      location,
      remote,
      salary: salary[0],
      workStyle,
      jobSize
    });
  };

  const handleReset = () => {
    setStep("form");
    setRecommendations([]);
  };

  const getMatchScoreColor = (score: number) => {
    if (score >= 90) return "text-green-600";
    if (score >= 75) return "text-blue-600";
    if (score >= 60) return "text-amber-600";
    return "text-gray-600";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">AI Job Recommender</h1>
      </div>

      <Card>
        <CardContent className="p-6">
          {step === "form" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg sm:text-xl font-semibold text-[#4A4A4A] mb-3 sm:mb-4">Find Your Perfect Job Match</h2>
                <p className="text-sm sm:text-base text-gray-600 mb-4 sm:mb-6">
                  Our AI tool will analyze your skills and preferences to create example job matches that might be available. <strong>These are AI-generated examples</strong> to help guide your job search on real job sites like LinkedIn, Indeed, or JobStreet. Use these examples to understand what positions might match your profile, then visit actual job boards to find current openings.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                <div className="space-y-3 sm:space-y-4">
                  <div>
                    <Label htmlFor="skills" className="text-xs sm:text-sm">Skills & Expertise</Label>
                    <Textarea
                      id="skills"
                      placeholder="Enter your key skills, separated by commas (e.g., JavaScript, Project Management, Marketing)"
                      value={skills}
                      onChange={(e) => setSkills(e.target.value)}
                      className="min-h-[80px] sm:min-h-[100px] text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <Label htmlFor="job-title" className="text-xs sm:text-sm">Current or Desired Job Title</Label>
                    <Input
                      id="job-title"
                      placeholder="e.g., Software Engineer, Product Manager"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      className="h-8 sm:h-10 text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <Label htmlFor="experience" className="text-xs sm:text-sm">Experience Level</Label>
                    <Select value={experience} onValueChange={setExperience}>
                      <SelectTrigger id="experience" className="h-8 sm:h-10 text-xs sm:text-sm">
                        <SelectValue placeholder="Select experience level" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="entry">Entry Level (0-2 years)</SelectItem>
                        <SelectItem value="mid">Mid Level (3-5 years)</SelectItem>
                        <SelectItem value="senior">Senior Level (6+ years)</SelectItem>
                        <SelectItem value="executive">Executive (10+ years)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="industry" className="text-xs sm:text-sm">Preferred Industry</Label>
                    <Select value={industry} onValueChange={setIndustry}>
                      <SelectTrigger id="industry" className="h-8 sm:h-10 text-xs sm:text-sm">
                        <SelectValue placeholder="Select preferred industry" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="technology">Technology</SelectItem>
                        <SelectItem value="finance">Finance</SelectItem>
                        <SelectItem value="healthcare">Healthcare</SelectItem>
                        <SelectItem value="education">Education</SelectItem>
                        <SelectItem value="manufacturing">Manufacturing</SelectItem>
                        <SelectItem value="retail">Retail</SelectItem>
                        <SelectItem value="media">Media & Entertainment</SelectItem>
                        <SelectItem value="any">Any Industry</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-3 sm:space-y-4">
                  <div>
                    <Label htmlFor="location" className="text-xs sm:text-sm">Preferred Location</Label>
                    <Input
                      id="location"
                      placeholder="Area in Singapore (e.g., CBD, Jurong East, Tampines)"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="h-8 sm:h-10 text-xs sm:text-sm"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <Label htmlFor="remote" className="cursor-pointer text-xs sm:text-sm">Open to Remote Work</Label>
                    <Switch 
                      id="remote" 
                      checked={remote} 
                      onCheckedChange={setRemote}
                      className="scale-90 sm:scale-100" 
                    />
                  </div>

                  <div>
                    <div className="flex justify-between mb-1 sm:mb-2">
                      <Label className="text-xs sm:text-sm">Desired Salary Range</Label>
                      <span className="text-xs sm:text-sm text-gray-500">S${salary[0].toLocaleString()}</span>
                    </div>
                    <Slider
                      value={salary}
                      min={36000}
                      max={180000}
                      step={3000}
                      onValueChange={setSalary}
                      className="py-1"
                    />
                  </div>

                  <div>
                    <Label className="mb-1 sm:mb-2 block text-xs sm:text-sm">Preferred Work Style</Label>
                    <RadioGroup value={workStyle} onValueChange={setWorkStyle} className="flex flex-wrap sm:flex-nowrap gap-x-3 sm:space-x-4">
                      <div className="flex items-center space-x-1 sm:space-x-2">
                        <RadioGroupItem value="remote" id="remote-work" className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        <Label htmlFor="remote-work" className="text-xs sm:text-sm">Remote</Label>
                      </div>
                      <div className="flex items-center space-x-1 sm:space-x-2">
                        <RadioGroupItem value="hybrid" id="hybrid-work" className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        <Label htmlFor="hybrid-work" className="text-xs sm:text-sm">Hybrid</Label>
                      </div>
                      <div className="flex items-center space-x-1 sm:space-x-2">
                        <RadioGroupItem value="onsite" id="onsite-work" className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        <Label htmlFor="onsite-work" className="text-xs sm:text-sm">On-site</Label>
                      </div>
                    </RadioGroup>
                  </div>

                  <div>
                    <Label htmlFor="job-size" className="text-xs sm:text-sm">Company Size</Label>
                    <Select value={jobSize} onValueChange={setJobSize}>
                      <SelectTrigger id="job-size" className="h-8 sm:h-10 text-xs sm:text-sm">
                        <SelectValue placeholder="Select company size" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="startup">Startup (1-50 employees)</SelectItem>
                        <SelectItem value="small">Small (51-200 employees)</SelectItem>
                        <SelectItem value="mid">Mid-size (201-1000 employees)</SelectItem>
                        <SelectItem value="large">Large (1000+ employees)</SelectItem>
                        <SelectItem value="any">Any size</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button 
                  onClick={handleGenerateRecommendations}
                  className="bg-[#4A90E2] hover:bg-opacity-90 w-full sm:w-auto h-9 sm:h-10 text-xs sm:text-sm"
                  disabled={generateRecommendations.isPending}
                >
                  {generateRecommendations.isPending ? (
                    <>
                      <span className="animate-spin mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4 border-b-2 border-white rounded-full"></span>
                      Finding matches...
                    </>
                  ) : (
                    <>
                      Find Job Matches
                      <Search className="ml-1.5 sm:ml-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {step === "results" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg sm:text-xl font-semibold text-[#4A4A4A] mb-2">Your Job Matches</h2>
                <p className="text-xs sm:text-sm text-gray-600">
                  {jobSource === 'ai-generated' ? (
                    <strong>These are AI-generated example job listings based on your criteria. The "Search This Job" button will take you to a job search page on the relevant job board where you can find real current openings.</strong>
                  ) : jobSource === 'mixed' ? (
                    <strong>We found a mix of real job listings and AI-generated examples. Check the badge on each job card to see the source. Click "Apply Now" on real listings or "Search This Job" on AI examples to proceed.</strong>
                  ) : (
                    <strong>We found real job listings that match your criteria. Click "Apply Now" to visit the job posting and submit your application.</strong>
                  )}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 mb-4">
                <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200 text-xs justify-center sm:justify-start">
                  {experience === "entry" ? "Entry Level" : experience === "mid" ? "Mid Level" : experience === "senior" ? "Senior Level" : "Executive"}
                </Badge>
                <Badge className="bg-green-100 text-green-800 hover:bg-green-200 text-xs justify-center sm:justify-start">
                  {industry.charAt(0).toUpperCase() + industry.slice(1)}
                </Badge>
                {location && (
                  <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-200 text-xs justify-center sm:justify-start">
                    {location}
                  </Badge>
                )}
                {remote && (
                  <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-200 text-xs justify-center sm:justify-start">
                    Remote
                  </Badge>
                )}
                <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-200 text-xs justify-center sm:justify-start">
                  S${salary[0].toLocaleString()}
                </Badge>
              </div>

              <div className="space-y-4">
                {recommendations.map((job, index) => (
                  <Card key={index} className="overflow-hidden hover:shadow-md transition-shadow">
                    <div className={`h-1 ${job.matchScore >= 90 ? 'bg-green-500' : job.matchScore >= 75 ? 'bg-blue-500' : 'bg-amber-500'}`}></div>
                    <div className="absolute top-2 right-2 flex flex-col gap-1 items-end max-w-[90px] xs:max-w-[100px] sm:max-w-[120px] z-10">
                      {job.source && job.source.includes("AI-Generated") ? (
                        <>
                          <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200 text-[10px] xs:text-[11px] sm:text-xs w-full justify-center py-1 h-auto relative">
                            AI-Generated
                          </Badge>
                          {job.source && (
                            <Badge variant="outline" className="text-[10px] xs:text-[11px] sm:text-xs bg-white mt-0.5 sm:mt-1 w-full justify-center py-0.5 h-auto relative">
                              {job.source.replace(" (AI-Generated)", "")}
                            </Badge>
                          )}
                        </>
                      ) : (
                        <>
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-200 text-[10px] xs:text-[11px] sm:text-xs w-full justify-center py-1 h-auto relative">
                            Real Listing
                          </Badge>
                          {job.source && (
                            <Badge variant="outline" className="text-[10px] xs:text-[11px] sm:text-xs bg-white mt-0.5 sm:mt-1 w-full justify-center py-0.5 h-auto relative">
                              {job.source}
                            </Badge>
                          )}
                        </>
                      )}
                    </div>
                    <CardContent className="p-3 sm:p-4">
                      <div className="flex flex-col sm:flex-row justify-between items-start mb-2 gap-2">
                        <div className="pr-20 xs:pr-16 sm:pr-0 w-full">
                          <h3 className="font-semibold text-[#4A4A4A] text-sm xs:text-md sm:text-lg pr-8 xs:pr-0">{job.title}</h3>
                          <div className="flex flex-col sm:flex-row sm:items-center text-gray-500 text-xs sm:text-sm mt-1 gap-1 sm:gap-0">
                            <div className="flex items-center">
                              <Building className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                              <span>{job.company}</span>
                            </div>
                            <span className="hidden sm:inline mx-2">•</span>
                            <div className="flex items-center">
                              <MapPin className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                              <span>{job.location}</span>
                            </div>
                            {job.datePosted && (
                              <>
                                <span className="hidden sm:inline mx-2">•</span>
                                <div className="flex items-center">
                                  <Calendar className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                                  <span>Posted {job.datePosted}</span>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center absolute top-3 right-3 sm:static">
                          <span className={`font-bold text-sm xs:text-md sm:text-lg ${getMatchScoreColor(job.matchScore)}`}>
                            {job.matchScore}%
                          </span>
                          <span className="text-[10px] xs:text-xs sm:text-sm text-gray-500 ml-0.5 xs:ml-1">match</span>
                        </div>
                      </div>
                      
                      <p className="text-xs sm:text-sm text-gray-600 my-3 sm:my-4">{job.description}</p>
                      
                      <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-3 sm:mb-4">
                        {skills.split(",").slice(0, 3).map((skill, i) => (
                          <Badge key={i} variant="outline" className="bg-gray-50 text-xs">
                            {skill.trim()}
                          </Badge>
                        ))}
                      </div>
                      
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 mt-2">
                        <div className="flex items-center">
                          <Star className="h-3 w-3 sm:h-4 sm:w-4 text-amber-500 mr-1" />
                          <span className="text-xs sm:text-sm text-gray-500">Top skills match</span>
                        </div>
                        <Button 
                          size="sm" 
                          className={`${job.source && job.source.includes("AI-Generated") ? 'bg-blue-500' : 'bg-green-600'} hover:bg-opacity-90 w-full sm:w-auto text-xs sm:text-sm`}
                          onClick={() => {
                            if (job.url) {
                              try {
                                // Create a temporary link element to validate URL
                                const link = document.createElement('a');
                                link.href = job.url;
                                
                                // Check if URL has a valid protocol
                                if (!link.protocol || !['http:', 'https:'].includes(link.protocol)) {
                                  // Fix URL if it doesn't have a protocol
                                  link.href = 'https://' + job.url.replace(/^(https?:\/\/)?/, '');
                                }
                                
                                // Open in new tab with security attributes
                                window.open(link.href, '_blank', 'noopener,noreferrer');
                                
                                // Track click for analytics
                                console.log('Job link clicked:', job.title, 'at company:', job.company);
                                
                                // Show different toasts based on job source
                                if (job.source && job.source.includes("AI-Generated")) {
                                  toast({
                                    title: "Searching for Similar Jobs",
                                    description: "Taking you to the job board where you can search for similar positions.",
                                    variant: "default",
                                  });
                                } else {
                                  toast({
                                    title: "Applying to Real Job",
                                    description: "Taking you to the actual job listing where you can submit your application.",
                                    variant: "default",
                                  });
                                }
                              } catch (error) {
                                toast({
                                  title: "Redirecting to Job Board",
                                  description: "Taking you to the job board where you can search for similar positions at this company.",
                                  variant: "default",
                                });
                              }
                            } else {
                              // For job listings without URLs
                              toast({
                                title: "Search on Job Boards",
                                description: "You'll need to search for similar roles on job boards like LinkedIn, Indeed, or JobStreet.",
                                variant: "default",
                              });
                            }
                          }}
                        >
                          {job.source && job.source.includes("AI-Generated") ? (
                            <>
                              Search This Job
                              <ExternalLink className="ml-1 h-3 w-3" />
                            </>
                          ) : (
                            <>
                              Apply Now
                              <ExternalLink className="ml-1 h-3 w-3" />
                            </>
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-between gap-3 sm:gap-0 mt-6 sm:mt-8">
                <Button 
                  variant="outline" 
                  onClick={handleReset}
                  className="text-xs sm:text-sm h-9 sm:h-10 order-2 sm:order-1"
                >
                  Refine Search
                </Button>
                <Button 
                  className="bg-[#4A90E2] hover:bg-opacity-90 text-xs sm:text-sm h-9 sm:h-10 order-1 sm:order-2"
                >
                  Save Results
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
