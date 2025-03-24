import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, FileText, CheckCircle, Download, Edit, Loader2, Mail, Phone, MapPin } from "lucide-react";

interface ResumeSection {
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

export default function ResumeBuilder() {
  const { toast } = useToast();
  const [step, setStep] = useState("form");
  const [activeTab, setActiveTab] = useState("professional");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [summary, setSummary] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState("");
  const [workExperience, setWorkExperience] = useState<{
    title: string;
    company: string;
    dates: string;
    description: string;
  }[]>([{ title: "", company: "", dates: "", description: "" }]);
  const [education, setEducation] = useState<{
    title: string;
    institution: string;
    dates: string;
    description: string;
  }[]>([{ title: "", institution: "", dates: "", description: "" }]);
  const [resumeSections, setResumeSections] = useState<ResumeSection[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isEditingExistingResume, setIsEditingExistingResume] = useState(false);
  
  // Get the user ID from local storage
  const getUserId = () => {
    const user = JSON.parse(localStorage.getItem("career_grit_user") || "{}");
    return user?.id;
  };
  
  // Fetch the latest resume
  const { data: latestResume, isLoading: resumeLoading } = useQuery({
    queryKey: [`/api/users/${getUserId()}/latest-resume`],
    queryFn: async () => {
      const userId = getUserId();
      if (!userId) return null;
      
      return await apiRequest({
        method: "GET",
        url: `/api/users/${userId}/latest-resume`
      });
    },
    enabled: !!getUserId(), // Only run if user ID exists
  });
  
  // Extract resume data from sections when latestResume is loaded
  useEffect(() => {
    if (latestResume && latestResume.content && Array.isArray(latestResume.content)) {
      // If we're already in the preview step, don't re-populate the form
      if (step === "preview" && !isEditingExistingResume) return;
      
      const extractedData = extractResumeData(latestResume.content);
      
      if (extractedData.personalInfo) {
        setName(extractedData.personalInfo.name || "");
        setEmail(extractedData.personalInfo.email || "");
        setPhone(extractedData.personalInfo.phone || "");
        setLocation(extractedData.personalInfo.location || "");
      }
      
      if (extractedData.summary) {
        setSummary(extractedData.summary);
      }
      
      if (extractedData.skills && extractedData.skills.length > 0) {
        setSkills(extractedData.skills);
      }
      
      if (extractedData.workExperience && extractedData.workExperience.length > 0) {
        setWorkExperience(extractedData.workExperience);
      }
      
      if (extractedData.education && extractedData.education.length > 0) {
        setEducation(extractedData.education);
      }
      
      // If we're editing an existing resume, set the step to form
      if (isEditingExistingResume) {
        setStep("form");
        setIsEditingExistingResume(false); // Reset the flag
      }
    }
  }, [latestResume, isEditingExistingResume]);
  
  // Extract data from resume sections
  const extractResumeData = (sections: ResumeSection[]) => {
    const result: any = {
      personalInfo: {
        name: "",
        email: "",
        phone: "",
        location: ""
      },
      summary: "",
      skills: [],
      workExperience: [],
      education: []
    };
    
    // First, try to get the current user's info from local storage to fill in defaults
    try {
      const user = JSON.parse(localStorage.getItem("career_grit_user") || "{}");
      if (user && user.email) {
        result.personalInfo.email = user.email;
        if (user.firstName && user.lastName) {
          result.personalInfo.name = `${user.firstName} ${user.lastName}`;
        }
      }
    } catch (error) {
      console.error("Failed to parse user data from local storage", error);
    }

    // Log the sections for debugging
    console.log("Resume sections to extract data from:", sections);
    
    sections.forEach(section => {
      if (section.type === "header") {
        // Parse personal info from header content
        if (typeof section.content === "string") {
          // Name is typically in the header
          result.personalInfo.name = section.content;
        }
      } else if (section.type === "contact") {
        // Contact info section
        if (Array.isArray(section.content)) {
          section.content.forEach(item => {
            const itemStr = String(item).trim();
            if (itemStr.includes("@")) {
              result.personalInfo.email = itemStr;
            } else if (itemStr.includes("+") || /\d{8,}/.test(itemStr)) {
              result.personalInfo.phone = itemStr;
            } else {
              result.personalInfo.location = itemStr;
            }
          });
        } else if (typeof section.content === "string") {
          const contactLines = section.content.split("\n");
          contactLines.forEach(line => {
            const itemStr = line.trim();
            if (itemStr.includes("@")) {
              result.personalInfo.email = itemStr;
            } else if (itemStr.includes("+") || /\d{8,}/.test(itemStr)) {
              result.personalInfo.phone = itemStr;
            } else if (itemStr.length > 0) {
              result.personalInfo.location = itemStr;
            }
          });
        } else if (typeof section.content === "object" && section.content !== null) {
          // Handle object format with direct properties
          try {
            console.log("Processing contact as object:", section.content);
            const contactObj = section.content as Record<string, any>;
            
            // Extract email
            if (contactObj.email) {
              result.personalInfo.email = String(contactObj.email).trim();
            }
            
            // Extract phone
            if (contactObj.phone) {
              result.personalInfo.phone = String(contactObj.phone).trim();
            }
            
            // Extract location
            if (contactObj.location) {
              result.personalInfo.location = String(contactObj.location).trim();
            }
          } catch (error) {
            console.error("Error processing contact object:", error);
          }
        }
      } else if (section.type === "summary") {
        // Summary section
        if (typeof section.content === "string") {
          result.summary = section.content;
        } else if (Array.isArray(section.content)) {
          result.summary = section.content.join("\n");
        }
      } else if (section.type === "skills") {
        // Skills section
        if (Array.isArray(section.content)) {
          result.skills = section.content;
        } else if (typeof section.content === "string") {
          result.skills = section.content.split(/,|\n/).map(skill => skill.trim()).filter(Boolean);
        }
      } else if (section.type === "experience" && section.items) {
        // Work experience
        result.workExperience = section.items.map(item => ({
          title: item.title || "",
          company: item.company || "",
          dates: item.dates || "",
          description: item.description || ""
        }));
      } else if (section.type === "education" && section.items) {
        // Education
        result.education = section.items.map(item => {
          // Use type assertion to access 'degree' property
          const educationItem = item as Record<string, any>;
          return {
            // Handle both 'title' and 'degree' field naming
            title: educationItem.title || educationItem.degree || "",
            institution: educationItem.institution || "",
            dates: educationItem.dates || "",
            description: educationItem.description || ""
          };
        });
      }
    });

    // Fill in at least one empty education record if none found
    if (result.education.length === 0) {
      result.education = [{ title: "", institution: "", dates: "", description: "" }];
    }
    
    // Fill in at least one empty work experience record if none found
    if (result.workExperience.length === 0) {
      result.workExperience = [{ title: "", company: "", dates: "", description: "" }];
    }
    
    // Log the extracted data for debugging
    console.log("Extracted resume data:", result);
    
    return result;
  };

  // Mutation to update user progress
  const updateUserProgress = useMutation({
    mutationFn: async (userId: number) => {
      return await apiRequest({
        method: "PUT",
        url: `/api/users/${userId}`,
        body: {
          careerReadinessScore: 25 // Give 25 points for resume completion
        }
      });
    },
    onSuccess: () => {
      // Invalidate user data
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
    },
    onError: () => {
      console.error("Failed to update user progress");
    }
  });

  // Generate resume mutation
  const generateResume = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest({
        method: "POST",
        url: "/api/tools/resume-builder",
        body: data
      });
    },
    onSuccess: (data) => {
      setResumeSections(data.sections || []);
      setSuggestions(data.suggestions || []);
      setStep("preview");
      
      // Get user ID from auth context
      const user = JSON.parse(localStorage.getItem("career_grit_user") || "{}");
      if (user && user.id) {
        // Update user progress
        updateUserProgress.mutate(user.id);
      }
      
      toast({
        title: "Resume Generated",
        description: "Your resume has been generated successfully.",
        variant: "default",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to generate resume. Please try again.",
        variant: "destructive",
      });
    }
  });

  const handleGenerateResume = () => {
    if (!name || !email) {
      toast({
        title: "Missing Information",
        description: "Please enter your name and email at minimum.",
        variant: "destructive",
      });
      return;
    }

    // Show loading toast
    toast({
      title: "Generating Resume",
      description: "Please wait while our AI creates your professional resume...",
      variant: "default",
    });

    generateResume.mutate({
      personalInfo: {
        name,
        email,
        phone,
        location
      },
      summary,
      skills,
      workExperience: workExperience.filter(item => item.title && item.company),
      education: education.filter(item => item.title && item.institution),
      resumeType: activeTab
    }, {
      onSuccess: () => {
        // Create "Resume Master" achievement
        try {
          // This would typically call an API to create a user achievement
          // For now, we'll just update the UI state
          queryClient.invalidateQueries({ queryKey: ["/api/users"] });
          // Force a refetch of user data to update career readiness score
          setTimeout(() => {
            queryClient.invalidateQueries({ queryKey: ["/api/users"] });
          }, 1000);
        } catch (error) {
          console.error("Failed to create achievement:", error);
        }
      }
    });
  };

  const handleAddSkill = () => {
    if (newSkill && !skills.includes(newSkill)) {
      setSkills([...skills, newSkill]);
      setNewSkill("");
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter(skill => skill !== skillToRemove));
  };

  const handleAddWorkExperience = () => {
    setWorkExperience([...workExperience, { title: "", company: "", dates: "", description: "" }]);
  };

  const handleRemoveWorkExperience = (index: number) => {
    const updatedExperience = [...workExperience];
    updatedExperience.splice(index, 1);
    setWorkExperience(updatedExperience);
  };

  const handleWorkExperienceChange = (index: number, field: string, value: string) => {
    const updatedExperience = [...workExperience];
    updatedExperience[index] = { ...updatedExperience[index], [field]: value };
    setWorkExperience(updatedExperience);
  };

  const handleAddEducation = () => {
    setEducation([...education, { title: "", institution: "", dates: "", description: "" }]);
  };

  const handleRemoveEducation = (index: number) => {
    const updatedEducation = [...education];
    updatedEducation.splice(index, 1);
    setEducation(updatedEducation);
  };

  const handleEducationChange = (index: number, field: string, value: string) => {
    const updatedEducation = [...education];
    updatedEducation[index] = { ...updatedEducation[index], [field]: value };
    setEducation(updatedEducation);
  };

  const handleReset = () => {
    setStep("form");
    setResumeSections([]);
    setSuggestions([]);
  };
  
  // Handle edit existing resume
  const handleEditResume = () => {
    // Set flag to indicate we're editing an existing resume
    setIsEditingExistingResume(true);
    // This will trigger the useEffect to populate the form with the existing resume data
    setStep("form");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">AI Resume Builder</h1>
      </div>

      {/* Display loading indicator while fetching existing resume data */}
      {resumeLoading && (
        <div className="flex justify-center items-center p-8">
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
          <span className="ml-2">Loading your previous resume data...</span>
        </div>
      )}

      <Card>
        <CardContent className="p-6">
          {step === "form" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">Create Your Professional Resume</h2>
                <p className="text-gray-600 mb-6">
                  Our AI-powered resume builder will help you create a professional resume tailored to your career goals.
                </p>
              </div>

              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="mb-6">
                  <TabsTrigger value="professional">Professional</TabsTrigger>
                  <TabsTrigger value="creative">Creative</TabsTrigger>
                  <TabsTrigger value="academic">Academic</TabsTrigger>
                </TabsList>

                <TabsContent value="professional" className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="name">Full Name</Label>
                        <Input
                          id="name"
                          placeholder="John Smith"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          placeholder="john.smith@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="phone">Phone Number</Label>
                        <Input
                          id="phone"
                          placeholder="+65 9123 4567"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="location">Location</Label>
                        <Input
                          id="location"
                          placeholder="Tampines, Singapore"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="summary">Professional Summary</Label>
                    <Textarea
                      id="summary"
                      placeholder="Experienced software developer with a focus on creating user-friendly applications..."
                      className="min-h-[100px]"
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                    />
                  </div>

                  <div>
                    <Label className="mb-2 block">Skills</Label>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {skills.map((skill, index) => (
                        <div key={index} className="bg-[#F4F4F4] px-3 py-1 rounded-full flex items-center">
                          <span className="text-sm">{skill}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSkill(skill)}
                            className="ml-2 text-gray-500 hover:text-red-500"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="flex">
                      <Input
                        placeholder="Add a skill (e.g., JavaScript, Project Management)"
                        value={newSkill}
                        onChange={(e) => setNewSkill(e.target.value)}
                        className="mr-2"
                      />
                      <Button
                        type="button"
                        onClick={handleAddSkill}
                        variant="outline"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <Label>Work Experience</Label>
                      <Button
                        type="button"
                        onClick={handleAddWorkExperience}
                        variant="outline"
                        size="sm"
                      >
                        <Plus className="h-4 w-4 mr-1" /> Add Experience
                      </Button>
                    </div>
                    <div className="space-y-4">
                      {workExperience.map((job, index) => (
                        <Card key={index}>
                          <CardContent className="p-4">
                            <div className="flex justify-between items-start mb-4">
                              <h3 className="text-sm font-medium">Job #{index + 1}</h3>
                              {workExperience.length > 1 && (
                                <Button
                                  type="button"
                                  onClick={() => handleRemoveWorkExperience(index)}
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-500 hover:text-red-700 hover:bg-red-50 -mt-1 -mr-2"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                              <div>
                                <Label htmlFor={`job-title-${index}`}>Job Title</Label>
                                <Input
                                  id={`job-title-${index}`}
                                  placeholder="Senior Developer"
                                  value={job.title}
                                  onChange={(e) => handleWorkExperienceChange(index, 'title', e.target.value)}
                                />
                              </div>
                              <div>
                                <Label htmlFor={`company-${index}`}>Company</Label>
                                <Input
                                  id={`company-${index}`}
                                  placeholder="Singapore Tech Pte Ltd"
                                  value={job.company}
                                  onChange={(e) => handleWorkExperienceChange(index, 'company', e.target.value)}
                                />
                              </div>
                            </div>
                            <div className="mb-4">
                              <Label htmlFor={`dates-${index}`}>Dates</Label>
                              <Input
                                id={`dates-${index}`}
                                placeholder="Jan 2020 - Present"
                                value={job.dates}
                                onChange={(e) => handleWorkExperienceChange(index, 'dates', e.target.value)}
                              />
                            </div>
                            <div>
                              <Label htmlFor={`description-${index}`}>Description</Label>
                              <Textarea
                                id={`description-${index}`}
                                placeholder="Led development team in creating innovative web applications..."
                                value={job.description}
                                onChange={(e) => handleWorkExperienceChange(index, 'description', e.target.value)}
                              />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <Label>Education</Label>
                      <Button
                        type="button"
                        onClick={handleAddEducation}
                        variant="outline"
                        size="sm"
                      >
                        <Plus className="h-4 w-4 mr-1" /> Add Education
                      </Button>
                    </div>
                    <div className="space-y-4">
                      {education.map((edu, index) => (
                        <Card key={index}>
                          <CardContent className="p-4">
                            <div className="flex justify-between items-start mb-4">
                              <h3 className="text-sm font-medium">Education #{index + 1}</h3>
                              {education.length > 1 && (
                                <Button
                                  type="button"
                                  onClick={() => handleRemoveEducation(index)}
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-500 hover:text-red-700 hover:bg-red-50 -mt-1 -mr-2"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                              <div>
                                <Label htmlFor={`degree-${index}`}>Degree/Certificate</Label>
                                <Input
                                  id={`degree-${index}`}
                                  placeholder="B.S. Computer Science"
                                  value={edu.title}
                                  onChange={(e) => handleEducationChange(index, 'title', e.target.value)}
                                />
                              </div>
                              <div>
                                <Label htmlFor={`institution-${index}`}>Institution</Label>
                                <Input
                                  id={`institution-${index}`}
                                  placeholder="National University of Singapore"
                                  value={edu.institution}
                                  onChange={(e) => handleEducationChange(index, 'institution', e.target.value)}
                                />
                              </div>
                            </div>
                            <div className="mb-4">
                              <Label htmlFor={`edu-dates-${index}`}>Dates</Label>
                              <Input
                                id={`edu-dates-${index}`}
                                placeholder="2014 - 2018"
                                value={edu.dates}
                                onChange={(e) => handleEducationChange(index, 'dates', e.target.value)}
                              />
                            </div>
                            <div>
                              <Label htmlFor={`edu-description-${index}`}>Description</Label>
                              <Textarea
                                id={`edu-description-${index}`}
                                placeholder="Graduated with honors, relevant coursework in..."
                                value={edu.description}
                                onChange={(e) => handleEducationChange(index, 'description', e.target.value)}
                              />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="creative" className="space-y-6">
                  {/* Same fields as professional but with a note about creative styling */}
                  <div className="bg-amber-50 p-4 rounded-md border border-amber-100 mb-6">
                    <p className="text-amber-800">Creative resumes focus on design elements and highlight your unique skills and personality. Perfect for creative industries like design, marketing, or media.</p>
                  </div>
                  
                  {/* Duplicate the form fields from Professional tab here */}
                  {/* For brevity, I'm not duplicating the whole form but it would be the same fields */}
                  <p className="text-center text-gray-500">Fill out the same information as in the Professional tab, but your resume will be styled with a more creative layout.</p>
                </TabsContent>

                <TabsContent value="academic" className="space-y-6">
                  {/* Same fields as professional but with a note about academic styling */}
                  <div className="bg-blue-50 p-4 rounded-md border border-blue-100 mb-6">
                    <p className="text-blue-800">Academic resumes emphasize education, research, publications, and teaching experience. Ideal for academic positions, research roles, or higher education.</p>
                  </div>
                  
                  {/* Duplicate the form fields from Professional tab here */}
                  {/* For brevity, I'm not duplicating the whole form but it would be the same fields */}
                  <p className="text-center text-gray-500">Fill out the same information as in the Professional tab, but your resume will be styled for academic contexts.</p>
                </TabsContent>
              </Tabs>

              <div className="flex justify-end">
                <Button 
                  onClick={handleGenerateResume}
                  className="bg-[#4A90E2] hover:bg-opacity-90"
                  disabled={generateResume.isPending}
                >
                  {generateResume.isPending ? (
                    <>
                      <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                      Generating Resume...
                    </>
                  ) : (
                    <>
                      Generate Resume
                      <FileText className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {step === "preview" && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold text-[#4A4A4A]">Your Resume</h2>
                <div className="flex space-x-2">
                  <Button variant="outline" onClick={handleEditResume}>
                    <Edit className="mr-2 h-4 w-4" />
                    Edit Resume
                  </Button>
                  <Button className="bg-[#4A90E2] hover:bg-opacity-90">
                    <Download className="mr-2 h-4 w-4" />
                    Download PDF
                  </Button>
                </div>
              </div>

              <div className="border rounded-lg p-8 bg-white">
                {/* Resume Preview */}
                <div className="max-w-4xl mx-auto">
                  {/* Header with Name */}
                  <div className="text-center mb-6">
                    <h1 className="text-2xl font-bold text-[#4A4A4A]">{name}</h1>
                    <div className="flex justify-center items-center flex-wrap gap-x-4 text-sm text-gray-600 mt-2">
                      {/* We'll render contact info from the sections below */}
                    </div>
                  </div>

                  {/* Resume Sections */}
                  <div className="space-y-6">
                    {resumeSections.map((section, index) => (
                      <div key={index} className="border-b pb-4 last:border-b-0">
                        <h2 className="text-lg font-semibold text-[#4A90E2] mb-3 uppercase">
                          {section.type.charAt(0).toUpperCase() + section.type.slice(1)}
                        </h2>
                        
                        {section.type === "contact" && (
                          <div className="flex justify-center items-center flex-wrap gap-x-4 text-sm text-gray-600 mt-2 mb-4">
                            {typeof section.content === 'object' && section.content !== null && !Array.isArray(section.content) && (
                              <>
                                {(section.content as Record<string, any>).email && (
                                  <span className="flex items-center">
                                    <Mail className="h-4 w-4 mr-1" />
                                    {(section.content as Record<string, any>).email}
                                  </span>
                                )}
                                {(section.content as Record<string, any>).phone && (
                                  <span className="flex items-center">
                                    <Phone className="h-4 w-4 mr-1" />
                                    {(section.content as Record<string, any>).phone}
                                  </span>
                                )}
                                {(section.content as Record<string, any>).location && (
                                  <span className="flex items-center">
                                    <MapPin className="h-4 w-4 mr-1" />
                                    {(section.content as Record<string, any>).location}
                                  </span>
                                )}
                              </>
                            )}
                            {Array.isArray(section.content) && section.content.map((item, i) => (
                              <span key={i}>{item}</span>
                            ))}
                            {typeof section.content === 'string' && (
                              <span>{section.content}</span>
                            )}
                          </div>
                        )}
                        
                        {section.type === "summary" && (
                          <p className="text-gray-700">
                            {Array.isArray(section.content) 
                              ? section.content.join(' ')
                              : section.content.toString()}
                          </p>
                        )}

                        {section.type === "skills" && (
                          <div className="flex flex-wrap gap-2">
                            {Array.isArray(section.content) ? section.content.map((skill, i) => (
                              <span key={i} className="bg-gray-100 px-3 py-1 rounded-full text-sm">
                                {skill}
                              </span>
                            )) : (
                              <span className="bg-gray-100 px-3 py-1 rounded-full text-sm">
                                {section.content.toString()}
                              </span>
                            )}
                          </div>
                        )}

                        {(section.type === "experience" || section.type === "education") && section.items && (
                          <div className="space-y-4">
                            {section.items.map((item, i) => (
                              <div key={i}>
                                <div className="flex justify-between">
                                  <h3 className="font-medium text-[#4A4A4A]">{item.title}</h3>
                                  <span className="text-sm text-gray-500">{item.dates}</span>
                                </div>
                                <div className="text-gray-600">{item.company || item.institution}</div>
                                <p className="text-sm text-gray-700 mt-1">{item.description}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Improvement Suggestions */}
              {suggestions.length > 0 && (
                <Card>
                  <CardContent className="p-4">
                    <h3 className="font-semibold text-[#4A4A4A] mb-2 flex items-center">
                      <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                      Resume Improvement Suggestions
                    </h3>
                    <ul className="space-y-2 ml-6 list-disc">
                      {suggestions.map((suggestion, index) => (
                        <li key={index} className="text-sm text-gray-700">{suggestion}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
