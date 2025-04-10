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
          
          // Auto-submit the appointment after a short delay to allow state updates
          setTimeout(() => {
            if (user && parsedDate && assessmentData.preferredTimeSlot) {
              // Prepare appointment data
              const appointmentData = {
                userId: user.id,
                preferredDate: parsedDate.toISOString(),
                sessionAgenda: assessmentData.sessionAgenda || "",
                meetingType: assessmentData.meetingType || "initial_assessment"
              };
              
              // Set submitting state
              setIsSubmitting(true);
              
              // Store confirmation details temporarily
              setConfirmationDetails({
                date: parsedDate,
                time: assessmentData.preferredTimeSlot,
                type: assessmentData.meetingType || "initial_assessment"
              });
              
              // Show loading state immediately since we know we'll be auto-scheduling
              setStep("confirmation");
              setConfirmationDetails({
                date: parsedDate,
                time: assessmentData.preferredTimeSlot,
                type: assessmentData.meetingType || "initial_assessment"
              });
              
              // Auto-schedule the appointment
              apiRequest({
                method: "POST",
                url: "/api/schedule/appointment",
                body: appointmentData
              })
                .then(appointment => {
                  // Success - update confirmation details with appointment ID and coach
                  if (appointment) {
                    setConfirmationDetails({
                      date: parsedDate,
                      time: assessmentData.preferredTimeSlot,
                      type: assessmentData.meetingType || "initial_assessment",
                      coachName: appointment.coachId ? `Coach ${appointment.coachId}` : "Auto-assigned coach",
                      appointmentId: appointment.id
                    });
                    
                    // Show success toast
                    toast({
                      title: "Appointment Scheduled",
                      description: "Your coaching session has been scheduled successfully with our next available coach.",
                      variant: "default",
                    });
                    
                    // Invalidate queries
                    queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
                    queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "appointments"] });
                  }
                })
                .catch(error => {
                  console.error("Error auto-scheduling appointment:", error);
                  // Fall back to manual scheduling if auto-scheduling fails
                  setStep("details");
                  toast({
                    title: "Auto-scheduling Failed",
                    description: "Please review your appointment details and click 'Schedule Appointment' to confirm.",
                    variant: "destructive",
                  });
                })
                .finally(() => {
                  setIsSubmitting(false);
                });
            } else {
              // If data is incomplete, just go to details step for manual completion
              setStep("details");
            }
          }, 500);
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
      console.log("Fetching available time slots for date:", dateString);
      
      try {
        return await apiRequest({
          method: "GET",
          url: `/api/available-time-slots?date=${dateString}`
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

  const handleStartOver = () => {
    setStep("date");
    setSelectedDate(new Date());
    setSelectedTimeSlot(undefined);
    setNotes("");
    setAppointmentType("initial_assessment");
    setConfirmationDetails(null);
    setIsEditMode(false);
    setShowScheduleAnother(false);
  };
  
  const handleCancelAppointment = (specificAppointmentId?: number | React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    // Determine if this is an event or an appointment ID
    if (typeof specificAppointmentId !== 'number') {
      specificAppointmentId = undefined; // Reset to undefined for React event
    }
    const appointmentId = specificAppointmentId || confirmationDetails?.appointmentId;
    
    if (!appointmentId) {
      toast({
        title: "Error",
        description: "Cannot cancel appointment without an ID.",
        variant: "destructive",
      });
      return;
    }
    
    // Set submitting state to show loading indicator
    setIsSubmitting(true);
    
    console.log("API Request: DELETE /api/appointments/" + appointmentId, null);
    
    // Call the API to cancel the appointment
    apiRequest({
      method: "DELETE",
      url: `/api/appointments/${appointmentId}`,
    })
      .then(() => {
        console.log("API Response: 200 OK");
        
        toast({
          title: "Appointment Cancelled",
          description: "Your coaching session has been cancelled successfully.",
          variant: "default",
        });
        
        // Clear the confirmation details BEFORE refreshing data
        setConfirmationDetails(null);
        
        // Manually fetch updated appointments list
        if (user?.id) {
          console.log("API Request: GET /api/users/" + user.id + "/appointments", null);
          apiRequest({
            method: "GET",
            url: `/api/users/${user.id}/appointments`
          })
            .then(appointments => {
              console.log("API Response: 200 OK");
              
              // Sort appointments by date (most recent first)
              const sortedAppointments = appointments.sort((a: Appointment, b: Appointment) => {
                return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
              });
              
              // Update appointments list
              setUserAppointments(sortedAppointments);
              
              // Invalidate queries to refresh data elsewhere in the app
              queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
              queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "appointments"] });
            })
            .catch(error => {
              console.error("Error fetching updated appointments:", error);
            });
        }
        
        // Reset the form state completely
        setStep("date");
        setSelectedDate(new Date());
        setSelectedTimeSlot(undefined);
        setNotes("");
        setAppointmentType("initial_assessment");
        setIsEditMode(false);
        setShowScheduleAnother(false);
      })
      .catch(error => {
        console.error("Error cancelling appointment:", error);
        toast({
          title: "Cancellation Failed",
          description: "We couldn't cancel your appointment. Please try again later.",
          variant: "destructive",
        });
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  };
  
  const handleEditAppointment = () => {
    if (confirmationDetails) {
      // Set the values from the confirmed appointment
      setSelectedDate(confirmationDetails.date);
      setSelectedTimeSlot(confirmationDetails.time);
      setAppointmentType(confirmationDetails.type);
      
      // Set edit mode flag
      setIsEditMode(true);
      
      // Allow users to change the date by going back to date selection
      setStep("date");
      
      // Show a toast providing guidance
      toast({
        title: "Edit Appointment",
        description: "You can change the date, time, session type, or add notes. Click 'Continue' when ready.",
        variant: "default",
      });
    }
  };
  
  const handleScheduleAnother = () => {
    // Start a brand new appointment without affecting the current one
    // Save the previous appointment ID and details in session storage if needed
    if (confirmationDetails?.appointmentId) {
      try {
        // Store scheduled appointment IDs in session storage so they can be displayed in a list
        const existingIds = JSON.parse(sessionStorage.getItem('scheduled_appointment_ids') || '[]');
        if (!existingIds.includes(confirmationDetails.appointmentId)) {
          existingIds.push(confirmationDetails.appointmentId);
          sessionStorage.setItem('scheduled_appointment_ids', JSON.stringify(existingIds));
        }
      } catch (error) {
        console.error("Error storing appointment ID:", error);
      }
    }
    
    // Reset the form for a completely new appointment
    setSelectedDate(new Date());
    setSelectedTimeSlot(undefined);
    setNotes("");
    setAppointmentType("initial_assessment");
    setConfirmationDetails(null);  // Important: clear this to start fresh
    
    // Set the flag to show we're scheduling another session
    setShowScheduleAnother(true);
    
    // Go to the date selection step
    setStep("date");
    
    toast({
      title: "Schedule Additional Session",
      description: "Your previous appointment is saved. You can now schedule another session.",
      variant: "default",
    });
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
      case "initial_assessment": return "Initial Assessment";
      case "resume_review": return "Resume Review";
      case "interview_prep": return "Interview Preparation";
      case "job_search": return "Job Search Strategy";
      case "general": return "General Coaching";
      // Keep legacy support for old appointment types in existing data
      case "career": return "Career Planning";
      case "resume": return "Resume Review";
      case "interview": return "Interview Preparation";
      case "job": return "Job Search Strategy";
      default: return type.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Career Coach Scheduler</h1>
        
        {showScheduleAnother && (
          <div className="mt-2 md:mt-0 text-sm text-blue-600">
            <InfoIcon className="h-4 w-4 inline-block mr-1" />
            Your previous appointment is still active
          </div>
        )}
      </div>

      {userAppointments && userAppointments.length > 0 && (
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center">
              <CalendarDays className="h-5 w-5 mr-2 text-blue-500" />
              Your Coaching Sessions
            </CardTitle>
            <CardDescription>
              You have {userAppointments.length} scheduled coaching {userAppointments.length === 1 ? 'session' : 'sessions'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {userAppointments.map((appointment: Appointment) => (
                <div key={appointment.id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-3 border rounded-md bg-blue-50 border-blue-100">
                  <div className="flex-1">
                    <div className="font-medium text-[#4A4A4A]">
                      {getAppointmentTypeDisplay(appointment.meetingType)}
                    </div>
                    <div className="text-sm text-gray-600 mt-1 flex items-center">
                      <CalendarIcon className="h-3.5 w-3.5 mr-1 text-blue-500" />
                      {new Date(appointment.startTime).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                      <Clock className="h-3.5 w-3.5 mx-1 ml-2 text-blue-500" />
                      {new Date(appointment.startTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                    </div>
                    {appointment.sessionAgenda && (
                      <div className="text-sm text-gray-600 mt-1">
                        <span className="font-medium">Notes:</span> {appointment.sessionAgenda.substring(0, 50)}{appointment.sessionAgenda.length > 50 ? '...' : ''}
                      </div>
                    )}
                  </div>
                  <div className="mt-2 sm:mt-0 flex gap-2">
                    <Badge className="bg-blue-100 text-blue-800 border-blue-200">
                      {appointment.coachId ? `Coach ${appointment.coachId}` : "Auto-assigned"}
                    </Badge>
                    <Button 
                      variant="destructive" 
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => {
                        // Set up cancel for this appointment
                        setConfirmationDetails({
                          date: new Date(appointment.startTime),
                          time: `${String(new Date(appointment.startTime).getHours()).padStart(2, '0')}:${String(new Date(appointment.startTime).getMinutes()).padStart(2, '0')}`,
                          type: appointment.meetingType,
                          coachName: appointment.coachId ? `Coach ${appointment.coachId}` : "Auto-assigned coach",
                          appointmentId: appointment.id
                        });
                        
                        // Cancel this specific appointment by ID
                        // Using a function that doesn't expect a React event
                        (() => {
                          setIsSubmitting(true);
                          apiRequest({
                            method: "DELETE",
                            url: `/api/appointments/${appointment.id}`,
                          })
                            .then(() => {
                              toast({
                                title: "Appointment Cancelled",
                                description: "Your coaching session has been cancelled successfully.",
                                variant: "default",
                              });
                              // Refresh appointment list
                              queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
                              queryClient.invalidateQueries({ queryKey: ["/api/users", user?.id, "appointments"] });
                              setIsSubmitting(false);
                            })
                            .catch(error => {
                              console.error("Error cancelling appointment:", error);
                              toast({
                                title: "Cancellation Failed",
                                description: "We couldn't cancel your appointment. Please try again later.",
                                variant: "destructive",
                              });
                              setIsSubmitting(false);
                            });
                        })();
                      }}
                    >
                      Cancel
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => {
                        // Set up edit mode for this appointment
                        console.log("Edit appointment clicked:", appointment);
                        
                        // Create a proper Date object from the string timestamp
                        const startTime = new Date(appointment.startTime);
                        console.log("Start time parsed:", startTime);
                        
                        // Format the time slot as "HH:MM"
                        const timeSlot = `${String(startTime.getHours()).padStart(2, '0')}:${String(startTime.getMinutes()).padStart(2, '0')}`;
                        console.log("Time slot formatted:", timeSlot);
                        
                        // Set all the required state
                        setSelectedDate(startTime);
                        setSelectedTimeSlot(timeSlot);
                        setAppointmentType(appointment.meetingType);
                        setNotes(appointment.sessionAgenda || "");
                        
                        // Store the appointment details in the confirmation object for reference
                        setConfirmationDetails({
                          date: startTime,
                          time: timeSlot,
                          type: appointment.meetingType,
                          coachName: appointment.coachId ? `Coach ${appointment.coachId}` : "Auto-assigned coach",
                          appointmentId: appointment.id
                        });
                        
                        // Set edit mode flag and navigate to date selection first
                        setIsEditMode(true);
                        setStep("date");
                        
                        // Show a toast to confirm edit mode
                        toast({
                          title: "Edit Mode",
                          description: "You can change the date, time, session type, or add notes. Select a date to continue.",
                          variant: "default",
                        });
                        
                        // Auto-scroll to the calendar section after a brief delay to allow state update
                        setTimeout(() => {
                          const schedulerCard = document.getElementById('scheduler-card');
                          if (schedulerCard) {
                            schedulerCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }
                        }, 100);
                      }}
                    >
                      Edit
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="default" onClick={handleStartOver} className="bg-[#4A90E2]">
                Schedule New Session
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card id="scheduler-card">
        <CardHeader>
          <CardTitle>
            {isEditMode ? "Edit Coaching Session" : 
             showScheduleAnother ? "Schedule Another Coaching Session" : 
             "Schedule a Coaching Session"}
          </CardTitle>
          <CardDescription>
            {isEditMode ? 
              "Update your coaching session details below." : 
              "Our career coaches are ready to help you succeed. Select a date and time for your session and we'll connect you with the next available coach."}
          </CardDescription>
        </CardHeader>
        
        <CardContent className="p-6">
          {step === "date" && (
            <div className="space-y-6">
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
                  ) : timeSlotsLoading ? (
                    <div className="border rounded-md p-8 flex items-center justify-center">
                      <Loader2 className="h-8 w-8 text-gray-400 animate-spin" />
                    </div>
                  ) : availableTimeSlots?.timeSlots?.length > 0 ? (
                    <div className="border rounded-md p-4 grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-80 overflow-y-auto">
                      {availableTimeSlots.timeSlots.map((time: string, index: number) => (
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
                      <Button 
                        variant="outline" 
                        className="mt-4"
                        onClick={() => refetchTimeSlots()}
                      >
                        <RefreshCcw className="h-4 w-4 mr-2" />
                        Refresh
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end mt-8">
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
            <div id="appointment-details-section" className="space-y-6">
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
                      <SelectItem value="initial_assessment">Initial Assessment</SelectItem>
                      <SelectItem value="resume_review">Resume Review</SelectItem>
                      <SelectItem value="interview_prep">Interview Preparation</SelectItem>
                      <SelectItem value="job_search">Job Search Strategy</SelectItem>
                      <SelectItem value="general">General Coaching</SelectItem>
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
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
                <Button
                  onClick={handleScheduleAppointment}
                  className="bg-[#4A90E2] hover:bg-opacity-90"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {isEditMode ? "Updating..." : "Scheduling..."}
                    </>
                  ) : (
                    isEditMode ? "Update Appointment" : 
                    showScheduleAnother ? "Schedule Additional Session" : 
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
                      {formatTimeDisplay(confirmationDetails.time)}
                    </span>
                  </div>
                  
                  <div className="flex items-center mb-3">
                    <MessageSquare className="h-5 w-5 text-[#4A90E2] mr-2" />
                    <span className="font-medium">
                      {getAppointmentTypeDisplay(confirmationDetails.type)}
                    </span>
                  </div>
                  
                  <div className="flex items-center">
                    <UserRound className="h-5 w-5 text-[#4A90E2] mr-2" />
                    <span className="font-medium">
                      {confirmationDetails.coachName || "Auto-assigned coach"}
                    </span>
                  </div>
                </div>
              </div>
              
              <p className="text-gray-600 mt-2">
                You'll receive an email notification with these details. Your coach will be prepared to discuss your career needs.
              </p>
              
              <div className="flex flex-wrap justify-center gap-3 mt-6">
                <Button
                  variant="destructive"
                  onClick={() => handleCancelAppointment()}
                  disabled={isSubmitting}
                  className="flex-1 min-w-[120px] max-w-[200px]"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : null}
                  Cancel Session
                </Button>
                
                <Button
                  variant="outline"
                  onClick={handleEditAppointment}
                  className="flex-1 min-w-[120px] max-w-[200px]"
                >
                  Edit Details
                </Button>

                <Button
                  variant="default"
                  onClick={handleScheduleAnother}
                  className="w-full mt-3 bg-[#4A90E2]"
                >
                  Schedule Another Session
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}