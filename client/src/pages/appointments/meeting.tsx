import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { CoachingVideoCall } from "@/components/coaching/CoachingVideoCall";
import { useAuth } from "@/lib/auth";
import { apiRequest } from "@/lib/queryClient";
import useFirstThemePaint from "@/hooks/use-first-theme-paint";

export default function AppointmentMeeting() {
  const { id } = useParams();
  const appointmentId = id ? parseInt(id) : null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointment, setAppointment] = useState<any>(null);
  const [meetingData, setMeetingData] = useState<{
    isAccessible: boolean;
    meetingLink: string;
  } | null>(null);
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const waited = useFirstThemePaint(); // Wait for the theme to be painted to avoid flickering

  useEffect(() => {
    async function fetchAppointmentData() {
      if (!appointmentId || !user) return;

      try {
        // First get appointment details
        const appointmentResponse = await apiRequest({
          method: 'GET', 
          url: `/api/appointments/${appointmentId}`
        });

        if (!appointmentResponse.ok) {
          const errorData = await appointmentResponse.json();
          throw new Error(errorData.message || 'Failed to fetch appointment');
        }

        const appointmentData = await appointmentResponse.json();
        setAppointment(appointmentData);

        // Then check if meeting is accessible
        const meetingResponse = await apiRequest({
          method: 'GET', 
          url: `/api/appointments/${appointmentId}/meeting-status`
        });

        if (!meetingResponse.ok) {
          const errorData = await meetingResponse.json();
          throw new Error(errorData.message || 'Failed to check meeting status');
        }

        const meetingStatusData = await meetingResponse.json();
        setMeetingData(meetingStatusData);

        if (!meetingStatusData.isAccessible) {
          setError('This meeting is not currently accessible. Please check back closer to the scheduled time.');
        }
      } catch (error: any) {
        console.error('Error fetching appointment data:', error);
        setError(error.message || 'Failed to load meeting');
      } finally {
        setLoading(false);
      }
    }

    fetchAppointmentData();
  }, [appointmentId, user]);

  const handleBackToAppointments = () => {
    navigate('/dashboard');
  };

  const handleClose = () => {
    navigate('/dashboard');
  };

  if (!waited) {
    return null;
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Authentication Required</h1>
          <p className="mb-4">Please log in to access this meeting.</p>
          <Button onClick={() => navigate('/login')}>Log In</Button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-lg">Loading meeting details...</p>
      </div>
    );
  }

  if (error || !meetingData?.isAccessible) {
    return (
      <div className="container max-w-4xl mx-auto p-4">
        <div className="mb-6">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleBackToAppointments}
            className="flex items-center"
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to Appointments
          </Button>
        </div>
        
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <h1 className="text-2xl font-bold text-red-700 mb-4">Meeting Not Available</h1>
          <p className="text-red-600 mb-6">
            {error || 'This meeting is not currently accessible. Please check back closer to the scheduled time.'}
          </p>
          <Button onClick={handleBackToAppointments}>Return to Dashboard</Button>
        </div>
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="container max-w-4xl mx-auto p-4">
        <div className="mb-6">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleBackToAppointments}
            className="flex items-center"
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to Appointments
          </Button>
        </div>
        
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-center">
          <h1 className="text-2xl font-bold text-amber-700 mb-4">Appointment Not Found</h1>
          <p className="text-amber-600 mb-6">
            The appointment details could not be loaded. Please try again or contact support.
          </p>
          <Button onClick={handleBackToAppointments}>Return to Dashboard</Button>
        </div>
      </div>
    );
  }

  // Format meeting type for display
  const formatMeetingType = (type: string) => {
    return type
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  return (
    <div className="container max-w-5xl mx-auto p-4">
      <div className="mb-6">
        <Button 
          variant="outline" 
          size="sm" 
          onClick={handleBackToAppointments}
          className="flex items-center"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back to Appointments
        </Button>
      </div>
      
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-2">
          {formatMeetingType(appointment.meetingType)} Session
        </h1>
        <p className="text-gray-600">
          {new Date(appointment.startTime).toLocaleString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          })}
        </p>
        {appointment.sessionAgenda && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <h2 className="text-lg font-medium mb-2">Session Agenda</h2>
            <p className="text-gray-700">{appointment.sessionAgenda}</p>
          </div>
        )}
      </div>
      
      <div className="my-8">
        <CoachingVideoCall
          meetingUrl={meetingData.meetingLink}
          displayName={`${user.firstName} ${user.lastName}`}
          isActive={true}
          onClose={handleClose}
        />
      </div>
      
      <div className="mt-8 p-4 bg-blue-50 rounded-lg">
        <h2 className="text-lg font-medium mb-2">Meeting Tips</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li>Make sure your camera and microphone are working properly.</li>
          <li>Find a quiet space with good lighting and minimal background distractions.</li>
          <li>Have any relevant documents or notes ready to share or discuss.</li>
          <li>If you experience technical issues, try refreshing the page or rejoining the meeting.</li>
          <li>The meeting room will be available 15 minutes before and 30 minutes after the scheduled time.</li>
        </ul>
      </div>
    </div>
  );
}