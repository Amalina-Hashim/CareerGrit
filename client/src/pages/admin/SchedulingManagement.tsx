import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import {
  Search,
  Calendar as CalendarIcon,
  Clock,
  MoreHorizontal,
  Edit,
  Trash2,
  CalendarX,
  MessageSquare,
  CheckCircle,
  CalendarDays,
  User,
  Filter
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { format } from "date-fns";

export default function SchedulingManagement() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState<Date | undefined>(undefined);
  const [isViewDetailsOpen, setIsViewDetailsOpen] = useState(false);
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [isNotifyOpen, setIsNotifyOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedTime, setSelectedTime] = useState<string | undefined>(undefined);
  const [cancelReason, setCancelReason] = useState("");
  const [notificationMessage, setNotificationMessage] = useState("");

  // Fetch all appointments
  const { data: appointments, isLoading: appointmentsLoading } = useQuery({
    queryKey: ["/api/appointments"],
  });

  // Fetch all users
  const { data: users } = useQuery({
    queryKey: ["/api/users"],
  });

  // Fetch all coach profiles
  const { data: coachProfiles } = useQuery({
    queryKey: ["/api/coach-profiles"],
  });

  // Update appointment mutation
  const updateAppointment = useMutation({
    mutationFn: async (data: any) => {
      const { id, ...updateData } = data;
      const res = await apiRequest("PUT", `/api/appointments/${id}`, updateData);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({
        title: "Appointment Updated",
        description: "The appointment has been updated successfully.",
        variant: "default",
      });
      setIsRescheduleOpen(false);
      setSelectedAppointment(null);
      setSelectedDate(undefined);
      setSelectedTime(undefined);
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
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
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

  // Send notification mutation (mocked)
  const sendNotification = useMutation({
    mutationFn: async (data: any) => {
      // This would be an actual API call in a real implementation
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({ success: true });
        }, 1000);
      });
    },
    onSuccess: () => {
      toast({
        title: "Notification Sent",
        description: "The notification has been sent successfully.",
        variant: "default",
      });
      setIsNotifyOpen(false);
      setSelectedAppointment(null);
      setNotificationMessage("");
    }
  });

  // Handle rescheduling appointment
  const handleRescheduleAppointment = () => {
    if (!selectedAppointment || !selectedDate || !selectedTime) {
      toast({
        title: "Missing Information",
        description: "Please select a date and time for rescheduling.",
        variant: "destructive",
      });
      return;
    }

    // Parse the time slot (format: "HH:MM")
    const [hours, minutes] = selectedTime.split(":").map(Number);
    
    // Create start time
    const startTime = new Date(selectedDate);
    startTime.setHours(hours, minutes, 0, 0);
    
    // Create end time (1 hour later)
    const endTime = new Date(startTime);
    endTime.setHours(endTime.getHours() + 1);

    updateAppointment.mutate({
      id: selectedAppointment.id,
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      notes: `Rescheduled from ${format(new Date(selectedAppointment.startTime), 'PPP p')}`
    });
  };

  // Handle canceling appointment
  const handleCancelAppointment = () => {
    if (!selectedAppointment) return;
    
    cancelAppointment.mutate({
      id: selectedAppointment.id,
      reason: cancelReason
    });
  };

  // Handle sending notification
  const handleSendNotification = () => {
    if (!selectedAppointment || !notificationMessage.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter a notification message.",
        variant: "destructive",
      });
      return;
    }
    
    sendNotification.mutate({
      appointmentId: selectedAppointment.id,
      message: notificationMessage,
      userId: selectedAppointment.userId,
      coachId: selectedAppointment.coachId
    });
  };

  // Get available time slots for selected date
  const getAvailableTimeSlots = () => {
    // In a real implementation, this would fetch available slots from the backend
    // Here we're just providing some mock slots
    return [
      "09:00", "10:00", "11:00", 
      "13:00", "14:00", "15:00", "16:00"
    ];
  };

  // Format time string for display (24h -> 12h format)
  const formatTimeDisplay = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
  };

  // Get user and coach information for an appointment
  const getAppointmentParticipants = (appointment: any) => {
    const user = users?.find((u: any) => u.id === appointment.userId);
    const coachProfile = coachProfiles?.find((c: any) => c.id === appointment.coachId);
    const coach = coachProfile ? users?.find((u: any) => u.id === coachProfile.userId) : null;
    
    return {
      user: user ? {
        name: `${user.firstName} ${user.lastName}`,
        email: user.email,
        initials: `${user.firstName[0]}${user.lastName[0]}`
      } : {
        name: "Unknown User",
        email: "",
        initials: "??"
      },
      coach: coach ? {
        name: `${coach.firstName} ${coach.lastName}`,
        email: coach.email,
        initials: `${coach.firstName[0]}${coach.lastName[0]}`
      } : {
        name: "Unknown Coach",
        email: "",
        initials: "??"
      }
    };
  };

  // Get status badge for appointment
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "scheduled":
        return (
          <Badge className="bg-blue-100 text-blue-800">
            <CalendarIcon className="h-3 w-3 mr-1" />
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
    const { user, coach } = getAppointmentParticipants(appointment);
    
    const matchesSearch = 
      user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      coach.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      coach.email.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || appointment.status === statusFilter;
    
    const matchesDate = !dateFilter || 
      format(new Date(appointment.startTime), 'yyyy-MM-dd') === 
      format(dateFilter, 'yyyy-MM-dd');
    
    return matchesSearch && matchesStatus && matchesDate;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Scheduling Management</h1>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row justify-between space-y-4 md:space-y-0 md:space-x-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by user or coach name..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[160px]">
                  <div className="flex items-center">
                    <Filter className="mr-2 h-4 w-4" />
                    <span>Status</span>
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="canceled">Canceled</SelectItem>
                </SelectContent>
              </Select>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <CalendarIcon className="h-4 w-4 text-gray-400" />
                </div>
                <input
                  type="date"
                  className="pl-10 pr-4 py-2 border rounded-md w-full sm:w-auto"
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

          {appointmentsLoading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-12 bg-gray-200 rounded"></div>
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-16 bg-gray-200 rounded"></div>
              ))}
            </div>
          ) : filteredAppointments && filteredAppointments.length > 0 ? (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date & Time</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Coach</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAppointments.map((appointment: any) => {
                    const { user, coach } = getAppointmentParticipants(appointment);
                    const startTime = new Date(appointment.startTime);
                    const endTime = new Date(appointment.endTime);
                    
                    return (
                      <TableRow key={appointment.id}>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="font-medium">{format(startTime, 'MMMM d, yyyy')}</div>
                            <div className="text-sm text-gray-500">
                              {format(startTime, 'h:mm a')} - {format(endTime, 'h:mm a')}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-8 w-8 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-sm">
                              {user.initials}
                            </div>
                            <div className="ml-3">
                              <div className="text-sm font-medium">{user.name}</div>
                              <div className="text-xs text-gray-500">{user.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-8 w-8 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-sm">
                              {coach.initials}
                            </div>
                            <div className="ml-3">
                              <div className="text-sm font-medium">{coach.name}</div>
                              <div className="text-xs text-gray-500">{coach.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(appointment.status)}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                                <span className="sr-only">Open menu</span>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuItem 
                                className="cursor-pointer"
                                onClick={() => {
                                  setSelectedAppointment(appointment);
                                  setIsViewDetailsOpen(true);
                                }}
                              >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                <span>View Details</span>
                              </DropdownMenuItem>
                              
                              {appointment.status === "scheduled" && (
                                <>
                                  <DropdownMenuItem 
                                    className="cursor-pointer"
                                    onClick={() => {
                                      setSelectedAppointment(appointment);
                                      setIsRescheduleOpen(true);
                                    }}
                                  >
                                    <Edit className="mr-2 h-4 w-4" />
                                    <span>Reschedule</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    className="cursor-pointer"
                                    onClick={() => {
                                      setSelectedAppointment(appointment);
                                      setIsNotifyOpen(true);
                                    }}
                                  >
                                    <MessageSquare className="mr-2 h-4 w-4" />
                                    <span>Send Notification</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem 
                                    className="cursor-pointer text-red-600 focus:text-red-600"
                                    onClick={() => {
                                      setSelectedAppointment(appointment);
                                      setIsCancelOpen(true);
                                    }}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    <span>Cancel Appointment</span>
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 bg-gray-50 rounded-md">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-100 mb-4">
                <CalendarDays className="h-6 w-6 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">No Appointments Found</h3>
              <p className="text-gray-500 max-w-sm mx-auto mb-4">
                {(searchQuery || statusFilter !== "all" || dateFilter)
                  ? "No appointments match your search criteria. Try adjusting your filters."
                  : "There are currently no appointments in the system."}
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

      {/* View Appointment Details Dialog */}
      <Dialog open={isViewDetailsOpen} onOpenChange={setIsViewDetailsOpen}>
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <div className="text-sm text-gray-500 mb-2">User</div>
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                        {getAppointmentParticipants(selectedAppointment).user.initials}
                      </div>
                      <div className="ml-3">
                        <div className="font-medium">{getAppointmentParticipants(selectedAppointment).user.name}</div>
                        <div className="text-sm text-gray-500">{getAppointmentParticipants(selectedAppointment).user.email}</div>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="text-sm text-gray-500 mb-2">Coach</div>
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                        {getAppointmentParticipants(selectedAppointment).coach.initials}
                      </div>
                      <div className="ml-3">
                        <div className="font-medium">{getAppointmentParticipants(selectedAppointment).coach.name}</div>
                        <div className="text-sm text-gray-500">{getAppointmentParticipants(selectedAppointment).coach.email}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {selectedAppointment.notes && (
                <div className="border-t pt-4">
                  <div className="text-sm text-gray-500 mb-1">Notes</div>
                  <div className="text-gray-700 bg-gray-50 p-3 rounded-md">
                    {selectedAppointment.notes}
                  </div>
                </div>
              )}
              
              {selectedAppointment.feedback && selectedAppointment.status === "completed" && (
                <div className="border-t pt-4">
                  <div className="text-sm text-gray-500 mb-1">Feedback</div>
                  <div className="text-gray-700 bg-gray-50 p-3 rounded-md">
                    {selectedAppointment.feedback}
                  </div>
                </div>
              )}
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsViewDetailsOpen(false);
                setSelectedAppointment(null);
              }}
            >
              Close
            </Button>
            {selectedAppointment && selectedAppointment.status === "scheduled" && (
              <Button 
                className="bg-[#4A90E2] hover:bg-opacity-90"
                onClick={() => {
                  setIsViewDetailsOpen(false);
                  setIsRescheduleOpen(true);
                }}
              >
                <Edit className="mr-2 h-4 w-4" />
                Reschedule
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reschedule Appointment Dialog */}
      <Dialog open={isRescheduleOpen} onOpenChange={setIsRescheduleOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Reschedule Appointment</DialogTitle>
          </DialogHeader>
          
          {selectedAppointment && (
            <div className="grid gap-6 py-4">
              <div className="space-y-2">
                <Label>Current Appointment</Label>
                <div className="p-3 bg-gray-50 rounded-md">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{format(new Date(selectedAppointment.startTime), 'MMMM d, yyyy')}</div>
                      <div className="text-sm text-gray-500">
                        {format(new Date(selectedAppointment.startTime), 'h:mm a')} - {format(new Date(selectedAppointment.endTime), 'h:mm a')}
                      </div>
                    </div>
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-8 w-8 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-sm mr-3">
                        {getAppointmentParticipants(selectedAppointment).user.initials}
                      </div>
                      <div className="flex-shrink-0 h-8 w-8 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-sm">
                        {getAppointmentParticipants(selectedAppointment).coach.initials}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Select New Date</Label>
                  <div className="border rounded-md p-3">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={setSelectedDate}
                      disabled={(date) => {
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        return date < today;
                      }}
                      className="mx-auto"
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label>Select New Time</Label>
                  
                  {!selectedDate ? (
                    <div className="border rounded-md p-8 text-center bg-gray-50">
                      <CalendarDays className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-gray-500">Please select a date to see available time slots</p>
                    </div>
                  ) : (
                    <div className="border rounded-md p-4 grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto">
                      {getAvailableTimeSlots().map((time, index) => (
                        <Button
                          key={index}
                          variant={selectedTime === time ? "default" : "outline"}
                          className={selectedTime === time ? "bg-[#4A90E2] text-white" : ""}
                          onClick={() => setSelectedTime(time)}
                        >
                          <Clock className="h-3 w-3 mr-1" />
                          {formatTimeDisplay(time)}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center">
                  <User className="h-4 w-4 text-gray-500 mr-2" />
                  <Label>Participants</Label>
                </div>
                
                <div className="flex space-x-4">
                  <div className="border rounded-md p-3 flex-1">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                        {getAppointmentParticipants(selectedAppointment).user.initials}
                      </div>
                      <div className="ml-3">
                        <div className="font-medium">{getAppointmentParticipants(selectedAppointment).user.name}</div>
                        <div className="text-sm text-gray-500">User</div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="border rounded-md p-3 flex-1">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                        {getAppointmentParticipants(selectedAppointment).coach.initials}
                      </div>
                      <div className="ml-3">
                        <div className="font-medium">{getAppointmentParticipants(selectedAppointment).coach.name}</div>
                        <div className="text-sm text-gray-500">Coach</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="bg-amber-50 p-3 rounded-md border border-amber-200 text-sm text-amber-800">
                Rescheduling will notify both the user and coach of the change. Make sure the new time works for both parties.
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsRescheduleOpen(false);
                setSelectedAppointment(null);
                setSelectedDate(undefined);
                setSelectedTime(undefined);
              }}
            >
              Cancel
            </Button>
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={handleRescheduleAppointment}
              disabled={!selectedDate || !selectedTime || updateAppointment.isPending}
            >
              {updateAppointment.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Rescheduling...
                </>
              ) : (
                'Confirm Reschedule'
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
                  <div className="flex-shrink-0 h-6 w-6 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-xs mr-2">
                    {getAppointmentParticipants(selectedAppointment).user.initials}
                  </div>
                  <span className="text-sm">{getAppointmentParticipants(selectedAppointment).user.name}</span>
                  <span className="mx-2 text-sm text-gray-500">with</span>
                  <div className="flex-shrink-0 h-6 w-6 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-xs mr-2">
                    {getAppointmentParticipants(selectedAppointment).coach.initials}
                  </div>
                  <span className="text-sm">{getAppointmentParticipants(selectedAppointment).coach.name}</span>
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
                <p>Canceling this appointment will notify both the user and coach. The user will need to schedule a new appointment if they still want coaching.</p>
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

      {/* Send Notification Dialog */}
      <Dialog open={isNotifyOpen} onOpenChange={setIsNotifyOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Send Notification</DialogTitle>
          </DialogHeader>
          
          {selectedAppointment && (
            <div className="space-y-4 py-4">
              <div className="space-y-1">
                <div className="text-sm text-gray-500">Appointment</div>
                <div className="font-medium">
                  {format(new Date(selectedAppointment.startTime), 'MMMM d, yyyy')} at {format(new Date(selectedAppointment.startTime), 'h:mm a')}
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Recipients</Label>
                <div className="flex space-x-3">
                  <div className="flex items-center bg-gray-50 px-3 py-2 rounded-md">
                    <div className="flex-shrink-0 h-6 w-6 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-xs mr-2">
                      {getAppointmentParticipants(selectedAppointment).user.initials}
                    </div>
                    <span className="text-sm">{getAppointmentParticipants(selectedAppointment).user.name}</span>
                  </div>
                  <div className="flex items-center bg-gray-50 px-3 py-2 rounded-md">
                    <div className="flex-shrink-0 h-6 w-6 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-xs mr-2">
                      {getAppointmentParticipants(selectedAppointment).coach.initials}
                    </div>
                    <span className="text-sm">{getAppointmentParticipants(selectedAppointment).coach.name}</span>
                  </div>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="notification-message">Notification Message</Label>
                <Textarea
                  id="notification-message"
                  placeholder="Type your notification message here..."
                  value={notificationMessage}
                  onChange={(e) => setNotificationMessage(e.target.value)}
                  className="min-h-[100px]"
                />
              </div>
              
              <div className="bg-blue-50 p-3 rounded-md border border-blue-200 text-sm text-blue-800">
                This notification will be sent to both the user and coach via email and in-app notification.
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsNotifyOpen(false);
                setSelectedAppointment(null);
                setNotificationMessage("");
              }}
            >
              Cancel
            </Button>
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={handleSendNotification}
              disabled={!notificationMessage.trim() || sendNotification.isPending}
            >
              {sendNotification.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Sending...
                </>
              ) : (
                'Send Notification'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
