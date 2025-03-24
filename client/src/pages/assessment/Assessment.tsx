import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, ArrowRight, CheckCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";

export default function Assessment() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [assessmentStatus, setAssessmentStatus] = useState<"not_started" | "in_progress" | "completed">("not_started");
  
  // Fetch assessments
  const { data: assessments, isLoading: assessmentsLoading } = useQuery({
    queryKey: ["/api/assessments"],
    onSuccess: (data) => {
      if (data && data.length > 0) {
        setAssessmentStatus("in_progress");
      }
    }
  });

  // Fetch user's assessment results
  const { data: userResults, isLoading: resultsLoading } = useQuery({
    queryKey: user ? [`/api/users/${user.id}/assessment-results`] : null,
    enabled: !!user,
    onSuccess: (data) => {
      if (data && data.length > 0) {
        // Load last assessment result
        const lastResult = data[data.length - 1];
        if (lastResult.status === "completed") {
          setAssessmentStatus("completed");
          setAnswers(lastResult.answers);
        } else if (lastResult.status === "in_progress") {
          setAssessmentStatus("in_progress");
          setAnswers(lastResult.answers);
        }
      }
    }
  });

  // Submit assessment result mutation
  const submitAssessment = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/assessment-results", data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/assessment-results`] });
      toast({
        title: "Assessment Completed",
        description: "Your assessment has been submitted successfully.",
        variant: "default",
      });
      setAssessmentStatus("completed");
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to submit assessment. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Save progress mutation
  const saveProgress = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/assessment-results", data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/assessment-results`] });
      toast({
        title: "Progress Saved",
        description: "Your assessment progress has been saved.",
        variant: "default",
      });
    }
  });

  const assessment = assessments?.[0];
  const totalSteps = assessment?.questions?.length || 0;
  const currentQuestion = assessment?.questions?.[currentStep];
  const progressPercentage = totalSteps ? Math.round(((currentStep + 1) / totalSteps) * 100) : 0;

  const handleRadioAnswer = (questionId: number, value: any) => {
    setAnswers({
      ...answers,
      [questionId]: value
    });
  };

  const handleCheckboxAnswer = (questionId: number, value: string, checked: boolean) => {
    const currentSelections = answers[questionId] || [];
    
    let newSelections;
    if (checked) {
      newSelections = [...currentSelections, value];
    } else {
      newSelections = currentSelections.filter((item: string) => item !== value);
    }
    
    setAnswers({
      ...answers,
      [questionId]: newSelections
    });
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleNext = () => {
    // Save progress on each step
    if (user && assessment) {
      saveProgress.mutate({
        userId: user.id,
        assessmentId: assessment.id,
        answers,
        score: 0, // Placeholder, would calculate score in real implementation
        status: "in_progress"
      });
    }

    if (currentStep < totalSteps - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      // Submit final result
      if (user && assessment) {
        submitAssessment.mutate({
          userId: user.id,
          assessmentId: assessment.id,
          answers,
          score: 80, // Placeholder, would calculate score in real implementation
          status: "completed",
          completedAt: new Date().toISOString()
        });
      }
    }
  };

  if (assessmentsLoading || resultsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#4A90E2]"></div>
      </div>
    );
  }

  if (assessmentStatus === "completed") {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <div className="flex flex-col items-center justify-center py-12">
            <div className="bg-green-100 p-4 rounded-full mb-4">
              <CheckCircle className="h-16 w-16 text-green-600" />
            </div>
            <h1 className="text-2xl font-bold text-[#4A4A4A] mb-4">Assessment Completed!</h1>
            <p className="text-gray-600 mb-6 max-w-lg">
              Thank you for completing your career assessment. Your results have been saved, and you can view your personalized recommendations on your dashboard.
            </p>
            <Button
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={() => window.location.href = "/recommendations"}
            >
              View Recommendations
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!assessment) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <h1 className="text-2xl font-bold text-[#4A4A4A] mb-4">No Assessments Available</h1>
          <p className="text-gray-600 mb-6">
            There are currently no assessments available. Please check back later.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-6">
          <h1 className="text-2xl font-bold text-[#4A4A4A] mb-4">Career Assessment</h1>
          <p className="text-gray-600 mb-6">
            Complete this assessment to receive personalized career recommendations and insights.
          </p>
          
          {/* Progress Bar */}
          <div className="mb-6">
            <Progress value={progressPercentage} className="h-2.5" />
            <p className="text-sm text-gray-500 mt-2">
              Step {currentStep + 1} of {totalSteps}: {Math.round(progressPercentage)}% Complete
            </p>
          </div>
          
          {/* Assessment Step */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-[#4A4A4A] mb-6">
              {assessment.title} - Question {currentStep + 1}
            </h2>
            
            {currentQuestion && (
              <div className="mb-6">
                <p className="font-medium text-[#4A4A4A] mb-4">
                  {currentQuestion.text}
                </p>
                
                {currentQuestion.type === "radio" && (
                  <RadioGroup
                    value={answers[currentQuestion.id]}
                    onValueChange={(value) => handleRadioAnswer(currentQuestion.id, value)}
                    className="space-y-3"
                  >
                    {currentQuestion.options.map((option) => (
                      <div key={option.id} className="flex items-center space-x-2">
                        <RadioGroupItem value={option.value.toString()} id={`q${currentQuestion.id}-${option.id}`} />
                        <Label htmlFor={`q${currentQuestion.id}-${option.id}`}>{option.text}</Label>
                      </div>
                    ))}
                  </RadioGroup>
                )}
                
                {currentQuestion.type === "checkbox" && (
                  <div className="space-y-3">
                    {currentQuestion.options.map((option) => (
                      <div key={option.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={`q${currentQuestion.id}-${option.id}`}
                          checked={(answers[currentQuestion.id] || []).includes(option.value)}
                          onCheckedChange={(checked) => 
                            handleCheckboxAnswer(currentQuestion.id, option.value, checked === true)
                          }
                        />
                        <Label htmlFor={`q${currentQuestion.id}-${option.id}`}>{option.text}</Label>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            
            <div className="flex justify-between mt-8">
              <Button
                variant="outline"
                onClick={handlePrevious}
                disabled={currentStep === 0}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Previous
              </Button>
              <Button 
                onClick={handleNext}
                className="bg-[#4A90E2] hover:bg-opacity-90"
                disabled={
                  (currentQuestion?.type === "radio" && !answers[currentQuestion?.id]) ||
                  (currentQuestion?.type === "checkbox" && (!answers[currentQuestion?.id] || answers[currentQuestion?.id].length === 0))
                }
              >
                {currentStep < totalSteps - 1 ? (
                  <>
                    Next
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                ) : (
                  "Submit Assessment"
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
