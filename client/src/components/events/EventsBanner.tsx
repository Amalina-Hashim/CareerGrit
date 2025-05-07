import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Calendar, MapPin, Clock, Users } from "lucide-react";
import { format } from "date-fns";
import { Event as EventType } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function EventsBanner() {
  // Get upcoming events
  const { data: events, isLoading: eventsLoading } = useQuery<EventType[]>({
    queryKey: ["/api/events"],
  });
  
  // Filter to get nearest 2 upcoming events
  const upcomingEvents = events?.filter(event => 
    new Date(event.startTime) > new Date()
  ).sort((a, b) => 
    new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  ).slice(0, 2);
  
  // Format date to display
  const formatEventDate = (date: Date) => {
    return format(new Date(date), "MMMM d, yyyy");
  };
  
  // Format time to display
  const formatEventTime = (date: Date) => {
    return format(new Date(date), "h:mm a");
  };
  
  // Get event type badge color
  const getEventTypeBadgeColor = (eventType: string) => {
    switch (eventType) {
      case 'workshop':
        return 'bg-blue-100 text-blue-800';
      case 'webinar':
        return 'bg-green-100 text-green-800';
      case 'networking':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };
  
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-[#4A4A4A]">
            Upcoming Events
          </h2>
          <Link href="/events">
            <Button variant="outline" size="sm">
              View All
            </Button>
          </Link>
        </div>
        
        {eventsLoading ? (
          // Loading skeleton
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((_, i) => (
              <div key={i} className="flex flex-col space-y-3 animate-pulse border rounded-lg p-4">
                <div className="h-32 bg-gray-200 rounded-md w-full"></div>
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <div className="flex space-x-2">
                  <Skeleton className="h-3 w-1/4" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : upcomingEvents && upcomingEvents.length > 0 ? (
          // Event cards
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingEvents.map((event) => (
              <div key={event.id} className="border rounded-lg overflow-hidden shadow-sm">
                {event.coverImage ? (
                  <div className="relative h-32 w-full">
                    <img 
                      src={event.coverImage} 
                      alt={event.title}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                      <Badge className={getEventTypeBadgeColor(event.eventType)}>
                        {event.eventType.charAt(0).toUpperCase() + event.eventType.slice(1)}
                      </Badge>
                    </div>
                  </div>
                ) : (
                  <div className="h-16 bg-gray-100 flex items-center justify-center">
                    <Badge className={getEventTypeBadgeColor(event.eventType)}>
                      {event.eventType.charAt(0).toUpperCase() + event.eventType.slice(1)}
                    </Badge>
                  </div>
                )}
                
                <div className="p-4">
                  <Link href={`/events/${event.id}`}>
                    <h3 className="font-semibold text-[#4A4A4A] hover:text-[#4A90E2] cursor-pointer">
                      {event.title}
                    </h3>
                  </Link>
                  
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center text-sm text-gray-600">
                      <Calendar className="h-3 w-3 mr-2" />
                      {formatEventDate(event.startTime)}
                    </div>
                    
                    <div className="flex items-center text-sm text-gray-600">
                      <Clock className="h-3 w-3 mr-2" />
                      {formatEventTime(event.startTime)} - {formatEventTime(event.endTime)}
                    </div>
                    
                    {event.location && (
                      <div className="flex items-center text-sm text-gray-600">
                        <MapPin className="h-3 w-3 mr-2" />
                        {event.location}
                      </div>
                    )}
                    
                    {event.maxAttendees && (
                      <div className="flex items-center text-sm text-gray-600">
                        <Users className="h-3 w-3 mr-2" />
                        Max Capacity: {event.maxAttendees}
                      </div>
                    )}
                  </div>
                  
                  <div className="mt-3">
                    <Link href={`/events/${event.id}`}>
                      <Button size="sm" className="bg-[#4A90E2] text-white hover:bg-opacity-90">
                        View Details
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          // No events
          <div className="text-center py-8">
            <p className="text-gray-600">No upcoming events at this time.</p>
            <p className="text-sm text-gray-500 mt-2">Check back soon for new events!</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}