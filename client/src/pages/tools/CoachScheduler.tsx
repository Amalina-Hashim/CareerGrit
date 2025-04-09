import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { 
  CalendarDays, 
  Clock, 
  User, 
  MessageSquare, 
  CheckCircle, 
  Calendar as CalendarIcon,
  Star as StarIcon
} from "lucide-react";

export default function CoachScheduler() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState("coaches");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [selectedCoachId, setSelectedCoachId] = useState<number | undefined>(undefined);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | undefined>(undefined);
  const [notes, setNotes] = useState("");
  const [appointmentType, setAppointmentType] = useState("career");
  const [confirmationDetails, setConfirmationDetails] = useState<{
    coach: any;
    date: Date;
    time: string;
    type: string;
  } | null>(null);
  
  console.log("CoachScheduler mounted", { user });

  // Fetch coaches
  const { data: coaches, isLoading: coachesLoading } = useQuery({
    queryKey: ["/api/coach-profiles"],
    queryFn: async () => {
      console.log("Fetching coach profiles...");
      try {
        const data = await apiRequest({
          method: "GET",
          url: "/api/coach-profiles"
        });
        console.log("Coach profiles data:", data);
        return data;
      } catch (error) {
        console.error("Error fetching coach profiles:", error);
        throw error;
      }
    },
    select: (data: any) => {
      console.log("Processing coach data:", data);
      return Array.isArray(data) ? data.filter((coach: any) => coach.isApproved) : [];
    }
  });

  // Fetch selected coach availability
  const { data: coachAvailability, isLoading: availabilityLoading } = useQuery({
    queryKey: selectedCoachId ? [`/api/coach-profiles/${selectedCoachId}`] : ["/api/no-coach"],
    enabled: !!selectedCoachId,
    queryFn: async () => {
      if (!selectedCoachId) return null;
      console.log(`Fetching coach profile for ID: ${selectedCoachId}`);
      try {
        const data = await apiRequest({
          method: "GET",
          url: `/api/coach-profiles/${selectedCoachId}`
        });
        console.log("Coach profile data:", data);
        return data;
      } catch (error) {
        console.error(`Error fetching coach profile for ID ${selectedCoachId}:`, error);
        throw error;
      }
    },
    select: (data: any) => {
      console.log("Processing coach availability data:", data);
      if (!data?.availability) return [] as string[];
      
      // Convert availability data to day-based format
      const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const dayIndex = selectedDate ? selectedDate.getDay() : -1;
      return dayIndex >= 0 ? data.availability[days[dayIndex]] || [] : [];
    }
  });

  // Create appointment mutation
  const createAppointment = useMutation({
    mutationFn: async (appointmentData: any) => {
      // Use the correct apiRequest format
      return await apiRequest({
        method: "POST", 
        url: "/api/appointments", 
        body: appointmentData
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "appointments"] });
      toast({
        title: "Appointment Scheduled",
        description: "Your coaching session has been scheduled successfully.",
        variant: "default",
      });
      setStep("confirmation");
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to schedule appointment. Please try again.",
        variant: "destructive",
      });
    }
  });

  const handleCoachSelect = (coachId: number) => {
    setSelectedCoachId(coachId);
    setStep("schedule");
  };

  const handleDateSelect = (date: Date | undefined) => {
    setSelectedDate(date);
    setSelectedTimeSlot(undefined);
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTimeSlot(time);
  };

  const handleGoBack = () => {
    if (step === "schedule") {
      setStep("coaches");
      setSelectedCoachId(undefined);
      setSelectedDate(undefined);
      setSelectedTimeSlot(undefined);
    } else if (step === "details") {
      setStep("schedule");
      setNotes("");
      setAppointmentType("career");
    }
  };

  const handleContinueToDetails = () => {
    if (!selectedDate || !selectedTimeSlot) {
      toast({
        title: "Missing Information",
        description: "Please select a date and time slot for your appointment.",
        variant: "destructive",
      });
      return;
    }
    setStep("details");
  };

  const handleScheduleAppointment = () => {
    if (!user || !selectedCoachId || !selectedDate || !selectedTimeSlot) {
      toast({
        title: "Missing Information",
        description: "Please complete all required information for the appointment.",
        variant: "destructive",
      });
      return;
    }

    // Parse the time slot (format: "HH:MM")
    const [hours, minutes] = selectedTimeSlot.split(":").map(Number);
    
    // Create start time
    const startTime = new Date(selectedDate);
    startTime.setHours(hours, minutes, 0, 0);
    
    // Create end time (1 hour later)
    const endTime = new Date(startTime);
    endTime.setHours(endTime.getHours() + 1);

    // Find the selected coach details
    const selectedCoach = coaches?.find((coach: any) => coach.id === selectedCoachId);

    // Store confirmation details
    setConfirmationDetails({
      coach: selectedCoach,
      date: selectedDate,
      time: selectedTimeSlot,
      type: appointmentType
    });

    createAppointment.mutate({
      userId: user.id,
      coachId: selectedCoachId,
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      notes: notes,
      status: "scheduled"
    });
  };

  const handleStartOver = () => {
    setStep("coaches");
    setSelectedCoachId(undefined);
    setSelectedDate(undefined);
    setSelectedTimeSlot(undefined);
    setNotes("");
    setAppointmentType("career");
    setConfirmationDetails(null);
  };

  // Format time string for display (24h -> 12h format)
  const formatTimeDisplay = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
  };

  // Get appointment type display name
  const getAppointmentTypeDisplay = (type: string) => {
    switch (type) {
      case "career": return "Career Planning";
      case "resume": return "Resume Review";
      case "interview": return "Interview Preparation";
      case "job": return "Job Search Strategy";
      default: return type.charAt(0).toUpperCase() + type.slice(1);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Career Coach Scheduler</h1>
      </div>

      <Card>
        <CardContent className="p-6">
          {step === "coaches" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">Choose a Career Coach</h2>
                <p className="text-gray-600 mb-6">
                  Select a coach to help guide you through your career journey. Each coach has their own specialties and expertise.
                </p>
              </div>

              {coachesLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="animate-pulse bg-white rounded-lg shadow p-6">
                      <div className="flex items-center space-x-4 mb-4">
                        <div className="rounded-full bg-gray-200 h-12 w-12"></div>
                        <div className="space-y-2">
                          <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                          <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                        </div>
                      </div>
                      <div className="h-20 bg-gray-200 rounded mb-4"></div>
                      <div className="flex flex-wrap gap-2 mb-4">
                        <div className="h-6 bg-gray-200 rounded w-16"></div>
                        <div className="h-6 bg-gray-200 rounded w-20"></div>
                        <div className="h-6 bg-gray-200 rounded w-24"></div>
                      </div>
                      <div className="h-8 bg-gray-200 rounded w-full"></div>
                    </div>
                  ))}
                </div>
              ) : coaches && coaches.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {coaches.map((coach: any) => (
                    <Card key={coach.id} className="overflow-hidden hover:shadow-md transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-center space-x-4 mb-4">
                          <div className="h-12 w-12 bg-[#4A90E2] rounded-full flex items-center justify-center text-white font-bold">
                            HC
                          </div>
                          <div>
                            <h3 className="font-semibold text-[#4A4A4A]">Coach {coach.id}</h3>
                            <div className="text-sm text-gray-500 flex items-center">
                              <StarIcon className="h-3 w-3 text-yellow-500 mr-1" />
                              {coach.rating || 5}/5 Rating
                            </div>
                          </div>
                        </div>
                        
                        <p className="text-gray-600 text-sm mb-4">{coach.bio}</p>
                        
                        <div className="flex flex-wrap gap-2 mb-4">
                          {coach.specialties.map((specialty: string, i: number) => (
                            <Badge key={i} variant="secondary" className="bg-blue-50 text-blue-700 hover:bg-blue-100">
                              {specialty}
                            </Badge>
                          ))}
                        </div>
                        
                        <Button
                          onClick={() => handleCoachSelect(coach.id)}
                          className="w-full bg-[#4A90E2] hover:bg-opacity-90"
                        >
                          Schedule with This Coach
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="h-16 w-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <User className="h-8 w-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-1">No Coaches Available</h3>
                  <p className="text-gray-500">
                    There are currently no career coaches available for scheduling. Please check back later.
                  </p>
                </div>
              )}
            </div>
          )}

          {step === "schedule" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-[#4A4A4A] mb-2">Schedule Your Session</h2>
                <p className="text-gray-600 mb-6">
                  Choose a date and time that works for you. Sessions are typically 60 minutes long.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label className="mb-2 block">Select a Date</Label>
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={handleDateSelect}
                    className="border rounded-md p-4"
                    disabled={(date) => {
                      // Disable past dates and dates more than 3 months in the future
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const threeMonthsFromNow = new Date();
                      threeMonthsFromNow.setMonth(threeMonthsFromNow.getMonth() + 3);
                      return date < today || date > threeMonthsFromNow;
                    }}
                  />
                </div>

                <div>
                  <Label className="mb-2 block">Available Time Slots</Label>
                  
                  {!selectedDate ? (
                    <div className="border rounded-md p-8 text-center bg-gray-50">
                      <CalendarDays className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-gray-500">Please select a date to see available time slots</p>
                    </div>
                  ) : availabilityLoading ? (
                    <div className="border rounded-md p-8 flex items-center justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#4A90E2]"></div>
                    </div>
                  ) : Array.isArray(coachAvailability) && coachAvailability.length > 0 ? (
                    <div className="border rounded-md p-4 grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-80 overflow-y-auto">
                      {coachAvailability.map((time: string, index: number) => (
                        <Button
                          key={index}
                          variant={selectedTimeSlot === time ? "default" : "outline"}
                          className={selectedTimeSlot === time ? "bg-[#4A90E2] text-white" : ""}
                          onClick={() => handleTimeSelect(time)}
                        >
                          <Clock className="h-3 w-3 mr-1" />
                          {formatTimeDisplay(time)}
                        </Button>
                      ))}
                    </div>
                  ) : (
                    <div className="border rounded-md p-8 text-center bg-gray-50">
                      <Clock className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-gray-500">No available time slots for the selected date</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-between mt-8">
                <Button variant="outline" onClick={handleGoBack}>
                  Back to Coaches
                </Button>
                <Button
                  onClick={handleContinueToDetails}
                  className="bg-[#4A90E2] hover:bg-opacity-90"
                  disabled={!selectedDate || !selectedTimeSlot}
                >
                  Continue
                </Button>
              </div>
            </div>
          )}

          {step === "details" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-[#4A4A4A] mb-2">Session Details</h2>
                <p className="text-gray-600 mb-6">
                  Provide some additional details to help your coach prepare for your session.
                </p>
              </div>

              <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 mb-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                  <div>
                    <h3 className="font-medium text-[#4A4A4A]">Appointment Summary</h3>
                    <div className="text-sm text-gray-600 mt-1">
                      {selectedDate && (
                        <div className="flex items-center">
                          <CalendarIcon className="h-4 w-4 mr-1 text-blue-500" />
                          {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                        </div>
                      )}
                      {selectedTimeSlot && (
                        <div className="flex items-center mt-1">
                          <Clock className="h-4 w-4 mr-1 text-blue-500" />
                          {formatTimeDisplay(selectedTimeSlot)} - {formatTimeDisplay(selectedTimeSlot.split(':')[0] + ':' + (parseInt(selectedTimeSlot.split(':')[1]) + 60).toString().padStart(2, '0'))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 md:mt-0">
                    <Badge className="bg-green-100 text-green-800">60 Minute Session</Badge>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="session-type">Session Type</Label>
                  <Select value={appointmentType} onValueChange={setAppointmentType}>
                    <SelectTrigger id="session-type">
                      <SelectValue placeholder="Select session type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="career">Career Planning</SelectItem>
                      <SelectItem value="resume">Resume Review</SelectItem>
                      <SelectItem value="interview">Interview Preparation</SelectItem>
                      <SelectItem value="job">Job Search Strategy</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="notes">Notes for Your Coach</Label>
                  <Textarea
                    id="notes"
                    placeholder="Share what you'd like to discuss, your current challenges, or any specific questions you have..."
                    className="min-h-[120px]"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex justify-between mt-8">
                <Button variant="outline" onClick={handleGoBack}>
                  Back
                </Button>
                <Button
                  onClick={handleScheduleAppointment}
                  className="bg-[#4A90E2] hover:bg-opacity-90"
                  disabled={createAppointment.isPending}
                >
                  {createAppointment.isPending ? (
                    <>
                      <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                      Scheduling...
                    </>
                  ) : (
                    "Schedule Appointment"
                  )}
                </Button>
              </div>
            </div>
          )}

          {step === "confirmation" && confirmationDetails && (
            <div className="space-y-6 text-center">
              <div className="inline-flex items-center justify-center p-4 bg-green-100 rounded-full mb-4">
                <CheckCircle className="h-10 w-10 text-green-600" />
              </div>
              
              <h2 className="text-xl font-semibold text-[#4A4A4A]">Your Appointment is Confirmed!</h2>
              
              <div className="max-w-md mx-auto bg-blue-50 p-6 rounded-lg border border-blue-100">
                <div className="text-left">
                  <div className="flex items-center mb-3">
                    <CalendarDays className="h-5 w-5 text-[#4A90E2] mr-2" />
                    <span className="font-medium">
                      {confirmationDetails.date.toLocaleDateString('en-US', { 
                        weekday: 'long', 
                        month: 'long', 
                        day: 'numeric', 
                        year: 'numeric' 
                      })}
                    </span>
                  </div>
                  
                  <div className="flex items-center mb-3">
                    <Clock className="h-5 w-5 text-[#4A90E2] mr-2" />
                    <span className="font-medium">
                      {formatTimeDisplay(confirmationDetails.time)} - {formatTimeDisplay(confirmationDetails.time.split(':')[0] + ':' + (parseInt(confirmationDetails.time.split(':')[1]) + 60).toString().padStart(2, '0'))}
                    </span>
                  </div>
                  
                  <div className="flex items-center mb-3">
                    <User className="h-5 w-5 text-[#4A90E2] mr-2" />
                    <span className="font-medium">
                      Coach {confirmationDetails.coach?.id}
                    </span>
                  </div>
                  
                  <div className="flex items-center mb-3">
                    <MessageSquare className="h-5 w-5 text-[#4A90E2] mr-2" />
                    <span className="font-medium">
                      {getAppointmentTypeDisplay(confirmationDetails.type)}
                    </span>
                  </div>
                </div>
              </div>
              
              <p className="text-gray-600 mb-6">
                You'll receive a confirmation email with details and instructions for your coaching session.
              </p>
              
              <Button
                onClick={handleStartOver}
                className="bg-[#4A90E2] hover:bg-opacity-90"
              >
                Schedule Another Session
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Helper component for stars (missing from imports)
function Star({ className }: { className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="currentColor" 
      className={className}
    >
      <path fillRule="evenodd" d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.007 5.404.433c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.433 2.082-5.006z" clipRule="evenodd" />
    </svg>
  );
}
