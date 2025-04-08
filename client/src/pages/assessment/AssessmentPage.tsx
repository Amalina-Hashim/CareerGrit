import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import ProfileAssessment from "./ProfileAssessment";
import { Loader2 } from "lucide-react";

export default function AssessmentPage() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  
  // Check if user has completed profile assessment
  const { data: profileCompletionData } = useQuery({
    queryKey: [`/api/profile-completion/${user?.id}`],
    enabled: !!user,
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
  
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="mt-4 text-lg">Loading assessments...</p>
      </div>
    );
  }
  
  // Always show ProfileAssessment as our main assessment
  return <ProfileAssessment />;
}