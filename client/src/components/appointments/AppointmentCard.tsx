import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Calendar, Users, Video, VideoOff, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDate, formatTime } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";

interface AppointmentCardProps {
  appointment: {
    id: number;
    userId: number;
    coachId: number;
    coachName?: string;
    startTime: string;
    endTime: string;
    meetingType: string;
    meetingLink?: string;
    sessionAgenda?: string;
    status: string;
  };
  onCancel?: (id: number) => void;
  refreshAppointments?: () => void;
}

export function AppointmentCard({ 
  appointment, 
  onCancel, 
  refreshAppointments 
}: AppointmentCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [meetingStatus, setMeetingStatus] = useState<{
    isAccessible: boolean;
    meetingLink: string;
  } | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const {
    id,
    coachName,
    startTime,
    endTime,
    meetingType,
    meetingLink,
    sessionAgenda,
    status
  } = appointment;

  const formattedDate = formatDate(new Date(startTime));
  const formattedStartTime = formatTime(new Date(startTime));
  const formattedEndTime = formatTime(new Date(endTime));
  
  // Format meeting type to be more readable
  const formatMeetingType = (type: string) => {
    return type
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };
  
  // Check if meeting is active and can be joined
  const checkMeetingStatus = async () => {
    if (status !== 'scheduled' && status !== 'active') return;
    
    try {
      setIsCheckingStatus(true);
      const response = await apiRequest({
        method: 'GET', 
        url: `/api/appointments/${id}/meeting-status`
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to check meeting status');
      }
      
      const data = await response.json();
      setMeetingStatus(data);
      
      // If meeting is accessible and meeting link is available, update badge style
      if (data.isAccessible && status !== 'active') {
        // Update appointment status to active
        const updateResponse = await apiRequest({
          method: 'PUT',
          url: `/api/appointments/${id}`,
          body: { status: 'active' }
        });
        
        if (updateResponse.ok && refreshAppointments) {
          refreshAppointments();
        }
      }
    } catch (error) {
      console.error('Error checking meeting status:', error);
      toast({
        title: 'Error',
        description: 'Failed to check if meeting is available.',
        variant: 'destructive'
      });
    } finally {
      setIsCheckingStatus(false);
    }
  };

  // Check meeting status on first load and periodically
  useEffect(() => {
    checkMeetingStatus();
    
    // Poll for meeting status every 30 seconds if the appointment is upcoming or active
    if (status === 'scheduled' || status === 'active') {
      const intervalId = setInterval(checkMeetingStatus, 30000);
      return () => clearInterval(intervalId);
    }
  }, [id, status]);

  const handleJoinMeeting = () => {
    if (meetingStatus?.isAccessible && meetingStatus?.meetingLink) {
      navigate(`/appointments/${id}/meeting`);
    } else {
      toast({
        title: 'Meeting not available',
        description: 'This meeting is not currently accessible. Please check back closer to the scheduled time.',
        variant: 'destructive'
      });
    }
  };

  const handleCancelAppointment = async () => {
    if (!onCancel) return;
    
    setIsLoading(true);
    try {
      onCancel(id);
    } catch (error) {
      console.error('Error cancelling appointment:', error);
      toast({
        title: 'Error',
        description: 'Failed to cancel appointment.',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = () => {
    let badgeVariant: "outline" | "default" | "secondary" | "destructive" = "outline";
    let statusLabel = status.charAt(0).toUpperCase() + status.slice(1);
    
    switch (status) {
      case 'scheduled':
        badgeVariant = meetingStatus?.isAccessible ? "default" : "outline";
        statusLabel = meetingStatus?.isAccessible ? "Ready to Join" : "Scheduled";
        break;
      case 'active':
        badgeVariant = "default";
        statusLabel = "Active";
        break;
      case 'completed':
        badgeVariant = "secondary";
        break;
      case 'cancelled':
        badgeVariant = "destructive";
        break;
    }
    
    return (
      <Badge variant={badgeVariant} className="ml-2">
        {statusLabel}
      </Badge>
    );
  };

  return (
    <Card className="w-full shadow-sm hover:shadow-md transition-shadow">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-lg flex items-center">
            {formatMeetingType(meetingType)}
            {getStatusBadge()}
          </CardTitle>
          <div className="text-sm text-gray-500 flex items-center">
            <Calendar className="h-4 w-4 mr-1" />
            {formattedDate}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pb-2">
        <div className="space-y-2">
          <div className="flex items-center text-sm">
            <Clock className="h-4 w-4 mr-2" />
            <span>
              {formattedStartTime} - {formattedEndTime}
            </span>
          </div>
          
          {coachName && (
            <div className="flex items-center text-sm">
              <Users className="h-4 w-4 mr-2" />
              <span>Coach: {coachName}</span>
            </div>
          )}
          
          {sessionAgenda && (
            <div className="mt-2">
              <p className="text-sm font-medium">Session Agenda:</p>
              <p className="text-sm text-gray-600">{sessionAgenda}</p>
            </div>
          )}
        </div>
      </CardContent>
      <CardFooter className="flex justify-between pt-2">
        <div className="flex items-center space-x-2">
          {(status === 'scheduled' || status === 'active') && (
            <Button 
              variant={meetingStatus?.isAccessible ? "default" : "outline"}
              size="sm"
              onClick={handleJoinMeeting}
              disabled={isCheckingStatus || !meetingStatus?.isAccessible}
              className="flex items-center"
            >
              {isCheckingStatus ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : meetingStatus?.isAccessible ? (
                <Video className="h-4 w-4 mr-1" />
              ) : (
                <VideoOff className="h-4 w-4 mr-1" />
              )}
              {meetingStatus?.isAccessible ? "Join Meeting" : "Not Yet Available"}
            </Button>
          )}
        </div>
        
        {status === 'scheduled' && onCancel && (
          <Button 
            variant="outline" 
            size="sm"
            onClick={handleCancelAppointment}
            disabled={isLoading}
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Cancel'}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}