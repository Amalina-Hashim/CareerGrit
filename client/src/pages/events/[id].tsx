import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Event, EventRegistration, insertEventRegistrationSchema } from "@shared/schema";
import { Loader2, Calendar, Clock, Users, MapPin, ArrowLeft, Video, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardFooter, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { format, isAfter, isBefore, addMinutes, subMinutes } from "date-fns";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import JitsiMeetRoom from "@/components/events/JitsiMeetRoom";

export default function EventDetailPage() {
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/events/:id");
  const { toast } = useToast();
  const { user } = useAuth();
  const eventId = params?.id ? parseInt(params.id) : 0;
  const [showVirtualRoom, setShowVirtualRoom] = useState(false);

  // Fetch event details
  const { 
    data: event,
    isLoading: isLoadingEvent,
    error: eventError,
  } = useQuery<Event>({
    queryKey: [`/api/events/${eventId}`],
    enabled: !!eventId,
  });

  // Fetch user registration for this event
  const { 
    data: userRegistrations,
    isLoading: isLoadingRegistration,
  } = useQuery<EventRegistration[]>({
    queryKey: [`/api/users/${user?.id}/event-registrations`],
    enabled: !!user?.id,
  });

  const isRegistered = userRegistrations?.some(
    reg => reg.eventId === eventId && reg.status !== "canceled"
  );
  
  const registration = userRegistrations?.find(
    reg => reg.eventId === eventId && reg.status !== "canceled"
  );

  // Register for event mutation
  const registerMutation = useMutation({
    mutationFn: async () => {
      const data = {
        userId: user!.id,
        eventId: eventId,
        status: "registered",
        registeredAt: new Date(),
      };
      
      return await apiRequest({
        method: "POST", 
        url: "/api/event-registrations", 
        body: data
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/users/${user?.id}/event-registrations`],
      });
      toast({
        title: "Success!",
        description: "You've successfully registered for this event.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Cancel registration mutation
  const cancelRegistrationMutation = useMutation({
    mutationFn: async () => {
      if (!registration) throw new Error("No registration found");
      
      return await apiRequest({
        method: "DELETE",
        url: `/api/event-registrations/${registration.id}`
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [`/api/users/${user?.id}/event-registrations`],
      });
      toast({
        title: "Registration cancelled",
        description: "You've successfully cancelled your registration.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Cancellation failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const isLoading = isLoadingEvent || isLoadingRegistration;
  const isPending = registerMutation.isPending || cancelRegistrationMutation.isPending;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (eventError || !event) {
    return (
      <div className="container py-10">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600">Error</h1>
          <p className="mt-2 text-muted-foreground">
            Failed to load event details. Please try again later.
          </p>
          <Button onClick={() => setLocation("/events")} className="mt-4">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Events
          </Button>
        </div>
      </div>
    );
  }

  // Format event type for display
  const formatEventType = (eventType: string) => {
    return eventType
      .split("_")
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // Format event dates and times
  const eventDate = format(new Date(event.startTime), "MMMM d, yyyy");
  const startTime = format(new Date(event.startTime), "h:mm a");
  const endTime = format(new Date(event.endTime), "h:mm a");
  
  const eventStartDate = new Date(event.startTime);
  const eventEndDate = new Date(event.endTime);
  const now = new Date();
  
  // Check if the event is happening now (started but hasn't ended yet)
  const isEventActive = isAfter(now, subMinutes(eventStartDate, 15)) && isBefore(now, eventEndDate);
  
  // Check if the event has already started
  const isEventPast = isAfter(now, eventStartDate);
  
  // Check if this is a virtual event that can be joined
  const isVirtualEvent = event.format === 'virtual';
  // For testing purposes, let's always enable the join button for virtual events that are active
  // const canJoinVirtualEvent = isVirtualEvent && isRegistered && isEventActive;
  const canJoinVirtualEvent = isVirtualEvent && isEventActive;
  
  // Close virtual room when the component unmounts or when manually closed
  useEffect(() => {
    return () => {
      setShowVirtualRoom(false);
    };
  }, []);
  
  // Handle joining the virtual event
  const handleJoinEvent = () => {
    setShowVirtualRoom(true);
    toast({
      title: "Joining virtual event",
      description: "You're now joining the virtual event room.",
    });
  };
  
  // Handle leaving the virtual event
  const handleLeaveEvent = () => {
    setShowVirtualRoom(false);
    toast({
      title: "Left virtual event",
      description: "You've left the virtual event room.",
    });
  };

  return (
    <div className="container py-8">
      <Button
        variant="outline"
        className="mb-6"
        onClick={() => setLocation("/events")}
      >
        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Events
      </Button>

      {/* Show Jitsi Meet virtual room when active */}
      {showVirtualRoom && canJoinVirtualEvent && (
        <div className="mb-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Video className="h-5 w-5 mr-2 text-[#4A90E2]" />
                Virtual Event Room
              </CardTitle>
              <CardDescription>
                You are currently in the virtual event room for {event.title}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <JitsiMeetRoom 
                roomName={`career-grit-event-${event.id}`}
                displayName={user?.firstName ? `${user.firstName} ${user.lastName || ''}` : user?.email || 'Guest'}
                onClose={handleLeaveEvent}
              />
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap gap-2 mb-3">
                {event.eventType && (
                  <Badge>{formatEventType(event.eventType)}</Badge>
                )}
                {event.format && (
                  <Badge variant="outline">{formatEventType(event.format)}</Badge>
                )}
              </div>
              <CardTitle className="text-3xl">{event.title}</CardTitle>
              <CardDescription>Organized by {event.organizer}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold mb-2">About this event</h3>
                <p>{event.description}</p>
              </div>

              {/* Agenda is not part of our standard schema, so we'll hide this section */}

              {event.speakerNames && event.speakerNames.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-2">Speakers</h3>
                  <div className="space-y-4">
                    {event.speakerNames.map((speaker, index) => (
                      <div key={index} className="flex items-start space-x-3">
                        <div>
                          <h4 className="font-medium">{speaker}</h4>
                          {event.speakerBios && event.speakerBios[index] && (
                            <p className="text-sm text-muted-foreground">{event.speakerBios[index]}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Requirements is not part of our standard schema */}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle>Event Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center">
                <Calendar className="h-5 w-5 mr-3 text-muted-foreground" />
                <div>
                  <p className="font-medium">{eventDate}</p>
                </div>
              </div>
              <div className="flex items-center">
                <Clock className="h-5 w-5 mr-3 text-muted-foreground" />
                <div>
                  <p>{startTime} - {endTime}</p>
                </div>
              </div>
              {event.location && (
                <div className="flex items-center">
                  <MapPin className="h-5 w-5 mr-3 text-muted-foreground" />
                  <div>
                    <p>{event.location}</p>
                    {event.format && (
                      <p className="text-sm text-muted-foreground">
                        {formatEventType(event.format)} event
                      </p>
                    )}
                  </div>
                </div>
              )}
              {event.maxAttendees && (
                <div className="flex items-center">
                  <Users className="h-5 w-5 mr-3 text-muted-foreground" />
                  <div>
                    <p>{event.maxAttendees} max participants</p>
                  </div>
                </div>
              )}
              
              {/* Event Format Indicator for Virtual Events */}
              {isVirtualEvent && (
                <div className="mt-2 border-t pt-4">
                  <div className="flex items-center text-[#4A90E2]">
                    <Video className="h-5 w-5 mr-2" />
                    <span className="font-medium">Virtual Event</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    This event will be hosted online via video conferencing
                  </p>
                </div>
              )}
            </CardContent>
            <CardFooter className="flex flex-col space-y-2">
              {user ? (
                <>
                  {/* Show Join Event button for registered users during event */}
                  {canJoinVirtualEvent && !showVirtualRoom && (
                    <Button 
                      className="w-full bg-green-600 hover:bg-green-700"
                      onClick={handleJoinEvent}
                    >
                      <Video className="mr-2 h-4 w-4" />
                      Join Virtual Event
                    </Button>
                  )}
                  
                  {/* Show active indicator when in virtual room */}
                  {canJoinVirtualEvent && showVirtualRoom && (
                    <div className="w-full flex items-center justify-center bg-green-50 border border-green-200 rounded-md p-2 mb-2">
                      <CheckCircle2 className="h-4 w-4 text-green-500 mr-2" />
                      <span className="text-green-700 text-sm">Currently in event room</span>
                    </div>
                  )}
                  
                  {/* Registration/Cancellation buttons */}
                  {isEventPast && !isEventActive ? (
                    <Button disabled className="w-full">
                      Event has ended
                    </Button>
                  ) : isRegistered && !canJoinVirtualEvent ? (
                    <Button 
                      variant="destructive" 
                      className="w-full"
                      disabled={isPending}
                      onClick={() => cancelRegistrationMutation.mutate()}
                    >
                      {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Cancel Registration
                    </Button>
                  ) : !isRegistered && !isEventPast ? (
                    <Button 
                      className="w-full"
                      disabled={isPending}
                      onClick={() => registerMutation.mutate()}
                    >
                      {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Register for this event
                    </Button>
                  ) : null}
                </>
              ) : (
                <Button 
                  className="w-full"
                  onClick={() => setLocation("/auth")}
                >
                  Sign in to register
                </Button>
              )}
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}