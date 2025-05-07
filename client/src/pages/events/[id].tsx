import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Event, EventRegistration, insertEventRegistrationSchema } from "@shared/schema";
import { Loader2, Calendar, Clock, Users, MapPin, ArrowLeft } from "lucide-react";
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
import { format } from "date-fns";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

export default function EventDetailPage() {
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/events/:id");
  const { toast } = useToast();
  const { user } = useAuth();
  const eventId = params?.id ? parseInt(params.id) : 0;

  // Fetch event details
  const { 
    data: event,
    isLoading: isLoadingEvent,
    error: eventError,
  } = useQuery<Event>({
    queryKey: ["/api/events", eventId],
    queryFn: async () => {
      const res = await fetch(`/api/events/${eventId}`);
      if (!res.ok) throw new Error("Failed to fetch event");
      return res.json();
    },
    enabled: !!eventId,
  });

  // Fetch user registration for this event
  const { 
    data: userRegistrations,
    isLoading: isLoadingRegistration,
  } = useQuery<EventRegistration[]>({
    queryKey: ["/api/users", user?.id, "event-registrations"],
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
      
      const res = await apiRequest("POST", "/api/event-registrations", data);
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to register for event");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/users", user?.id, "event-registrations"],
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
      
      const res = await apiRequest("DELETE", `/api/event-registrations/${registration.id}`);
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to cancel registration");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/users", user?.id, "event-registrations"],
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
  const now = new Date();
  const isEventPast = eventStartDate < now;

  return (
    <div className="container py-8">
      <Button
        variant="outline"
        className="mb-6"
        onClick={() => setLocation("/events")}
      >
        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Events
      </Button>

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
            </CardContent>
            <CardFooter>
              {user ? (
                isEventPast ? (
                  <Button disabled className="w-full">
                    Event has already started
                  </Button>
                ) : isRegistered ? (
                  <Button 
                    variant="destructive" 
                    className="w-full"
                    disabled={isPending}
                    onClick={() => cancelRegistrationMutation.mutate()}
                  >
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Cancel Registration
                  </Button>
                ) : (
                  <Button 
                    className="w-full"
                    disabled={isPending}
                    onClick={() => registerMutation.mutate()}
                  >
                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Register for this event
                  </Button>
                )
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