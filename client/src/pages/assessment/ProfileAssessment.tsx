import { useEffect, useState, useRef } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { motion } from "framer-motion";

// UI Components
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { CalendarIcon, CheckCircle, Loader2, Clock } from "lucide-react";
import { format } from "date-fns";

// Define the profile data interface
interface ProfileData {
  residencyStatus?: string;
  careerStage?: string;
  educationLevel?: string;
  currentJobTitle?: string;
  currentIndustry?: string;
  yearsOfExperience?: number;
  skillsFutureCourses?: string[];
  otherTrainings?: string[];
  careerGoals?: string;
  preferredIndustries?: string[];
  challengesObstacles?: string;
  additionalInfo?: string;
}

// Form schema based on profileAssessmentSchema in server
const formSchema = z.object({
  residencyStatus: z.enum([
    "citizen", 
    "permanent_resident", 
    "employment_pass", 
    "dependent_pass", 
    "student_pass", 
    "work_permit", 
    "other"
  ]),
  careerStage: z.enum([
    "student", 
    "early_career", 
    "mid_career", 
    "senior_career", 
    "career_transition", 
    "returning_to_workforce"
  ]),
  educationLevel: z.enum([
    "secondary", 
    "diploma", 
    "bachelor", 
    "master", 
    "phd", 
    "other"
  ]),
  currentJobTitle: z.string().min(1, "Job title is required"),
  currentIndustry: z.string().min(1, "Industry is required"),
  yearsOfExperience: z.number().min(0, "Years must be a positive number"),
  skillsFutureCourses: z.array(z.string()).optional(),
  otherTrainings: z.array(z.string()).optional(),
  careerGoals: z.string().min(10, "Please provide more details about your career goals"),
  preferredIndustries: z.array(z.string()).min(1, "Please select at least one industry"),
  challengesObstacles: z.string().min(10, "Please share some of your challenges"),
  additionalInfo: z.string().optional(),
  
  // Coaching related fields
  scheduleCoaching: z.boolean().default(false),
  preferredDate: z.date().optional(),
  sessionAgenda: z.string().optional(),
  
  // Added field for time slot selection
  preferredTimeSlot: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

// Industry options for select fields
const industryOptions = [
  "Technology",
  "Finance",
  "Healthcare",
  "Education",
  "Manufacturing",
  "Retail",
  "Hospitality",
  "Government",
  "Media",
  "Transportation",
  "Construction",
  "Energy",
  "Others",
];

export default function ProfileAssessment() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [skillsCourseInput, setSkillsCourseInput] = useState("");
  const [trainingInput, setTrainingInput] = useState("");
  const [submittingProfile, setSubmittingProfile] = useState(false);
  // State for tracking coaching selection - using this to force component refresh
  const [coachingSelected, setCoachingSelected] = useState(() => 
    window.sessionStorage.getItem("direct_to_coach_scheduler") === "true");
    
  // State for time slot selection
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | undefined>();
  
  // Check if user has already completed an assessment
  const { data: profileData, isLoading: loadingProfile } = useQuery<ProfileData>({
    queryKey: [`/api/users/${user?.id}/profile`],
    enabled: !!user,
  });
  
  // Define interface for available slots
  interface AvailableSlot {
    id: number;
    startTime: string;
    endTime: string;
    coachId: number;
    coachName: string;
  }
  
  // Check for available coaching slots - we'll use this when scheduling
  const { data: availableSlots, isLoading: loadingSlots } = useQuery<AvailableSlot[]>({
    queryKey: ["/api/coaches/available-slots"],
    queryFn: async () => {
      // Default to today's date
      const today = new Date();
      const dateString = format(today, "yyyy-MM-dd");
      const url = `/api/coaches/available-slots?date=${dateString}`;
      
      return apiRequest<AvailableSlot[]>({
        method: "GET",
        url: url
      });
    },
    enabled: !!user,
  });

  // Set up form with resolver and default values
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      skillsFutureCourses: [],
      otherTrainings: [],
      preferredIndustries: [],
      scheduleCoaching: false,
    },
  });
  
  // Check for the edit flag in session storage
  const isEditMode = useRef(window.sessionStorage.getItem("edit_existing_profile") === "true");
  
  // Listen for session storage changes and update state
  useEffect(() => {
    // Function to sync our state with session storage
    const syncCoachingState = () => {
      const isCoachingRequested = window.sessionStorage.getItem("direct_to_coach_scheduler") === "true";
      setCoachingSelected(isCoachingRequested);
    };
    
    // Add event listener for storage events
    window.addEventListener("storage", syncCoachingState);
    
    // Clear up on unmount
    return () => {
      window.removeEventListener("storage", syncCoachingState);
    };
  }, []);
  
  // Reset time slot when date changes
  useEffect(() => {
    const currentDate = form.watch("preferredDate");
    if (currentDate) {
      // Clear the time slot selection when date changes
      setSelectedTimeSlot(undefined);
      form.setValue("preferredTimeSlot", undefined);
    }
  }, [form.watch("preferredDate")]);
  
  // Query for available time slots based on selected date
  const { data: availableTimeSlots, isLoading: timeSlotsLoading, refetch: refetchTimeSlots } = useQuery<{date: string, timeSlots: string[]}>({
    queryKey: ["/api/available-time-slots", form.watch("preferredDate") ? format(form.watch("preferredDate") as Date, "yyyy-MM-dd") : null],
    enabled: !!form.watch("preferredDate") && coachingSelected,
    queryFn: async () => {
      if (!form.watch("preferredDate")) return { date: "", timeSlots: [] };
      
      const dateString = format(form.watch("preferredDate") as Date, "yyyy-MM-dd");
      console.log("Fetching available time slots for date:", dateString);
      
      try {
        const response = await apiRequest({
          method: "GET",
          url: `/api/available-time-slots?date=${dateString}`
        });
        
        // If we get an empty response or error, use fallback time slots for testing
        if (!response || !response.timeSlots || response.timeSlots.length === 0) {
          console.log("Using fallback time slots for testing purposes");
          return {
            date: dateString,
            timeSlots: [
              "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
              "13:00", "13:30", "14:00", "14:30", "15:00", "15:30"
            ]
          };
        }
        
        return response;
      } catch (error) {
        console.error("Error fetching available time slots:", error);
        // Return fallback time slots on error for testing purposes
        return {
          date: dateString,
          timeSlots: [
            "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
            "13:00", "13:30", "14:00", "14:30", "15:00", "15:30"
          ]
        };
      }
    }
  });
  
  // Update form values if we have profile data and either:
  // 1. We're in edit mode (from the "View & Edit" button)
  // 2. We already had this logic for other cases
  // Load profile data when in edit mode
  useEffect(() => {
    // Only load profile data if we're in edit mode or it's already been determined to load it
    if (profileData && isEditMode.current) {
      console.log("EDIT MODE: Loading existing profile data", profileData);
      
      // Need to convert string values to enum types explicitly for the form
      const residencyStatus = profileData.residencyStatus as "citizen" | "permanent_resident" | "employment_pass" | "dependent_pass" | "student_pass" | "work_permit" | "other" | undefined;
      const careerStage = profileData.careerStage as "student" | "early_career" | "mid_career" | "senior_career" | "career_transition" | "returning_to_workforce" | undefined;
      const educationLevel = profileData.educationLevel as "secondary" | "diploma" | "bachelor" | "master" | "phd" | "other" | undefined;
      
      // Start with coaching set to false by default as this is a per-session choice
      const scheduleCoaching = false;
      
      console.log("Setting form values with:", {
        residencyStatus,
        careerStage,
        educationLevel
      });
      
      // Reset the form with the existing data
      setTimeout(() => {
        form.reset({
          residencyStatus,
          careerStage,
          educationLevel,
          currentJobTitle: profileData.currentJobTitle || "",
          currentIndustry: profileData.currentIndustry || "",
          yearsOfExperience: profileData.yearsOfExperience || 0,
          skillsFutureCourses: profileData.skillsFutureCourses || [],
          otherTrainings: profileData.otherTrainings || [],
          careerGoals: profileData.careerGoals || "",
          preferredIndustries: profileData.preferredIndustries || [],
          challengesObstacles: profileData.challengesObstacles || "",
          additionalInfo: profileData.additionalInfo || "",
          // Always set scheduleCoaching to false initially - user can check it if desired
          scheduleCoaching,
        });
      }, 100); // Small delay to ensure the form is fully ready
    }
  }, [profileData, form]);
  
  // Mutation for submitting the profile
  // Store the formatted data to be shared with the mutation
  interface FormattedData extends FormValues {
    scheduleCoaching: boolean;
  }
  const [formattedSubmitData, setFormattedSubmitData] = useState<FormattedData | null>(null);

  const submitProfileMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const url = `/api/users/${user?.id}/profile`;
      return apiRequest({
        method: "POST",
        url: url,
        body: data
      });
    },
    onSuccess: (data) => {
      // Invalidate profile queries to refetch updated data
      queryClient.invalidateQueries({
        queryKey: [`/api/users/${user?.id}/profile`],
      });
      
      // Handle updated user data from the response
      try {
        // The response data layout might be different than expected
        const updatedUser = data.updatedUser || data.user;
        if (updatedUser) {
          console.log("Got updated user data:", updatedUser);
          
          // Import the needed functions from auth.ts
          const { setStoredUser, getStoredUser, updateUserInStorage } = require('@/lib/auth');
          
          // Get current user data from localStorage
          const currentUser = getStoredUser();
          
          if (currentUser) {
            // Update the stored user with new career readiness score
            // Updated user might have different field names in different contexts
            const newScore = updatedUser.career_readiness_score || 
                             updatedUser.careerReadinessScore || 
                             currentUser.careerReadinessScore || 0;
                             
            console.log("Updating user career readiness score to:", newScore);
            
            const mergedUser = {
              ...currentUser,
              careerReadinessScore: newScore
            };
            
            // Try different update methods
            setStoredUser(mergedUser);
            
            // Force a direct localStorage update as backup
            try {
              const token = localStorage.getItem('career_grit_auth_token');
              if (token) {
                const tokenData = JSON.parse(atob(token.split('.')[1]));
                const userData = {
                  ...tokenData.user,
                  careerReadinessScore: newScore
                };
                const newToken = token.split('.');
                newToken[1] = btoa(JSON.stringify({ user: userData }));
                localStorage.setItem('career_grit_auth_token', newToken.join('.'));
                console.log("Updated token with new score");
              }
            } catch (tokenErr) {
              console.error("Error updating token:", tokenErr);
            }
          }
        }
      } catch (err) {
        console.error("Error updating user data in localStorage:", err);
        // Continue with the flow even if this part fails
      }
      
      toast({
        title: "Assessment Completed",
        description: "Your career profile has been saved successfully.",
        variant: "default",
      });
      
      // Get the value DIRECTLY from the submitted form data that we stored
      // This ensures we have the most accurate state at submission time
      const submittedData = formattedSubmitData || { scheduleCoaching: false };
      const requestedCoaching = !!submittedData.scheduleCoaching;
      
      // Use our React state as the source of truth  
      const directToCoach = coachingSelected;
      
      // Log detailed state for debugging
      console.log("Profile submission SUCCESS - CHECKING COACH FLAG:", { 
        submittedData,
        directToCoach,
        sessionStorageValue: window.sessionStorage.getItem("direct_to_coach_scheduler"),
        formValue: form.getValues("scheduleCoaching")
      });
      
      // Use our React state as the ultimate source of truth
      console.log("ROUTING DECISION based on coaching selection:", directToCoach);
      
      // Navigate based on the session flag
      if (directToCoach) {
        // Clear the flag after we've used it for navigation
        console.log("-------------------------------------");
        console.log("COACHING WAS REQUESTED - REDIRECTING TO SCHEDULER");
        console.log("SESSION FLAG:", window.sessionStorage.getItem("direct_to_coach_scheduler"));
        console.log("-------------------------------------");
        
        // Save the date and time slot information to session storage before navigation
        if (formattedSubmitData && formattedSubmitData.preferredDate && formattedSubmitData.preferredTimeSlot) {
          console.log("Storing profile assessment data for coach scheduler:", {
            preferredDate: formattedSubmitData.preferredDate,
            preferredTimeSlot: formattedSubmitData.preferredTimeSlot,
            sessionAgenda: formattedSubmitData.sessionAgenda || ""
          });
          
          // Store the data needed for coach scheduling
          window.sessionStorage.setItem('profile_assessment_data', JSON.stringify({
            preferredDate: formattedSubmitData.preferredDate,
            preferredTimeSlot: formattedSubmitData.preferredTimeSlot,
            sessionAgenda: formattedSubmitData.sessionAgenda || "",
            meetingType: "initial_assessment" // Default to initial assessment for profile assessment
          }));
        }
        
        // DIRECT NAVIGATION - don't use setTimeout
        console.log("DIRECTLY navigating to coach scheduler...");
        window.sessionStorage.removeItem("direct_to_coach_scheduler"); // Clear the flag
        
        // Use DIRECT window location for most reliable navigation
        window.location.href = "/tools/coach-scheduler";
      } else {
        console.log("No coaching requested - redirecting to dashboard");
        // Clear the flag just in case
        window.sessionStorage.removeItem("direct_to_coach_scheduler");
        // The dashboard route is actually at the root path '/' in App.tsx
        navigate("/");
      }
    },
    onError: (error) => {
      console.error("Error submitting profile:", error);
      toast({
        title: "Submission Failed",
        description: "There was a problem saving your profile. Please try again.",
        variant: "destructive",
      });
      setSubmittingProfile(false);
    },
  });

  // Form submission handler
  const onSubmit = async (data: FormValues) => {
    console.info("Processing form submission");
    
    // Since we're now using a separate button click handler that calls 
    // form.handleSubmit(onSubmit)() directly, we don't need special flag logic here
    
    // Now proceed with the actual submission
    setSubmittingProfile(true);
    
    // HANDLE THE SPECIAL CASE FOR DIRECT COACH SCHEDULING
    // Instead of trying to read from the form, determine if this is a coach scheduling
    // based on if the button was clicked to force coaching
    
    // Use our React state directly, which is in sync with session storage
    const directToCoach = coachingSelected;
    
    // Force the coaching value based on our state
    const forceCoachingValue = directToCoach;
    
    console.log("SUBMIT HANDLER - coaching check with SESSION FLAG:", { 
      directToCoach,
      forceCoachingValue,
      formValue: form.getValues("scheduleCoaching"),
      reactHookFormData: data.scheduleCoaching
    });
    
    // Log notice about coaching status for debugging
    console.log("----------------------------------------------");
    console.log("COACHING FLAG STATUS:", directToCoach ? "DIRECT TO COACH" : "NORMAL FLOW");
    console.log("----------------------------------------------");
    
    // Create data object with the forced coaching value if needed
    const updatedData = {
      ...data,
      // Force the coaching value based on our flag
      scheduleCoaching: forceCoachingValue 
    };
    
    // Log the data being submitted
    console.log("Form data being submitted with coaching flag:", {
      originalScheduleCoaching: data.scheduleCoaching,
      forceCoachingValue, 
      preferredDate: data.preferredDate,
      entireData: updatedData
    });
    
    // Check date and time slot if coaching is requested
    if (forceCoachingValue && !data.preferredDate) {
      toast({
        title: "Please select a date",
        description: "You must select a preferred date for your coaching session.",
        variant: "destructive",
      });
      setSubmittingProfile(false);
      return;
    }
    
    // Validate time slot selection if date is selected
    if (forceCoachingValue && data.preferredDate && !data.preferredTimeSlot) {
      toast({
        title: "Please select a time slot",
        description: "You must select a preferred time slot for your coaching session.",
        variant: "destructive",
      });
      setSubmittingProfile(false);
      return;
    }
    
    // Final logging checkpoint
    console.log("Final coaching status before API submit:", forceCoachingValue);
    
    // Prepare the final data for submission
    const formattedData = {
      ...updatedData,
      yearsOfExperience: Number(data.yearsOfExperience),
      // FORCE the coaching value based on our session flag
      scheduleCoaching: forceCoachingValue
    };
    
    // Store the formatted data for access in the mutation success handler
    setFormattedSubmitData(formattedData);
    
    // Submit the data
    submitProfileMutation.mutate(formattedData);
  };

  // Add skills course to the list
  const handleAddSkillsCourse = () => {
    if (skillsCourseInput.trim()) {
      const currentValues = form.getValues("skillsFutureCourses") || [];
      form.setValue("skillsFutureCourses", [...currentValues, skillsCourseInput.trim()]);
      setSkillsCourseInput("");
    }
  };

  // Add training to the list
  const handleAddTraining = () => {
    if (trainingInput.trim()) {
      const currentValues = form.getValues("otherTrainings") || [];
      form.setValue("otherTrainings", [...currentValues, trainingInput.trim()]);
      setTrainingInput("");
    }
  };

  // Remove item from a list
  const handleRemoveItem = (
    field: "skillsFutureCourses" | "otherTrainings" | "preferredIndustries",
    index: number
  ) => {
    const currentValues = form.getValues(field) || [];
    const newValues = [...currentValues];
    newValues.splice(index, 1);
    form.setValue(field, newValues);
  };
  
  // Handle time slot selection
  const handleTimeSelect = (time: string) => {
    setSelectedTimeSlot(time);
    form.setValue("preferredTimeSlot", time);
  };
  
  // Format time string for display (24h -> 12h format)
  const formatTimeDisplay = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
  };

  // All industry selections now happen directly in the component

  // Steps for the multi-step form
  const formSteps = [
    {
      title: "Basic Information",
      fields: ["residencyStatus", "careerStage", "educationLevel"],
    },
    {
      title: "Current Career",
      fields: ["currentJobTitle", "currentIndustry", "yearsOfExperience"],
    },
    {
      title: "Education & Training",
      fields: ["skillsFutureCourses", "otherTrainings"],
    },
    {
      title: "Career Aspirations",
      fields: ["careerGoals", "preferredIndustries", "challengesObstacles"],
    },
    {
      title: "Additional Information",
      fields: ["additionalInfo", "scheduleCoaching", "preferredDate", "preferredTimeSlot", "sessionAgenda"],
    },
  ];

  // Move to next step if current step is valid
  const handleNextStep = async () => {
    const currentStepFields = formSteps[currentStep].fields;
    
    const result = await form.trigger(currentStepFields as any);
    if (result) {
      setCurrentStep((prev) => Math.min(prev + 1, formSteps.length - 1));
    }
  };

  // Move to previous step
  const handlePrevStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  };

  // Show loading state while profile data is loading
  if (loadingProfile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="mt-4 text-lg">Loading your profile...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <Card className="w-full max-w-4xl mx-auto">
        <CardHeader>
          <CardTitle className="text-2xl font-bold">Career Profile Assessment</CardTitle>
          <CardDescription>
            Help us understand your career journey and aspirations to provide personalized guidance
          </CardDescription>
          
          {/* Progress indicator */}
          <div className="mt-4 flex items-center">
            {formSteps.map((step, idx) => (
              <div key={idx} className="flex flex-1 items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    idx <= currentStep
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {idx < currentStep ? (
                    <CheckCircle className="h-5 w-5" />
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </div>
                {idx < formSteps.length - 1 && (
                  <div
                    className={`h-1 flex-1 ${
                      idx < currentStep ? "bg-primary" : "bg-muted"
                    }`}
                  ></div>
                )}
              </div>
            ))}
          </div>
        </CardHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="space-y-6"
              >
                {/* Step 1: Basic Information */}
                {currentStep === 0 && (
                  <div className="space-y-6">
                    <FormField
                      control={form.control}
                      name="residencyStatus"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Residency Status in Singapore</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            value={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select your residency status" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="citizen">Citizen</SelectItem>
                              <SelectItem value="permanent_resident">Permanent Resident</SelectItem>
                              <SelectItem value="employment_pass">Employment Pass</SelectItem>
                              <SelectItem value="dependent_pass">Dependent Pass</SelectItem>
                              <SelectItem value="student_pass">Student Pass</SelectItem>
                              <SelectItem value="work_permit">Work Permit</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormDescription>
                            Your residency status helps us provide relevant career advice.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="careerStage"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Current Career Stage</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            value={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select your career stage" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="student">Student</SelectItem>
                              <SelectItem value="early_career">Early Career (0-3 years)</SelectItem>
                              <SelectItem value="mid_career">Mid Career (4-10 years)</SelectItem>
                              <SelectItem value="senior_career">Senior Career (10+ years)</SelectItem>
                              <SelectItem value="career_transition">Career Transition</SelectItem>
                              <SelectItem value="returning_to_workforce">Returning to Workforce</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormDescription>
                            This helps us tailor advice to your career journey.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="educationLevel"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Highest Education Level</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            value={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select your education level" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="secondary">Secondary</SelectItem>
                              <SelectItem value="diploma">Diploma</SelectItem>
                              <SelectItem value="bachelor">Bachelor's Degree</SelectItem>
                              <SelectItem value="master">Master's Degree</SelectItem>
                              <SelectItem value="phd">PhD</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormDescription>
                            Your education background helps us understand your qualifications.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {/* Step 2: Current Career */}
                {currentStep === 1 && (
                  <div className="space-y-6">
                    <FormField
                      control={form.control}
                      name="currentJobTitle"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Current Job Title</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., Software Engineer" {...field} />
                          </FormControl>
                          <FormDescription>
                            Your current position or most recent job title
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="currentIndustry"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Current Industry</FormLabel>
                          <Select
                            onValueChange={field.onChange}
                            value={field.value}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select your industry" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {industryOptions.map((industry) => (
                                <SelectItem key={industry} value={industry}>
                                  {industry}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormDescription>
                            The industry you currently work in
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="yearsOfExperience"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Years of Experience</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              min="0" 
                              {...field} 
                              onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                              value={field.value || 0}
                            />
                          </FormControl>
                          <FormDescription>
                            Total years of professional experience
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {/* Step 3: Education & Training */}
                {currentStep === 2 && (
                  <div className="space-y-6">
                    <FormItem>
                      <FormLabel>SkillsFuture Courses Completed</FormLabel>
                      <div className="flex items-center gap-2 mb-2">
                        <Input
                          placeholder="Add a SkillsFuture course"
                          value={skillsCourseInput}
                          onChange={(e) => setSkillsCourseInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddSkillsCourse();
                            }
                          }}
                        />
                        <Button
                          type="button"
                          onClick={handleAddSkillsCourse}
                          variant="outline"
                        >
                          Add
                        </Button>
                      </div>
                      <FormDescription>
                        SkillsFuture courses you have completed (if any)
                      </FormDescription>
                      <div className="mt-3">
                        {form.getValues("skillsFutureCourses")?.length ? (
                          <div className="flex flex-wrap gap-2">
                            {form.getValues("skillsFutureCourses")?.map((course, idx) => (
                              <Badge
                                key={idx}
                                variant="secondary"
                                className="px-2 py-1 flex items-center gap-1"
                              >
                                {course}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveItem("skillsFutureCourses", idx)
                                  }
                                  className="ml-1 text-xs hover:text-destructive"
                                >
                                  ×
                                </button>
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            No SkillsFuture courses added yet
                          </p>
                        )}
                      </div>
                    </FormItem>

                    <FormItem>
                      <FormLabel>Other Training or Certifications</FormLabel>
                      <div className="flex items-center gap-2 mb-2">
                        <Input
                          placeholder="Add training or certification"
                          value={trainingInput}
                          onChange={(e) => setTrainingInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddTraining();
                            }
                          }}
                        />
                        <Button
                          type="button"
                          onClick={handleAddTraining}
                          variant="outline"
                        >
                          Add
                        </Button>
                      </div>
                      <FormDescription>
                        Other relevant training or certifications you have completed
                      </FormDescription>
                      <div className="mt-3">
                        {form.getValues("otherTrainings")?.length ? (
                          <div className="flex flex-wrap gap-2">
                            {form.getValues("otherTrainings")?.map((training, idx) => (
                              <Badge
                                key={idx}
                                variant="secondary"
                                className="px-2 py-1 flex items-center gap-1"
                              >
                                {training}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveItem("otherTrainings", idx)
                                  }
                                  className="ml-1 text-xs hover:text-destructive"
                                >
                                  ×
                                </button>
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            No training or certifications added yet
                          </p>
                        )}
                      </div>
                    </FormItem>
                  </div>
                )}

                {/* Step 4: Career Aspirations */}
                {currentStep === 3 && (
                  <div className="space-y-6">
                    <FormField
                      control={form.control}
                      name="careerGoals"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Career Goals</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Describe your short and long-term career goals..."
                              className="min-h-[120px]"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            What are you looking to achieve in your career over the next 1-5 years?
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="preferredIndustries"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Preferred Industries</FormLabel>
                          <FormDescription>
                            Select industries you're interested in pursuing
                          </FormDescription>
                          <div className="mt-3">
                            <Select
                              onValueChange={(value) => {
                                // Add selected industry if not already in the list
                                if (value && !field.value?.includes(value)) {
                                  const currentValues = field.value || [];
                                  field.onChange([...currentValues, value]);
                                }
                              }}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select an industry to add" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {industryOptions
                                  .filter(industry => !field.value?.includes(industry))
                                  .map((industry) => (
                                    <SelectItem key={industry} value={industry}>
                                      {industry}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                          
                          {/* Display selected industries as badges */}
                          <div className="mt-3">
                            {field.value?.length ? (
                              <div className="flex flex-wrap gap-2">
                                {field.value.map((industry, idx) => (
                                  <Badge
                                    key={idx}
                                    variant="secondary"
                                    className="px-2 py-1 flex items-center gap-1"
                                  >
                                    {industry}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const newValues = [...field.value];
                                        newValues.splice(idx, 1);
                                        field.onChange(newValues);
                                      }}
                                      className="ml-1 text-xs hover:text-destructive"
                                    >
                                      ×
                                    </button>
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                No industries selected yet
                              </p>
                            )}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="challengesObstacles"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Challenges & Obstacles</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Describe challenges you're facing in your career journey..."
                              className="min-h-[120px]"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            What challenges or obstacles are you currently facing in your career?
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {/* Step 5: Additional Information & Coaching */}
                {currentStep === 4 && (
                  <div className="space-y-6">
                    <FormField
                      control={form.control}
                      name="additionalInfo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Additional Information</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Share any other information that might be helpful..."
                              className="min-h-[120px]"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Is there anything else you'd like to share that would help us understand your situation better?
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Separator className="my-6" />

                    <div className="bg-blue-50 p-6 rounded-lg border-2 border-blue-200">
                      <h3 className="text-lg font-medium mb-2 text-blue-800">Career Coaching Session</h3>
                      <p className="text-sm text-blue-700 mb-4">
                        Would you like to schedule a one-on-one session with a career coach to discuss your assessment results?
                      </p>

                      {/* Replace the FormField with a simpler custom checkbox implementation */}
                      <div className="space-y-4 mb-6">
                        <div className="font-medium text-lg">Would you like to schedule a free career coaching session?</div>
                        
                        <div className="flex flex-col md:flex-row gap-4">
                          <Button 
                            type="button"
                            size="lg"
                            className={`min-w-[200px] ${coachingSelected ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'}`}
                            onClick={() => {
                              console.log("YES button clicked - SETTING SESSION FLAG");
                              
                              // IMPORTANT: Set a session storage flag that will be checked during submission
                              window.sessionStorage.setItem("direct_to_coach_scheduler", "true");
                              
                              // Also set the form value for UI consistency
                              form.setValue("scheduleCoaching", true, {
                                shouldDirty: true,
                                shouldTouch: true,
                                shouldValidate: true
                              });
                              
                              // Update the local state to force re-render
                              setCoachingSelected(true);
                              
                              console.log("Set coaching session flag to TRUE");
                              console.log("Session storage flag now:", window.sessionStorage.getItem("direct_to_coach_scheduler"));
                              console.log("Form value for UI:", form.getValues("scheduleCoaching"));
                            }}
                          >
                            {coachingSelected ? (
                              <>
                                <CheckCircle className="mr-2 h-5 w-5" />
                                Yes, I'd like coaching (Selected)
                              </>
                            ) : (
                              "Yes, I'd like career coaching"
                            )}
                          </Button>
                          
                          <Button 
                            type="button"
                            size="lg"
                            variant={coachingSelected ? "outline" : "secondary"}
                            className="min-w-[200px]"
                            onClick={() => {
                              console.log("NO button clicked - CLEARING SESSION FLAG");
                              
                              // Clear the session storage flag
                              window.sessionStorage.removeItem("direct_to_coach_scheduler");
                              
                              // Also update form value for UI consistency
                              form.setValue("scheduleCoaching", false, {
                                shouldDirty: true,
                                shouldTouch: true,
                                shouldValidate: true
                              });
                              
                              // Update the local state to force re-render
                              setCoachingSelected(false);
                              
                              console.log("Cleared coaching session flag");
                            }}
                          >
                            {!coachingSelected ? (
                              <>
                                <CheckCircle className="mr-2 h-5 w-5" />
                                No, maybe later (Selected)
                              </>
                            ) : (
                              "No, maybe later"
                            )}
                          </Button>
                        </div>
                      </div>

                      {(form.watch("scheduleCoaching") || coachingSelected) && (
                        <div className="space-y-4 mt-4 pl-6 border-l-2 border-border">
                          <FormField
                            control={form.control}
                            name="preferredDate"
                            render={({ field }) => (
                              <FormItem className="flex flex-col">
                                <FormLabel>Preferred Date</FormLabel>
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <FormControl>
                                      <Button
                                        variant={"outline"}
                                        className={`w-full pl-3 text-left font-normal ${
                                          !field.value && "text-muted-foreground"
                                        }`}
                                      >
                                        {field.value ? (
                                          format(field.value, "PPP")
                                        ) : (
                                          <span>Pick a date</span>
                                        )}
                                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                      </Button>
                                    </FormControl>
                                  </PopoverTrigger>
                                  <PopoverContent className="w-auto p-0" align="start">
                                    <Calendar
                                      mode="single"
                                      selected={field.value}
                                      onSelect={(date) => {
                                        field.onChange(date);
                                        // Clear time slot selection when date changes
                                        if (date) {
                                          setSelectedTimeSlot(undefined);
                                          form.setValue("preferredTimeSlot", undefined);
                                        }
                                      }}
                                      disabled={(date) => date < new Date()}
                                      initialFocus
                                    />
                                  </PopoverContent>
                                </Popover>
                                <FormDescription>
                                  Select your preferred date for the coaching session
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          
                          {/* Time Slot Selection */}
                          {form.watch("preferredDate") && coachingSelected && (
                            <FormField
                              control={form.control}
                              name="preferredTimeSlot"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Preferred Time Slot</FormLabel>
                                  <FormControl>
                                    <div className="space-y-2">
                                      {timeSlotsLoading ? (
                                        <div className="flex items-center justify-center p-4">
                                          <Loader2 className="h-6 w-6 animate-spin text-primary" />
                                          <p className="ml-2">Loading available time slots...</p>
                                        </div>
                                      ) : availableTimeSlots?.timeSlots?.length ? (
                                        <div className="grid grid-cols-3 gap-2">
                                          {availableTimeSlots.timeSlots.map((time: string, index: number) => (
                                            <Button
                                              key={index}
                                              type="button"
                                              variant={selectedTimeSlot === time ? "default" : "outline"}
                                              className={`flex items-center justify-center px-2 py-1 ${
                                                selectedTimeSlot === time ? "bg-primary text-primary-foreground" : ""
                                              }`}
                                              onClick={() => handleTimeSelect(time)}
                                            >
                                              <Clock className="h-3 w-3 mr-1" />
                                              {formatTimeDisplay(time)}
                                            </Button>
                                          ))}
                                        </div>
                                      ) : (
                                        <div className="p-4 text-center border rounded-md bg-muted/20">
                                          <p className="text-muted-foreground">No available time slots for this date</p>
                                        </div>
                                      )}
                                    </div>
                                  </FormControl>
                                  <FormDescription>
                                    Select a time slot for your coaching session
                                  </FormDescription>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          )}

                          <FormField
                            control={form.control}
                            name="sessionAgenda"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Session Agenda</FormLabel>
                                <FormControl>
                                  <Textarea
                                    placeholder="What specific topics would you like to discuss in your coaching session?"
                                    className="min-h-[80px]"
                                    {...field}
                                  />
                                </FormControl>
                                <FormDescription>
                                  Share what topics you'd like to focus on during your coaching session
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </CardContent>

            <CardFooter className="flex justify-between border-t pt-6 px-6">
              <Button
                type="button"
                variant="outline"
                onClick={handlePrevStep}
                disabled={currentStep === 0}
              >
                Previous
              </Button>

              {currentStep < formSteps.length - 1 ? (
                <Button type="button" onClick={handleNextStep}>
                  Next
                </Button>
              ) : (
                <Button 
                  type="button" 
                  disabled={submittingProfile}
                  onClick={() => {
                    console.log("SUBMIT BUTTON CLICKED - Submitting directly");
                    // Directly call the submit handler
                    form.handleSubmit(onSubmit)();
                  }}
                >
                  {submittingProfile ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting
                    </>
                  ) : (
                    "Submit Assessment"
                  )}
                </Button>
              )}
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
}