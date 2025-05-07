import { useQuery } from "@tanstack/react-query";
import { Event } from "@shared/schema";
import { Link } from "wouter";
import { Loader2 } from "lucide-react";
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

export default function EventsPage() {
  const { 
    data: events,
    isLoading,
    error,
  } = useQuery<Event[]>({
    queryKey: ["/api/events/upcoming"],
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container py-10">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600">Error</h1>
          <p className="mt-2 text-muted-foreground">
            Failed to load events. Please try again later.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-8">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Upcoming Events & Workshops</h1>
            <p className="text-muted-foreground mt-1">
              Discover virtual workshops, networking events, and career development sessions.
            </p>
          </div>
        </div>

        {events && events.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <h3 className="text-lg font-medium">No upcoming events</h3>
            <p className="text-muted-foreground mt-1">
              Check back soon for new events and workshops.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function EventCard({ event }: { event: Event }) {
  const eventDate = new Date(event.startTime);
  const formattedDate = format(eventDate, "MMMM d, yyyy");
  const startTime = format(new Date(event.startTime), "h:mm a");
  const endTime = format(new Date(event.endTime), "h:mm a");
  
  // Determine badge color based on event type
  const getBadgeVariant = (eventType: string) => {
    switch (eventType) {
      case "workshop":
        return "default";
      case "webinar":
        return "secondary";
      case "networking":
        return "outline";
      case "conference":
        return "destructive";
      case "career_fair":
        return "secondary";  // Using secondary for career_fair instead of unsupported "blue"
      default:
        return "outline";
    }
  };
  
  // Format event type for display
  const formatEventType = (eventType: string) => {
    return eventType
      .split("_")
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <div className="flex justify-between items-start">
          <Badge variant={getBadgeVariant(event.eventType || "other")} className="mb-2">
            {formatEventType(event.eventType || "other")}
          </Badge>
          {event.format && (
            <Badge variant="outline">
              {formatEventType(event.format)}
            </Badge>
          )}
        </div>
        <CardTitle>{event.title}</CardTitle>
        <CardDescription>
          {formattedDate} • {startTime} - {endTime}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-grow">
        <p className="text-sm">{event.description}</p>
        
        {event.location && (
          <div className="mt-4 text-sm">
            <strong>Location:</strong> {event.location}
          </div>
        )}
        
        {event.maxAttendees && (
          <div className="mt-1 text-sm">
            <strong>Capacity:</strong> {event.maxAttendees} participants
          </div>
        )}
      </CardContent>
      <CardFooter className="pt-2">
        <Button asChild className="w-full">
          <Link to={`/events/${event.id}`}>View Details</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}