import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Calendar,
  Clock,
  ClipboardCheck,
  CalendarX,
  MessageSquare,
  CheckCircle,
  CalendarDays,
  Search,
  Filter,
  AlertCircle,
  User
} from "lucide-react";
import { format } from "date-fns";

export default function AppointmentManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState<Date | undefined>(undefined);
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [notesText, setNotesText] = useState("");
  const [isAddNoteOpen, setIsAddNoteOpen] = useState(false);

  // Fetch coach profile
  const { data: coachProfile, isLoading: profileLoading } = useQuery({
    queryKey: ["/api/coach-profiles"],
    select: (data) => data.find((profile: any) => profile.userId === user?.id),
    enabled: !!user?.id
  });

  // Fetch coach appointments
  const { data: appointments, isLoading: appointmentsLoading } = useQuery({
    queryKey: coachProfile ? [`/api/coaches/${coachProfile.id}/appointments`] : null,
    enabled: !!coachProfile?.id
  });

  // Fetch all users (for user details)
  const { data: users } = useQuery({
    queryKey: ["/api/users"],
  });

  // Update appointment mutation (for feedback, notes, etc.)
  const updateAppointment = useMutation({
    mutationFn: async (data: any) => {
      const { id, ...updateData } = data;
      const res = await apiRequest("PUT", `/api/appointments/${id}`, updateData);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/coaches/${coachProfile?.id}/appointments`] });
      toast({
        title: "Appointment Updated",
        description: "The appointment has been updated successfully.",
        variant: "default",
      });
      setIsFeedbackOpen(false);
      setIsAddNoteOpen(false);
      setSelectedAppointment(null);
      setFeedbackText("");
      setNotesText("");
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update appointment. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Cancel appointment mutation
  const cancelAppointment = useMutation({
    mutationFn: async (data: any) => {
      const { id, reason } = data;
      const res = await apiRequest("PUT", `/api/appointments/${id}`, {
        status: "canceled",
        notes: reason
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/coaches/${coachProfile?.id}/appointments`] });
      toast({
        title: "Appointment Canceled",
        description: "The appointment has been canceled successfully.",
        variant: "default",
      });
      setIsCancelOpen(false);
      setSelectedAppointment(null);
      setCancelReason("");
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to cancel appointment. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Complete appointment with feedback
  const handleSubmitFeedback = () => {
    if (!selectedAppointment) return;
    
    if (!feedbackText.trim()) {
      toast({
        title: "Feedback Required",
        description: "Please provide feedback before completing the session.",
        variant: "destructive",
      });
      return;
    }
    
    updateAppointment.mutate({
      id: selectedAppointment.id,
      status: "completed",
      feedback: feedbackText
    });
  };

  // Add notes to appointment
  const handleAddNotes = () => {
    if (!selectedAppointment) return;
    
    if (!notesText.trim()) {
      toast({
        title: "Notes Required",
        description: "Please enter notes before saving.",
        variant: "destructive",
      });
      return;
    }
    
    updateAppointment.mutate({
      id: selectedAppointment.id,
      notes: selectedAppointment.notes 
        ? `${selectedAppointment.notes}\n\n${new Date().toLocaleString()}: ${notesText}`
        : `${new Date().toLocaleString()}: ${notesText}`
    });
  };

  // Handle canceling appointment
  const handleCancelAppointment = () => {
    if (!selectedAppointment) return;
    
    if (!cancelReason.trim()) {
      toast({
        title: "Reason Required",
        description: "Please provide a reason for cancellation.",
        variant: "destructive",
      });
      return;
    }
    
    cancelAppointment.mutate({
      id: selectedAppointment.id,
      reason: cancelReason
    });
  };

  // Get user details for an appointment
  const getUserDetails = (userId: number) => {
    const user = users?.find((u: any) => u.id === userId);
    
    return user ? {
      name: `${user.firstName} ${user.lastName}`,
      email: user.email,
      initials: `${user.firstName[0]}${user.lastName[0]}`,
      firstName: user.firstName,
      lastName: user.lastName
    } : {
      name: "Unknown User",
      email: "",
      initials: "??",
      firstName: "",
      lastName: ""
    };
  };

  // Get status badge for appointment
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "scheduled":
        return (
          <Badge className="bg-blue-100 text-blue-800">
            <Calendar className="h-3 w-3 mr-1" />
            Scheduled
          </Badge>
        );
      case "completed":
        return (
          <Badge className="bg-green-100 text-green-800">
            <CheckCircle className="h-3 w-3 mr-1" />
            Completed
          </Badge>
        );
      case "canceled":
        return (
          <Badge className="bg-red-100 text-red-800">
            <CalendarX className="h-3 w-3 mr-1" />
            Canceled
          </Badge>
        );
      default:
        return (
          <Badge variant="outline">
            {status}
          </Badge>
        );
    }
  };

  // Filter appointments based on search, status, and date filters
  const filteredAppointments = appointments?.filter((appointment: any) => {
    const userDetails = getUserDetails(appointment.userId);
    
    const matchesSearch = 
      userDetails.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      userDetails.email.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || appointment.status === statusFilter;
    
    const matchesDate = !dateFilter || 
      format(new Date(appointment.startTime), 'yyyy-MM-dd') === 
      format(dateFilter, 'yyyy-MM-dd');
    
    return matchesSearch && matchesStatus && matchesDate;
  });

  // Group appointments by today, upcoming, past
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const groupedAppointments = {
    today: filteredAppointments?.filter((appointment: any) => {
      const appointmentDate = new Date(appointment.startTime);
      appointmentDate.setHours(0, 0, 0, 0);
      return appointmentDate.getTime() === today.getTime() && appointment.status === "scheduled";
    }) || [],
    
    upcoming: filteredAppointments?.filter((appointment: any) => {
      const appointmentDate = new Date(appointment.startTime);
      return appointmentDate > tomorrow && appointment.status === "scheduled";
    }) || [],
    
    past: filteredAppointments?.filter((appointment: any) => {
      const appointmentDate = new Date(appointment.startTime);
      appointmentDate.setHours(0, 0, 0, 0);
      return (
        appointmentDate < today || 
        (appointmentDate.getTime() === today.getTime() && appointment.status !== "scheduled") ||
        appointment.status === "completed" ||
        appointment.status === "canceled"
      );
    }) || []
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Appointment Management</h1>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row justify-between space-y-4 md:space-y-0 md:space-x-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by client name or email..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2">
              <div className="sm:w-[160px]">
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90E2] focus:border-[#4A90E2]"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="canceled">Canceled</option>
                </select>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <Calendar className="h-4 w-4 text-gray-400" />
                </div>
                <input
                  type="date"
                  className="pl-10 pr-4 py-2 h-10 border rounded-md w-full sm:w-auto focus:outline-none focus:ring-2 focus:ring-[#4A90E2] focus:border-[#4A90E2]"
                  value={dateFilter ? format(dateFilter, 'yyyy-MM-dd') : ''}
                  onChange={(e) => {
                    const date = e.target.value ? new Date(e.target.value) : undefined;
                    setDateFilter(date);
                  }}
                />
                {dateFilter && (
                  <button 
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600"
                    onClick={() => setDateFilter(undefined)}
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          </div>

          {profileLoading || appointmentsLoading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-12 bg-gray-200 rounded"></div>
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-16 bg-gray-200 rounded"></div>
              ))}
            </div>
          ) : filteredAppointments && filteredAppointments.length > 0 ? (
            <Tabs defaultValue="today" className="w-full">
              <TabsList className="mb-4">
                <TabsTrigger value="today" className="relative">
                  Today
                  {groupedAppointments.today.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-[#FF6F61] text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                      {groupedAppointments.today.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="upcoming" className="relative">
                  Upcoming
                  {groupedAppointments.upcoming.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-[#4A90E2] text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                      {groupedAppointments.upcoming.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="past">Past</TabsTrigger>
              </TabsList>

              <TabsContent value="today" className="space-y-4">
                {groupedAppointments.today.length > 0 ? (
                  groupedAppointments.today.map((appointment: any) => {
                    const userDetails = getUserDetails(appointment.userId);
                    const startTime = new Date(appointment.startTime);
                    const endTime = new Date(appointment.endTime);
                    
                    return (
                      <Card key={appointment.id} className="overflow-hidden hover:shadow-md transition-shadow">
                        <CardContent className="p-0">
                          <div className="flex flex-col md:flex-row">
                            <div className="p-4 bg-[#F4F4F4] md:w-48 flex md:flex-col justify-between items-start">
                              <div>
                                <div className="text-lg font-medium">{format(startTime, 'h:mm a')}</div>
                                <div className="text-sm text-gray-500">to {format(endTime, 'h:mm a')}</div>
                              </div>
                              <div className="mt-2">
                                {getStatusBadge(appointment.status)}
                              </div>
                            </div>
                            <div className="p-4 flex-1">
                              <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                                <div className="flex items-center">
                                  <div className="h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-sm">
                                    {userDetails.initials}
                                  </div>
                                  <div className="ml-3">
                                    <div className="font-medium">{userDetails.name}</div>
                                    <div className="text-sm text-gray-500">{userDetails.email}</div>
                                  </div>
                                </div>
                                <div className="mt-3 md:mt-0 flex space-x-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedAppointment(appointment);
                                      setIsDetailsOpen(true);
                                    }}
                                  >
                                    Details
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="bg-[#4A90E2] hover:bg-opacity-90"
                                    onClick={() => {
                                      setSelectedAppointment(appointment);
                                      setFeedbackText("");
                                      setIsFeedbackOpen(true);
                                    }}
                                  >
                                    Complete Session
                                  </Button>
                                </div>
                              </div>
                              
                              {appointment.notes && (
                                <div className="mt-3 p-2 bg-gray-50 rounded-md text-sm text-gray-700 max-h-16 overflow-y-auto">
                                  <div className="font-medium text-xs text-gray-500 mb-1">Notes:</div>
                                  {appointment.notes}
                                </div>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-md">
                    <CalendarDays className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-1">No Appointments Today</h3>
                    <p className="text-gray-500">You don't have any scheduled appointments for today.</p>
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="upcoming" className="space-y-4">
                {groupedAppointments.upcoming.length > 0 ? (
                  groupedAppointments.upcoming.map((appointment: any) => {
                    const userDetails = getUserDetails(appointment.userId);
                    const startTime = new Date(appointment.startTime);
                    const endTime = new Date(appointment.endTime);
                    
                    return (
                      <Card key={appointment.id} className="overflow-hidden hover:shadow-md transition-shadow">
                        <CardContent className="p-0">
                          <div className="flex flex-col md:flex-row">
                            <div className="p-4 bg-[#F4F4F4] md:w-48 flex md:flex-col justify-between items-start">
                              <div>
                                <div className="font-medium">{format(startTime, 'MMM d, yyyy')}</div>
                                <div className="text-lg font-medium">{format(startTime, 'h:mm a')}</div>
                                <div className="text-sm text-gray-500">to {format(endTime, 'h:mm a')}</div>
                              </div>
                              <div className="mt-2">
                                {getStatusBadge(appointment.status)}
                              </div>
                            </div>
                            <div className="p-4 flex-1">
                              <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                                <div className="flex items-center">
                                  <div className="h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-sm">
                                    {userDetails.initials}
                                  </div>
                                  <div className="ml-3">
                                    <div className="font-medium">{userDetails.name}</div>
                                    <div className="text-sm text-gray-500">{userDetails.email}</div>
                                  </div>
                                </div>
                                <div className="mt-3 md:mt-0 flex space-x-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedAppointment(appointment);
                                      setIsDetailsOpen(true);
                                    }}
                                  >
                                    Details
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-red-500 hover:bg-red-50"
                                    onClick={() => {
                                      setSelectedAppointment(appointment);
                                      setCancelReason("");
                                      setIsCancelOpen(true);
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                              
                              {appointment.notes && (
                                <div className="mt-3 p-2 bg-gray-50 rounded-md text-sm text-gray-700 max-h-16 overflow-y-auto">
                                  <div className="font-medium text-xs text-gray-500 mb-1">Notes:</div>
                                  {appointment.notes}
                                </div>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-md">
                    <CalendarDays className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-1">No Upcoming Appointments</h3>
                    <p className="text-gray-500">You don't have any future appointments scheduled.</p>
                  </div>
                )}
              </TabsContent>
              
              <TabsContent value="past" className="space-y-4">
                {groupedAppointments.past.length > 0 ? (
                  groupedAppointments.past.map((appointment: any) => {
                    const userDetails = getUserDetails(appointment.userId);
                    const startTime = new Date(appointment.startTime);
                    const endTime = new Date(appointment.endTime);
                    
                    return (
                      <Card key={appointment.id} className="overflow-hidden hover:shadow-md transition-shadow">
                        <CardContent className="p-0">
                          <div className="flex flex-col md:flex-row">
                            <div className="p-4 bg-[#F4F4F4] md:w-48 flex md:flex-col justify-between items-start">
                              <div>
                                <div className="font-medium">{format(startTime, 'MMM d, yyyy')}</div>
                                <div className="text-lg font-medium">{format(startTime, 'h:mm a')}</div>
                                <div className="text-sm text-gray-500">to {format(endTime, 'h:mm a')}</div>
                              </div>
                              <div className="mt-2">
                                {getStatusBadge(appointment.status)}
                              </div>
                            </div>
                            <div className="p-4 flex-1">
                              <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                                <div className="flex items-center">
                                  <div className="h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-sm">
                                    {userDetails.initials}
                                  </div>
                                  <div className="ml-3">
                                    <div className="font-medium">{userDetails.name}</div>
                                    <div className="text-sm text-gray-500">{userDetails.email}</div>
                                  </div>
                                </div>
                                <div className="mt-3 md:mt-0">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedAppointment(appointment);
                                      setIsDetailsOpen(true);
                                    }}
                                  >
                                    View Details
                                  </Button>
                                </div>
                              </div>
                              
                              {appointment.feedback && (
                                <div className="mt-3 p-2 bg-blue-50 rounded-md text-sm text-gray-700 max-h-16 overflow-y-auto">
                                  <div className="font-medium text-xs text-blue-500 mb-1">Feedback:</div>
                                  {appointment.feedback}
                                </div>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                ) : (
                  <div className="text-center py-12 bg-gray-50 rounded-md">
                    <CalendarDays className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-1">No Past Appointments</h3>
                    <p className="text-gray-500">You don't have any past appointments.</p>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          ) : (
            <div className="text-center py-12 bg-gray-50 rounded-md">
              <CalendarDays className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">No Appointments Found</h3>
              <p className="text-gray-500 max-w-sm mx-auto mb-4">
                {(searchQuery || statusFilter !== "all" || dateFilter)
                  ? "No appointments match your search criteria. Try adjusting your filters."
                  : "You don't have any appointments yet."}
              </p>
              {(searchQuery || statusFilter !== "all" || dateFilter) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                    setDateFilter(undefined);
                  }}
                >
                  Clear Filters
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Appointment Details Dialog */}
      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>Appointment Details</DialogTitle>
          </DialogHeader>
          
          {selectedAppointment && (
            <div className="space-y-4 py-4">
              <div className="flex justify-between items-center">
                <div className="space-y-1">
                  <div className="text-sm text-gray-500">Appointment ID</div>
                  <div className="font-medium">{selectedAppointment.id}</div>
                </div>
                {getStatusBadge(selectedAppointment.status)}
              </div>
              
              <div className="border-t pt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm text-gray-500 mb-1">Date</div>
                    <div className="font-medium">{format(new Date(selectedAppointment.startTime), 'MMMM d, yyyy')}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-500 mb-1">Time</div>
                    <div className="font-medium">
                      {format(new Date(selectedAppointment.startTime), 'h:mm a')} - {format(new Date(selectedAppointment.endTime), 'h:mm a')}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="border-t pt-4">
                <div className="text-sm text-gray-500 mb-2">Client</div>
                <div className="flex items-center">
                  <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                    {getUserDetails(selectedAppointment.userId).initials}
                  </div>
                  <div className="ml-3">
                    <div className="font-medium">{getUserDetails(selectedAppointment.userId).name}</div>
                    <div className="text-sm text-gray-500">{getUserDetails(selectedAppointment.userId).email}</div>
                  </div>
                </div>
              </div>
              
              {selectedAppointment.notes && (
                <div className="border-t pt-4">
                  <div className="flex justify-between items-center mb-1">
                    <div className="text-sm text-gray-500">Notes</div>
                    {selectedAppointment.status === "scheduled" && (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          setIsDetailsOpen(false);
                          setNotesText("");
                          setIsAddNoteOpen(true);
                        }}
                      >
                        <MessageSquare className="h-3 w-3 mr-1" />
                        Add Note
                      </Button>
                    )}
                  </div>
                  <div className="text-gray-700 bg-gray-50 p-3 rounded-md whitespace-pre-line">
                    {selectedAppointment.notes}
                  </div>
                </div>
              )}
              
              {!selectedAppointment.notes && selectedAppointment.status === "scheduled" && (
                <div className="border-t pt-4">
                  <div className="flex justify-between items-center mb-1">
                    <div className="text-sm text-gray-500">Notes</div>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        setIsDetailsOpen(false);
                        setNotesText("");
                        setIsAddNoteOpen(true);
                      }}
                    >
                      <MessageSquare className="h-3 w-3 mr-1" />
                      Add Note
                    </Button>
                  </div>
                  <div className="text-gray-500 bg-gray-50 p-3 rounded-md text-center text-sm italic">
                    No notes have been added for this appointment.
                  </div>
                </div>
              )}
              
              {selectedAppointment.feedback && selectedAppointment.status === "completed" && (
                <div className="border-t pt-4">
                  <div className="text-sm text-gray-500 mb-1">Feedback</div>
                  <div className="text-gray-700 bg-blue-50 p-3 rounded-md">
                    {selectedAppointment.feedback}
                  </div>
                </div>
              )}
              
              {selectedAppointment.status === "scheduled" && (
                <div className="border-t pt-4 flex justify-between">
                  <Button 
                    variant="outline"
                    className="text-red-500 hover:bg-red-50"
                    onClick={() => {
                      setIsDetailsOpen(false);
                      setCancelReason("");
                      setIsCancelOpen(true);
                    }}
                  >
                    <CalendarX className="mr-2 h-4 w-4" />
                    Cancel Appointment
                  </Button>
                  
                  <Button 
                    className="bg-[#4A90E2] hover:bg-opacity-90"
                    onClick={() => {
                      setIsDetailsOpen(false);
                      setFeedbackText("");
                      setIsFeedbackOpen(true);
                    }}
                  >
                    <ClipboardCheck className="mr-2 h-4 w-4" />
                    Complete Session
                  </Button>
                </div>
              )}
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsDetailsOpen(false);
                setSelectedAppointment(null);
              }}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete Session Dialog */}
      <Dialog open={isFeedbackOpen} onOpenChange={setIsFeedbackOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>Complete Coaching Session</DialogTitle>
          </DialogHeader>
          
          {selectedAppointment && (
            <div className="space-y-4 py-4">
              <div className="p-3 bg-blue-50 rounded-md">
                <div className="flex justify-between">
                  <div>
                    <div className="font-medium">{format(new Date(selectedAppointment.startTime), 'MMMM d, yyyy')}</div>
                    <div className="text-sm">
                      {format(new Date(selectedAppointment.startTime), 'h:mm a')} - {format(new Date(selectedAppointment.endTime), 'h:mm a')}
                    </div>
                  </div>
                  <div className="flex items-center">
                    <div className="h-8 w-8 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-xs">
                      {getUserDetails(selectedAppointment.userId).initials}
                    </div>
                    <div className="ml-2 text-sm font-medium">
                      {getUserDetails(selectedAppointment.userId).firstName}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="feedback">Session Feedback</Label>
                <div className="text-sm text-gray-500 mb-1">
                  Please provide feedback about this coaching session. This will be visible to the client.
                </div>
                <Textarea
                  id="feedback"
                  placeholder="Provide feedback on the session, including progress made, recommendations, and next steps..."
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  className="min-h-[150px]"
                />
              </div>
              
              <div className="flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 text-amber-500" />
                <p className="text-sm text-amber-700">
                  Completing this session will mark it as finished and allow the client to view your feedback.
                </p>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsFeedbackOpen(false);
                setSelectedAppointment(null);
                setFeedbackText("");
              }}
            >
              Cancel
            </Button>
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={handleSubmitFeedback}
              disabled={updateAppointment.isPending}
            >
              {updateAppointment.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Completing...
                </>
              ) : (
                'Complete Session'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Notes Dialog */}
      <Dialog open={isAddNoteOpen} onOpenChange={setIsAddNoteOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Add Session Notes</DialogTitle>
          </DialogHeader>
          
          {selectedAppointment && (
            <div className="space-y-4 py-4">
              <div className="p-3 bg-gray-50 rounded-md">
                <div className="flex justify-between">
                  <div>
                    <div className="font-medium">{format(new Date(selectedAppointment.startTime), 'MMMM d, yyyy')}</div>
                    <div className="text-sm">
                      {format(new Date(selectedAppointment.startTime), 'h:mm a')}
                    </div>
                  </div>
                  <div className="flex items-center">
                    <div className="h-8 w-8 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-xs">
                      {getUserDetails(selectedAppointment.userId).initials}
                    </div>
                    <div className="ml-2 text-sm font-medium">
                      {getUserDetails(selectedAppointment.userId).firstName}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="notes">Session Notes</Label>
                <div className="text-sm text-gray-500 mb-1">
                  Add notes about preparation, client goals, or important points to discuss during the session.
                </div>
                <Textarea
                  id="notes"
                  placeholder="Add your notes here..."
                  value={notesText}
                  onChange={(e) => setNotesText(e.target.value)}
                  className="min-h-[120px]"
                />
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsAddNoteOpen(false);
                setSelectedAppointment(null);
                setNotesText("");
              }}
            >
              Cancel
            </Button>
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={handleAddNotes}
              disabled={updateAppointment.isPending}
            >
              {updateAppointment.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Saving...
                </>
              ) : (
                'Save Notes'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Appointment Dialog */}
      <Dialog open={isCancelOpen} onOpenChange={setIsCancelOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Cancel Appointment</DialogTitle>
          </DialogHeader>
          
          {selectedAppointment && (
            <div className="space-y-4 py-4">
              <div className="p-3 bg-gray-50 rounded-md">
                <div className="font-medium">{format(new Date(selectedAppointment.startTime), 'MMMM d, yyyy')}</div>
                <div className="text-sm text-gray-500">
                  {format(new Date(selectedAppointment.startTime), 'h:mm a')} - {format(new Date(selectedAppointment.endTime), 'h:mm a')}
                </div>
                <div className="mt-2 flex items-center">
                  <User className="h-4 w-4 text-gray-500 mr-1" />
                  <span className="text-sm">{getUserDetails(selectedAppointment.userId).name}</span>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="cancel-reason">Reason for Cancellation</Label>
                <Textarea
                  id="cancel-reason"
                  placeholder="Please provide a reason for canceling this appointment..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="min-h-[100px]"
                />
              </div>
              
              <div className="bg-red-50 p-3 rounded-md border border-red-200 text-sm text-red-800">
                <p className="font-medium mb-1">Warning:</p>
                <p>Canceling this appointment will notify the client. They will need to schedule a new appointment if they still want coaching.</p>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsCancelOpen(false);
                setSelectedAppointment(null);
                setCancelReason("");
              }}
            >
              Back
            </Button>
            <Button 
              variant="destructive"
              onClick={handleCancelAppointment}
              disabled={!cancelReason.trim() || cancelAppointment.isPending}
            >
              {cancelAppointment.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Canceling...
                </>
              ) : (
                'Cancel Appointment'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
