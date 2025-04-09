import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import ProfileAssessment from "./ProfileAssessment";
import { Loader2, ClipboardList, PlusCircle, Eye } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";

// Types for profile data
interface ProfileCompletionData {
  completed: boolean;
}

interface ProfileData {
  id: number;
  userId: number;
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

export default function AssessmentPage() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  
  // Check if user has completed profile assessment
  const { data: profileCompletionData, isLoading: loadingCompletion } = useQuery<ProfileCompletionData>({
    queryKey: [`/api/profile-completion/${user?.id}`],
    enabled: !!user,
    retry: false
  });
  
  // Get the user's profile data if it exists
  const { data: profileData, isLoading: loadingProfile } = useQuery<ProfileData>({
    queryKey: [`/api/users/${user?.id}/profile`],
    enabled: !!user && profileCompletionData?.completed === true,
    retry: false
  });
  
  // Check for available assessments (traditional ones)
  const { data: assessmentsData } = useQuery({
    queryKey: ["/api/assessments"],
    enabled: !!user,
    retry: false,
    queryFn: async () => {
      const response = await fetch('/api/assessments', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('career_grit_auth_token')}`
        }
      });
      if (!response.ok) {
        throw new Error('Failed to fetch assessments');
      }
      return response.json();
    }
  });
  
  useEffect(() => {
    // Give a short loading time for animations
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 500);
    
    return () => clearTimeout(timer);
  }, []);
  
  if (isLoading || loadingCompletion || (profileCompletionData?.completed && loadingProfile)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="mt-4 text-lg">Loading assessments...</p>
      </div>
    );
  }
  
  // If user has already completed a profile assessment, show view/edit options
  if (profileCompletionData?.completed && !showForm) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-primary-foreground">Career Profile</h1>
        
        <Card>
          <CardHeader>
            <CardTitle>
              <div className="flex items-center">
                <ClipboardList className="h-5 w-5 mr-2" />
                Your Career Profile
              </div>
            </CardTitle>
            <CardDescription>
              You've already completed your career profile assessment. You can view your existing profile or create a new one.
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            {profileData && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h3 className="font-medium">Residency Status</h3>
                    <p className="text-sm text-gray-600">
                      {profileData.residencyStatus?.replace("_", " ").replace(/\b\w/g, (l: string) => l.toUpperCase())}
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    <h3 className="font-medium">Career Stage</h3>
                    <p className="text-sm text-gray-600">
                      {profileData.careerStage?.replace("_", " ").replace(/\b\w/g, (l: string) => l.toUpperCase())}
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    <h3 className="font-medium">Current Job Title</h3>
                    <p className="text-sm text-gray-600">
                      {profileData.currentJobTitle || "Not specified"}
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    <h3 className="font-medium">Industry</h3>
                    <p className="text-sm text-gray-600">
                      {profileData.currentIndustry || "Not specified"}
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    <h3 className="font-medium">Years of Experience</h3>
                    <p className="text-sm text-gray-600">
                      {profileData.yearsOfExperience || "Not specified"}
                    </p>
                  </div>
                  
                  <div className="space-y-2">
                    <h3 className="font-medium">Education Level</h3>
                    <p className="text-sm text-gray-600">
                      {profileData.educationLevel?.replace("_", " ").replace(/\b\w/g, (l: string) => l.toUpperCase()) || "Not specified"}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
          
          <CardFooter className="flex flex-col sm:flex-row gap-3">
            <Button 
              variant="outline" 
              className="flex-1"
              onClick={() => {
                // Clear session storage to ensure a fresh form
                window.sessionStorage.removeItem("edit_existing_profile");
                setShowForm(true);
              }}
            >
              <PlusCircle className="h-4 w-4 mr-2" />
              Create New Profile
            </Button>
            <Button 
              className="flex-1" 
              onClick={() => {
                // Set flag to tell the form to load existing data
                window.sessionStorage.setItem("edit_existing_profile", "true");
                setShowForm(true);
              }}
            >
              <Eye className="h-4 w-4 mr-2" />
              View & Edit Full Profile
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }
  
  // Show the profile assessment form
  return <ProfileAssessment />;
}