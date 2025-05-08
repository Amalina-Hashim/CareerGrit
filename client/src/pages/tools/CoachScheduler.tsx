import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { 
  CalendarDays, 
  Clock, 
  MessageSquare, 
  CheckCircle, 
  Calendar as CalendarIcon,
  UserRound,
  RefreshCcw,
  ArrowLeft,
  Loader2,
  Info as InfoIcon
} from "lucide-react";

// Define type for appointment objects
interface Appointment {
  id: number;
  userId: number;
  coachId: number;
  startTime: string;
  endTime: string;
  meetingType: string;
  status: string;
  sessionAgenda?: string;
}

export default function CoachScheduler() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState("date"); // Start with date selection
  const [userAppointments, setUserAppointments] = useState<Appointment[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | undefined>(undefined);
  const [notes, setNotes] = useState("");
  const [appointmentType, setAppointmentType] = useState("initial_assessment");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmationDetails, setConfirmationDetails] = useState<{
    date: Date;
    time: string;
    type: string;
    coachName?: string;
    appointmentId?: number;
  } | null>(null);
  
  // Flag to track if we're in "edit" mode for an existing appointment
  const [isEditMode, setIsEditMode] = useState(false);
  
  // Flag to track if we're showing the "schedule another session" interface
  const [showScheduleAnother, setShowScheduleAnother] = useState(false);
  
  console.log("CoachScheduler mounted", { user });
  
  // Effect to check if we're coming from profile assessment with preselected date and time
  useEffect(() => {
    // Check local storage for profile assessment data  
    const userProfileData = window.sessionStorage.getItem('profile_assessment_data');
    
    if (userProfileData) {
      try {
        // Parse the stored data
        const assessmentData = JSON.parse(userProfileData);
        console.log("Found profile assessment data:", assessmentData);
        
        if (assessmentData.preferredDate && assessmentData.preferredTimeSlot) {
          // Set the selected date
          const parsedDate = new Date(assessmentData.preferredDate);
          setSelectedDate(parsedDate);
          
          // Set the selected time slot
          setSelectedTimeSlot(assessmentData.preferredTimeSlot);
          
          // Set any session agenda/notes if available
          if (assessmentData.sessionAgenda) {
            setNotes(assessmentData.sessionAgenda);
          }
          
          // Set appointment type (default to "career" if not provided)
          if (assessmentData.meetingType) {
            setAppointmentType(assessmentData.meetingType);
          }
          
          // Show toast notification
          toast({
            title: "Appointment Details Pre-filled",
            description: "We've pre-filled your appointment details from your profile assessment.",
            variant: "default",
          });
          
          // Remove the data from session storage to avoid reusing it
          window.sessionStorage.removeItem('profile_assessment_data');
          
          // Instead of auto-submitting, just pre-fill the form fields
          // and let the user confirm by clicking the button
          if (user && parsedDate && assessmentData.preferredTimeSlot) {
            // Pre-fill form values for user to review
            setSelectedDate(parsedDate);
            setSelectedTimeSlot(assessmentData.preferredTimeSlot);
            setAppointmentType(assessmentData.meetingType || "initial_assessment");
            setNotes(assessmentData.sessionAgenda || "");
            
            // Move to the details confirmation step instead of auto-submitting
            setStep("details");
            
            toast({
              title: "Please Confirm Your Appointment",
              description: "Review your appointment details and click 'Schedule Appointment' to confirm.",
              variant: "default",
            });
          } else {
            // If data is incomplete, just go to details step for manual completion
            setStep("details");
          }
        }
      } catch (error) {
        console.error("Error parsing profile assessment data:", error);
      }
    }
  }, [toast, user, queryClient]);
  
  // Fetch all user appointments
  const { data: fetchedAppointments, isLoading: appointmentsLoading } = useQuery({
    queryKey: ["/api/users", user?.id, "appointments"],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return [];
      try {
        const appointments = await apiRequest({
          method: "GET",
          url: `/api/users/${user.id}/appointments`
        });
        
        // Sort appointments by date (most recent first)
        return appointments.sort((a: Appointment, b: Appointment) => {
          return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
        });
      } catch (error) {
        console.error("Error fetching user appointments:", error);
        return [];
      }
    }
  });
  
  // Update userAppointments when fetchedAppointments changes
  useEffect(() => {
    if (fetchedAppointments) {
      setUserAppointments(fetchedAppointments);
    }
  }, [fetchedAppointments]);
  

  
  // Fetch available time slots for the selected date
  const { data: availableTimeSlots, isLoading: timeSlotsLoading, refetch: refetchTimeSlots } = useQuery({
    queryKey: ["/api/available-time-slots", selectedDate ? selectedDate.toISOString().split("T")[0] : null],
    enabled: !!selectedDate,
    queryFn: async () => {
      if (!selectedDate) return { date: "", timeSlots: [] };
      
      const dateString = selectedDate.toISOString().split("T")[0];
      
      // Get local timezone offset in minutes
      const timezoneOffsetMinutes = new Date().getTimezoneOffset();
      
      // Get current client-side hour in 24-hour format
      const currentClientHour = new Date().getHours();
      
      console.log("Fetching available time slots for date:", dateString, 
                  "Local timezone offset (minutes):", timezoneOffsetMinutes,
                  "Current local hour:", currentClientHour);
      
      try {
        return await apiRequest({
          method: "GET",
          url: `/api/available-time-slots?date=${dateString}&tzOffset=${timezoneOffsetMinutes}&clientHour=${currentClientHour}`
        });
      } catch (error) {
        console.error("Error fetching available time slots:", error);
        throw error;
      }
    }
  });

  const handleDateSelect = (date: Date | undefined) => {
    setSelectedDate(date);
    setSelectedTimeSlot(undefined);
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTimeSlot(time);
  };
  
  const handleStartOver = () => {
    setStep("date");
    setSelectedDate(new Date());
    setSelectedTimeSlot(undefined);
    setNotes("");
    setAppointmentType("initial_assessment");
    setIsEditMode(false);
    setConfirmationDetails(null);
  };

  const handleCancelAppointment = (appointmentId?: number) => {
    if (!appointmentId || !confirm("Are you sure you want to cancel this appointment?")) {
      return;
    }
    
    apiRequest({
      method: "DELETE",
      url: `/api/appointments/${appointmentId}`
    })
      .then(() => {
        toast({
          title: "Appointment Cancelled",
          description: "Your appointment has been cancelled successfully.",
          variant: "default",
        });
        
        // Invalidate queries to refresh data
        queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
        queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "appointments"] });
        
        // Reset to the initial state
        handleStartOver();
      })
      .catch(error => {
        console.error("Error cancelling appointment:", error);
        toast({
          title: "Cancellation Failed",
          description: "We couldn't cancel your appointment. Please try again.",
          variant: "destructive",
        });
      });
  };

  const handleGoBack = () => {
    if (step === "details") {
      setStep("date");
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
    if (!user || !selectedDate || !selectedTimeSlot) {
      toast({
        title: "Missing Information",
        description: "Please select a date and time for your appointment.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    // Parse the time slot (format: "HH:MM")
    const [hours, minutes] = selectedTimeSlot.split(":").map(Number);
    
    // Create start time
    const startTime = new Date(selectedDate);
    startTime.setHours(hours, minutes, 0, 0);
    
    // Create end time (1 hour later)
    const endTime = new Date(startTime);
    endTime.setHours(endTime.getHours() + 1);

    // Prepare appointment data
    const appointmentData = {
      userId: user.id,
      preferredDate: selectedDate.toISOString(),
      sessionAgenda: notes,
      meetingType: appointmentType
    };

    // Check if we're in edit mode
    if (isEditMode && confirmationDetails?.appointmentId) {
      console.log("Updating appointment with ID:", confirmationDetails.appointmentId);
      
      // Parse the time slot for the update
      const [hours, minutes] = selectedTimeSlot.split(":").map(Number);
      
      // Create start time as ISO string
      const startTime = new Date(selectedDate);
      startTime.setHours(hours, minutes, 0, 0);
      
      // Create end time (1 hour later)
      const endTime = new Date(startTime);
      endTime.setHours(endTime.getHours() + 1);
      
      // Create a simplified update data object with only the fields that need to change
      // This avoids potential validation issues on the backend
      const updateData = {
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        meetingType: appointmentType,
        sessionAgenda: notes
      };
      
      console.log("Sending update data:", updateData);
      
      // Update an existing appointment
      apiRequest({
        method: "PUT",
        url: `/api/appointments/${confirmationDetails.appointmentId}`,
        body: updateData
      })
        .then(updatedAppointment => {
          console.log("Appointment updated successfully:", updatedAppointment);
          
          // Success - update confirmation details
          setConfirmationDetails({
            date: selectedDate,
            time: selectedTimeSlot,
            type: appointmentType,
            coachName: confirmationDetails.coachName,
            appointmentId: confirmationDetails.appointmentId
          });
          
          toast({
            title: "Appointment Updated",
            description: "Your coaching session has been rescheduled successfully.",
            variant: "default",
          });
          
          // Move to confirmation step
          setStep("confirmation");
          
          // Reset edit mode
          setIsEditMode(false);
          
          // Invalidate queries to refresh data
          queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
          queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "appointments"] });
          setIsSubmitting(false);
        })
        .catch(error => {
          console.error("Error updating appointment:", error);
          toast({
            title: "Update Failed",
            description: "We couldn't update your appointment. Please try again.",
            variant: "destructive",
          });
          setIsSubmitting(false);
        });
    } else {
      // Store confirmation details without coach (will be assigned by round-robin)
      setConfirmationDetails({
        date: selectedDate,
        time: selectedTimeSlot,
        type: appointmentType
      });

      // Schedule a new appointment
      apiRequest({
        method: "POST",
        url: "/api/schedule/appointment",
        body: appointmentData
      })
        .then(appointment => {
          // Success - get the coach name and appointment ID if available
          if (appointment) {
            // Make sure we update the confirmation details with all required fields
            // Using the new object pattern to ensure we have all fields needed
            setConfirmationDetails({
              date: selectedDate,
              time: selectedTimeSlot,
              type: appointmentType,
              coachName: appointment.coachId ? `Coach ${appointment.coachId}` : "Auto-assigned coach",
              appointmentId: appointment.id
            });
          }
          
          // Show success message
          toast({
            title: showScheduleAnother ? "Additional Session Scheduled" : "Appointment Scheduled",
            description: "Your coaching session has been scheduled successfully with our next available coach.",
            variant: "default",
          });
          
          // Move to confirmation step
          setStep("confirmation");
          
          // Reset the schedule another flag
          setShowScheduleAnother(false);
          
          // Invalidate queries to refresh data
          queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
          queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "appointments"] });
          setIsSubmitting(false);
        })
        .catch(error => {
          console.error("Error scheduling appointment:", error);
          toast({
            title: "Scheduling Failed",
            description: "We couldn't schedule your appointment. Please try a different time or date.",
            variant: "destructive",
          });
          setIsSubmitting(false);
        });
    }
  };

  // Render the user interface with appointment scheduling steps
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Schedule a Career Coach Session</h1>
      
      {/* Existing appointments section */}
      {userAppointments.length > 0 && (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Your Coaching Sessions</CardTitle>
            <CardDescription>
              View your upcoming and past coaching sessions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {userAppointments.map(appointment => {
                const startTime = new Date(appointment.startTime);
                const formattedDate = format(startTime, "MMMM d, yyyy");
                const formattedTime = format(startTime, "h:mm a");
                
                return (
                  <div key={appointment.id} className="flex flex-col md:flex-row md:items-center gap-4 p-4 border rounded-lg bg-white">
                    <div className="flex-1">
                      <div className="flex items-center mb-2">
                        <CalendarDays className="h-5 w-5 mr-2 text-blue-500" />
                        <span className="font-medium">{formattedDate}</span>
                      </div>
                      <div className="flex items-center mb-2">
                        <Clock className="h-5 w-5 mr-2 text-blue-500" />
                        <span>{formattedTime}</span>
                      </div>
                      <div className="flex items-center">
                        <UserRound className="h-5 w-5 mr-2 text-blue-500" />
                        <span>Coach {appointment.coachId}</span>
                      </div>
                      {appointment.sessionAgenda && (
                        <div className="flex items-start mt-2">
                          <MessageSquare className="h-5 w-5 mr-2 text-blue-500 mt-1" />
                          <span className="text-gray-600 text-sm">{appointment.sessionAgenda}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col md:items-end gap-2">
                      <Badge variant={appointment.status === "confirmed" ? "default" : "outline"}>
                        {appointment.status === "confirmed" ? "Confirmed" : appointment.status}
                      </Badge>
                      <span className="text-sm">{appointment.meetingType.replace("_", " ")}</span>
                      
                      {new Date(appointment.startTime) > new Date() && (
                        <div className="flex gap-2 mt-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => {
                              // Set the edit mode with this appointment's details
                              setIsEditMode(true);
                              setSelectedDate(new Date(appointment.startTime));
                              setSelectedTimeSlot(format(new Date(appointment.startTime), "HH:mm"));
                              setAppointmentType(appointment.meetingType);
                              setNotes(appointment.sessionAgenda || "");
                              setConfirmationDetails({
                                date: new Date(appointment.startTime),
                                time: format(new Date(appointment.startTime), "HH:mm"),
                                type: appointment.meetingType,
                                coachName: `Coach ${appointment.coachId}`,
                                appointmentId: appointment.id
                              });
                              // Go to date selection step
                              setStep("date");
                            }}
                          >
                            <RefreshCcw className="h-4 w-4 mr-1" />
                            Reschedule
                          </Button>
                          <Button 
                            variant="destructive" 
                            size="sm"
                            onClick={() => {
                              // Handle cancellation logic here
                              if (confirm("Are you sure you want to cancel this appointment?")) {
                                console.log("Cancelling appointment", appointment.id);
                                apiRequest({
                                  method: "DELETE",
                                  url: `/api/appointments/${appointment.id}`
                                })
                                  .then(() => {
                                    toast({
                                      title: "Appointment Cancelled",
                                      description: "Your appointment has been cancelled successfully.",
                                      variant: "default",
                                    });
                                    
                                    // Invalidate queries to refresh data
                                    queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
                                    queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "appointments"] });
                                  })
                                  .catch(error => {
                                    console.error("Error cancelling appointment:", error);
                                    toast({
                                      title: "Cancellation Failed",
                                      description: "We couldn't cancel your appointment. Please try again.",
                                      variant: "destructive",
                                    });
                                  });
                              }
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Schedule a new appointment */}
      <Card>
        <CardHeader>
          <CardTitle>
            {isEditMode 
              ? "Reschedule Your Coaching Session" 
              : showScheduleAnother 
                ? "Schedule Another Session" 
                : "Book a Career Coaching Session"}
          </CardTitle>
          <CardDescription>
            {isEditMode 
              ? "Update your appointment details below" 
              : "Select your preferred date and time to talk with one of our coaches"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === "date" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <Label className="block mb-4 font-medium">1. Select a Date</Label>
                  <div className="border rounded-md p-4 bg-white">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={handleDateSelect}
                      className="rounded-md"
                      disabled={(date) => {
                        // Disable past dates, Sundays, and dates more than 30 days in the future
                        const today = new Date();
                        today.setHours(0, 0, 0, 0); // Set to beginning of day
                        
                        const maxDate = new Date();
                        maxDate.setDate(maxDate.getDate() + 30); // Max 30 days in future
                        
                        // Disable dates in the past, Sundays (0), and dates too far in the future
                        return (
                          date < today || 
                          date.getDay() === 0 || 
                          date > maxDate
                        );
                      }}
                    />
                  </div>
                </div>
                
                {selectedDate && (
                  <div>
                    <Label className="block mb-4 font-medium">2. Select a Time Slot</Label>
                    {timeSlotsLoading ? (
                      <div className="h-[300px] flex items-center justify-center border rounded-md">
                        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
                      </div>
                    ) : availableTimeSlots?.timeSlots && availableTimeSlots.timeSlots.length > 0 ? (
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2 border rounded-md p-4 bg-white">
                        {availableTimeSlots.timeSlots.map((timeSlot: string) => (
                          <Button
                            key={timeSlot}
                            variant={selectedTimeSlot === timeSlot ? "default" : "outline"}
                            className="w-full"
                            onClick={() => handleTimeSelect(timeSlot)}
                          >
                            {timeSlot}
                          </Button>
                        ))}
                      </div>
                    ) : (
                      <div className="h-[300px] flex flex-col items-center justify-center border rounded-md p-6 text-center">
                        <CalendarIcon className="h-12 w-12 text-gray-400 mb-4" />
                        <p className="text-lg font-medium mb-2">No Available Slots</p>
                        <p className="text-gray-600 mb-4">Please select a different date or check back later.</p>
                        <Button onClick={() => refetchTimeSlots()}>
                          <RefreshCcw className="h-4 w-4 mr-2" />
                          Refresh
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              <div className="flex justify-end">
                <Button 
                  disabled={!selectedDate || !selectedTimeSlot}
                  onClick={handleContinueToDetails}
                >
                  Continue
                </Button>
              </div>
            </div>
          )}
          
          {step === "details" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <Label className="block mb-4 font-medium">Appointment Details</Label>
                  <div className="space-y-4 border rounded-md p-4 bg-white">
                    <div className="flex items-center">
                      <CalendarDays className="h-5 w-5 mr-2 text-blue-500" />
                      <span className="font-medium">
                        {selectedDate ? format(selectedDate, "MMMM d, yyyy") : "No date selected"}
                      </span>
                    </div>
                    <div className="flex items-center">
                      <Clock className="h-5 w-5 mr-2 text-blue-500" />
                      <span>{selectedTimeSlot || "No time selected"}</span>
                    </div>
                    <Button variant="outline" size="sm" onClick={handleGoBack}>
                      <ArrowLeft className="h-4 w-4 mr-1" />
                      Change Date/Time
                    </Button>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <Label className="block mb-2" htmlFor="sessionType">Session Type</Label>
                    <Select value={appointmentType} onValueChange={setAppointmentType}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a session type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="initial_assessment">Initial Career Assessment</SelectItem>
                        <SelectItem value="resume_review">Resume Review</SelectItem>
                        <SelectItem value="interview_prep">Interview Preparation</SelectItem>
                        <SelectItem value="job_search">Job Search Strategy</SelectItem>
                        <SelectItem value="general">General Career Guidance</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label className="block mb-2" htmlFor="notes">Session Agenda/Notes</Label>
                    <Textarea
                      id="notes"
                      placeholder="What would you like to discuss in this session?"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="min-h-[100px]"
                    />
                    <p className="text-sm text-gray-600 mt-1">
                      Providing details helps your coach prepare for the session
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="flex flex-wrap gap-4 justify-end">
                <Button variant="outline" onClick={handleGoBack}>
                  Back
                </Button>
                <Button 
                  onClick={handleScheduleAppointment}
                  disabled={isSubmitting}
                >
                  {isSubmitting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {isEditMode ? "Update Appointment" : "Schedule Appointment"}
                </Button>
              </div>
            </div>
          )}
          
          {step === "confirmation" && confirmationDetails && (
            <div className="space-y-8">
              <div className="flex items-center justify-center">
                <div className="bg-green-100 text-green-600 rounded-full p-3 mb-4">
                  <CheckCircle className="h-12 w-12" />
                </div>
              </div>
              
              <div className="text-center">
                <h3 className="text-xl font-bold mb-2">
                  {isEditMode ? "Appointment Updated" : "Appointment Confirmed"}
                </h3>
                <p className="text-gray-600">
                  {isEditMode
                    ? "Your coaching session has been rescheduled successfully."
                    : "Your coaching session has been scheduled successfully."}
                </p>
              </div>
              
              <div className="bg-white border rounded-lg p-6 space-y-4 max-w-md mx-auto">
                <div className="flex items-center">
                  <CalendarDays className="h-5 w-5 mr-3 text-blue-500" />
                  <span>
                    <strong>Date:</strong> {format(confirmationDetails.date, "MMMM d, yyyy")}
                  </span>
                </div>
                <div className="flex items-center">
                  <Clock className="h-5 w-5 mr-3 text-blue-500" />
                  <span>
                    <strong>Time:</strong> {confirmationDetails.time}
                  </span>
                </div>
                <div className="flex items-center">
                  <UserRound className="h-5 w-5 mr-3 text-blue-500" />
                  <span>
                    <strong>Coach:</strong> {confirmationDetails.coachName || "To be assigned"}
                  </span>
                </div>
                <div className="flex items-center">
                  <MessageSquare className="h-5 w-5 mr-3 text-blue-500" />
                  <span>
                    <strong>Session Type:</strong> {confirmationDetails.type.replace('_', ' ')}
                  </span>
                </div>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 max-w-md mx-auto">
                <div className="flex">
                  <InfoIcon className="h-5 w-5 text-blue-500 mr-2 mt-0.5" />
                  <div>
                    <p className="text-sm text-blue-700">
                      You'll receive an email confirmation with meeting details. 
                      Your coach will contact you before the meeting to confirm and share any preparation materials.
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="flex flex-wrap gap-4 justify-center">
                <Button 
                  variant="outline" 
                  onClick={() => confirmationDetails.appointmentId && handleCancelAppointment(confirmationDetails.appointmentId)}
                >
                  Cancel Appointment
                </Button>
                <Button variant="outline" onClick={handleStartOver}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}