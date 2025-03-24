import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  ArrowUpRight,
  CheckCircle,
  XCircle,
  BarChart2,
  ChevronRight,
  Award,
  Lightbulb,
  Calendar,
  FileText,
  User,
  Clock,
  BarChart
} from "lucide-react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";

export default function UserProgress() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [isUserDetailsOpen, setIsUserDetailsOpen] = useState(false);
  const [isAssessmentsOpen, setIsAssessmentsOpen] = useState(false);
  const [isRecommendationsOpen, setIsRecommendationsOpen] = useState(false);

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

  // Fetch all users
  const { data: users } = useQuery({
    queryKey: ["/api/users"],
  });

  // Fetch all assessment results
  const { data: allAssessmentResults } = useQuery({
    queryKey: ["/api/assessment-results"],
    enabled: coachProfile?.isApproved
  });

  // Fetch all user recommendations
  const { data: allUserRecommendations } = useQuery({
    queryKey: ["/api/recommendations"],
    enabled: coachProfile?.isApproved
  });

  // Fetch all achievements
  const { data: allAchievements } = useQuery({
    queryKey: ["/api/achievements"],
    enabled: coachProfile?.isApproved
  });

  // Get a list of client users based on coach appointments
  const getClientList = () => {
    if (!appointments || !users) return [];
    
    // Extract unique user IDs from appointments
    const clientIds = appointments.reduce((acc: number[], appointment: any) => {
      if (!acc.includes(appointment.userId)) {
        acc.push(appointment.userId);
      }
      return acc;
    }, []);
    
    // Get full user information for each client
    return users
      .filter((user: any) => clientIds.includes(user.id))
      .map((user: any) => ({
        ...user,
        completedSessions: appointments.filter((a: any) => a.userId === user.id && a.status === "completed").length,
        scheduledSessions: appointments.filter((a: any) => a.userId === user.id && a.status === "scheduled").length,
        lastSession: appointments
          .filter((a: any) => a.userId === user.id && a.status === "completed")
          .sort((a: any, b: any) => new Date(b.endTime).getTime() - new Date(a.endTime).getTime())[0],
        nextSession: appointments
          .filter((a: any) => a.userId === user.id && a.status === "scheduled" && new Date(a.startTime) > new Date())
          .sort((a: any, b: any) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())[0]
      }));
  };

  // Get user's assessment results
  const getUserAssessmentResults = (userId: number) => {
    return allAssessmentResults?.filter((result: any) => result.userId === userId) || [];
  };

  // Get user's recommendations
  const getUserRecommendations = (userId: number) => {
    return allUserRecommendations?.filter((rec: any) => rec.userId === userId) || [];
  };

  // Get user's achievements (mock function as this isn't in our data model)
  const getUserAchievements = (userId: number) => {
    // This is a mock function until we have actual user achievement data
    return [];
  };

  // Format date for display
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  // Format time for display
  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  // Filter clients based on search query
  const filteredClients = getClientList().filter((client: any) => {
    const fullName = `${client.firstName} ${client.lastName}`.toLowerCase();
    const email = client.email.toLowerCase();
    return fullName.includes(searchQuery.toLowerCase()) || email.includes(searchQuery.toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">User Progress</h1>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search clients by name or email..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {profileLoading || appointmentsLoading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-12 bg-gray-200 rounded"></div>
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-16 bg-gray-200 rounded"></div>
              ))}
            </div>
          ) : filteredClients.length > 0 ? (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead>Progress</TableHead>
                    <TableHead>Sessions</TableHead>
                    <TableHead>Next Session</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredClients.map((client: any) => (
                    <TableRow key={client.id}>
                      <TableCell>
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                            {client.firstName[0]}{client.lastName[0]}
                          </div>
                          <div className="ml-4">
                            <div className="font-medium">{client.firstName} {client.lastName}</div>
                            <div className="text-sm text-gray-500">{client.email}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col w-full max-w-[150px]">
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-sm font-medium">Readiness</span>
                            <span className="text-xs">{client.careerReadinessScore || 0}%</span>
                          </div>
                          <Progress value={client.careerReadinessScore || 0} className="h-2" />
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-2">
                          <div className="text-center">
                            <div className="text-lg font-medium">{client.completedSessions}</div>
                            <div className="text-xs text-gray-500">Completed</div>
                          </div>
                          <div className="text-center">
                            <div className="text-lg font-medium">{client.scheduledSessions}</div>
                            <div className="text-xs text-gray-500">Upcoming</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {client.nextSession ? (
                          <div>
                            <div className="font-medium">{formatDate(client.nextSession.startTime)}</div>
                            <div className="text-sm text-gray-500">{formatTime(client.nextSession.startTime)}</div>
                          </div>
                        ) : (
                          <span className="text-gray-500 text-sm">No upcoming sessions</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          className="bg-[#4A90E2] hover:bg-opacity-90"
                          onClick={() => {
                            setSelectedUser(client);
                            setIsUserDetailsOpen(true);
                          }}
                        >
                          View Progress
                          <ArrowUpRight className="ml-2 h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 bg-gray-50 rounded-md">
              <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">No Clients Found</h3>
              <p className="text-gray-500 max-w-sm mx-auto mb-4">
                {searchQuery
                  ? "No clients match your search criteria. Try adjusting your search."
                  : "You don't have any clients yet. Clients will appear here once they schedule a session with you."}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* User Details Dialog */}
      <Dialog open={isUserDetailsOpen} onOpenChange={setIsUserDetailsOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Client Progress</DialogTitle>
          </DialogHeader>
          
          {selectedUser && (
            <div className="space-y-6 py-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between">
                <div className="flex items-center">
                  <div className="flex-shrink-0 h-12 w-12 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                    {selectedUser.firstName[0]}{selectedUser.lastName[0]}
                  </div>
                  <div className="ml-4">
                    <h2 className="text-xl font-bold">{selectedUser.firstName} {selectedUser.lastName}</h2>
                    <p className="text-gray-500">{selectedUser.email}</p>
                  </div>
                </div>
                <div className="mt-4 md:mt-0 flex space-x-2">
                  <Button 
                    variant="outline"
                    onClick={() => {
                      setIsUserDetailsOpen(false);
                      setIsAssessmentsOpen(true);
                    }}
                  >
                    <ClipboardList className="mr-2 h-4 w-4" />
                    Assessments
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => {
                      setIsUserDetailsOpen(false);
                      setIsRecommendationsOpen(true);
                    }}
                  >
                    <Lightbulb className="mr-2 h-4 w-4" />
                    Actions
                  </Button>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium text-gray-500">Readiness Score</h3>
                      <BarChart className="h-4 w-4 text-[#4A90E2]" />
                    </div>
                    <div className="mt-2">
                      <div className="text-3xl font-bold">{selectedUser.careerReadinessScore || 0}%</div>
                      <Progress value={selectedUser.careerReadinessScore || 0} className="h-2 mt-2" />
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium text-gray-500">Completed Sessions</h3>
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    </div>
                    <div className="mt-2">
                      <div className="text-3xl font-bold">{selectedUser.completedSessions}</div>
                      <p className="text-sm text-gray-500 mt-1">
                        {selectedUser.lastSession 
                          ? `Last session: ${formatDate(selectedUser.lastSession.endTime)}` 
                          : "No completed sessions"}
                      </p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium text-gray-500">Upcoming Sessions</h3>
                      <Calendar className="h-4 w-4 text-[#4A90E2]" />
                    </div>
                    <div className="mt-2">
                      <div className="text-3xl font-bold">{selectedUser.scheduledSessions}</div>
                      <p className="text-sm text-gray-500 mt-1">
                        {selectedUser.nextSession 
                          ? `Next: ${formatDate(selectedUser.nextSession.startTime)}` 
                          : "No upcoming sessions"}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
              
              <div>
                <Tabs defaultValue="activities">
                  <TabsList className="mb-4">
                    <TabsTrigger value="activities">Recent Activities</TabsTrigger>
                    <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
                    <TabsTrigger value="achievements">Achievements</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="activities" className="space-y-4">
                    <Card>
                      <CardContent className="p-4">
                        <h3 className="font-medium text-lg mb-4">Recent Activities</h3>
                        <div className="space-y-4">
                          {appointments
                            ?.filter((a: any) => a.userId === selectedUser.id)
                            .sort((a: any, b: any) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
                            .slice(0, 5)
                            .map((appointment: any) => (
                              <div 
                                key={appointment.id} 
                                className="flex items-start p-3 rounded-md bg-gray-50"
                              >
                                <div className={`p-2 rounded-full mr-3 ${
                                  appointment.status === "completed" 
                                    ? "bg-green-100" 
                                    : appointment.status === "canceled"
                                    ? "bg-red-100"
                                    : "bg-blue-100"
                                }`}>
                                  {appointment.status === "completed" 
                                    ? <CheckCircle className="h-5 w-5 text-green-600" />
                                    : appointment.status === "canceled"
                                    ? <XCircle className="h-5 w-5 text-red-600" />
                                    : <Calendar className="h-5 w-5 text-blue-600" />
                                  }
                                </div>
                                <div className="flex-1">
                                  <div className="flex justify-between items-start">
                                    <div>
                                      <h4 className="font-medium">
                                        {appointment.status === "completed" 
                                          ? "Completed coaching session" 
                                          : appointment.status === "canceled"
                                          ? "Canceled coaching session"
                                          : "Scheduled coaching session"
                                        }
                                      </h4>
                                      <p className="text-sm text-gray-500">
                                        {formatDate(appointment.startTime)} at {formatTime(appointment.startTime)}
                                      </p>
                                    </div>
                                    <Badge className={
                                      appointment.status === "completed" 
                                        ? "bg-green-100 text-green-800" 
                                        : appointment.status === "canceled"
                                        ? "bg-red-100 text-red-800"
                                        : "bg-blue-100 text-blue-800"
                                    }>
                                      {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                                    </Badge>
                                  </div>
                                  {appointment.feedback && (
                                    <div className="mt-2 p-2 bg-blue-50 text-sm rounded">
                                      <p className="font-medium text-xs text-blue-600 mb-1">Your feedback:</p>
                                      <p className="text-gray-700">{appointment.feedback}</p>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          
                          {(!appointments || appointments.filter((a: any) => a.userId === selectedUser.id).length === 0) && (
                            <div className="text-center py-6 text-gray-500">
                              No recorded activities for this client
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                  
                  <TabsContent value="recommendations" className="space-y-4">
                    <Card>
                      <CardContent className="p-4">
                        <h3 className="font-medium text-lg mb-4">Assigned Recommendations</h3>
                        <div className="space-y-3">
                          {getUserRecommendations(selectedUser.id)?.length > 0 ? (
                            getUserRecommendations(selectedUser.id).map((rec: any) => (
                              <div 
                                key={rec.id} 
                                className="flex items-center justify-between p-3 rounded-md bg-gray-50"
                              >
                                <div className="flex items-center">
                                  <div className="p-2 rounded-full bg-blue-100 mr-3">
                                    <Lightbulb className="h-5 w-5 text-blue-600" />
                                  </div>
                                  <div>
                                    <h4 className="font-medium">{rec.title}</h4>
                                    <p className="text-sm text-gray-500">{rec.description}</p>
                                  </div>
                                </div>
                                <div className="flex items-center">
                                  <div className="flex items-center mr-4">
                                    <Clock className="h-4 w-4 text-gray-400 mr-1" />
                                    <span className="text-sm text-gray-500">{rec.estimatedTimeMinutes} min</span>
                                  </div>
                                  {rec.isCompleted ? (
                                    <Badge className="bg-green-100 text-green-800">
                                      <CheckCircle className="h-3 w-3 mr-1" />
                                      Completed
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="bg-gray-100">
                                      Pending
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="text-center py-6 text-gray-500">
                              No recommendations assigned to this client
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                  
                  <TabsContent value="achievements" className="space-y-4">
                    <Card>
                      <CardContent className="p-4">
                        <h3 className="font-medium text-lg mb-4">Client Achievements</h3>
                        <div className="space-y-3">
                          {getUserAchievements(selectedUser.id)?.length > 0 ? (
                            getUserAchievements(selectedUser.id).map((achievement: any) => (
                              <div 
                                key={achievement.id} 
                                className="flex items-center p-3 rounded-md bg-gray-50"
                              >
                                <div className="p-2 rounded-full bg-yellow-100 mr-3">
                                  <Award className="h-5 w-5 text-yellow-600" />
                                </div>
                                <div>
                                  <h4 className="font-medium">{achievement.title}</h4>
                                  <p className="text-sm text-gray-500">{achievement.description}</p>
                                </div>
                                <div className="ml-auto text-sm text-gray-500">
                                  {formatDate(achievement.earnedAt)}
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="text-center py-6 text-gray-500">
                              No achievements earned yet
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsUserDetailsOpen(false);
                setSelectedUser(null);
              }}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assessments Dialog */}
      <Dialog open={isAssessmentsOpen} onOpenChange={setIsAssessmentsOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assessment Results</DialogTitle>
          </DialogHeader>
          
          {selectedUser && (
            <div className="space-y-6 py-4">
              <div className="flex items-center">
                <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                  {selectedUser.firstName[0]}{selectedUser.lastName[0]}
                </div>
                <div className="ml-3">
                  <div className="font-medium">{selectedUser.firstName} {selectedUser.lastName}</div>
                  <div className="text-sm text-gray-500">{selectedUser.email}</div>
                </div>
              </div>
              
              <div className="space-y-4">
                <h3 className="text-lg font-medium">Assessment History</h3>
                
                {getUserAssessmentResults(selectedUser.id)?.length > 0 ? (
                  getUserAssessmentResults(selectedUser.id)
                    .sort((a: any, b: any) => new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime())
                    .map((result: any) => (
                      <Card key={result.id}>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-medium">Career Readiness Assessment</h4>
                              <p className="text-sm text-gray-500">
                                {result.completedAt 
                                  ? `Completed on ${formatDate(result.completedAt)}` 
                                  : "In progress"}
                              </p>
                            </div>
                            <Badge className={
                              result.status === "completed" 
                                ? "bg-green-100 text-green-800" 
                                : result.status === "in_progress"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-gray-100 text-gray-800"
                            }>
                              {result.status === "completed" 
                                ? "Completed" 
                                : result.status === "in_progress"
                                ? "In Progress"
                                : "Not Started"}
                            </Badge>
                          </div>
                          
                          {result.status === "completed" && (
                            <div className="mt-4">
                              <div className="flex justify-between mb-1">
                                <span className="text-sm font-medium">Score</span>
                                <span className="text-sm text-gray-500">{result.score}%</span>
                              </div>
                              <Progress value={result.score} className="h-2" />
                              
                              <div className="mt-4 space-y-2">
                                <div className="text-sm font-medium">Key Insights</div>
                                <div className="text-sm text-gray-700 p-3 bg-gray-50 rounded-md">
                                  {/* This would show actual insights from the assessment */}
                                  <p>Based on the assessment results, this client shows strengths in analytical thinking and communication skills, but may need additional support in networking and interview preparation.</p>
                                </div>
                              </div>
                            </div>
                          )}
                          
                          {result.status !== "completed" && (
                            <div className="mt-4 text-sm text-amber-600 p-3 bg-amber-50 rounded-md">
                              This assessment is still in progress. Results will be available once completed.
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))
                ) : (
                  <div className="text-center py-6 bg-gray-50 rounded-md">
                    <ClipboardList className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                    <h3 className="text-lg font-medium text-gray-900 mb-1">No Assessments Taken</h3>
                    <p className="text-gray-500">
                      This client hasn't taken any assessments yet.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsAssessmentsOpen(false);
                setIsUserDetailsOpen(true);
              }}
            >
              Back to User Profile
            </Button>
            <Button 
              onClick={() => {
                setIsAssessmentsOpen(false);
                setSelectedUser(null);
              }}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Recommendations Dialog */}
      <Dialog open={isRecommendationsOpen} onOpenChange={setIsRecommendationsOpen}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Action Recommendations</DialogTitle>
          </DialogHeader>
          
          {selectedUser && (
            <div className="space-y-6 py-4">
              <div className="flex items-center">
                <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                  {selectedUser.firstName[0]}{selectedUser.lastName[0]}
                </div>
                <div className="ml-3">
                  <div className="font-medium">{selectedUser.firstName} {selectedUser.lastName}</div>
                  <div className="text-sm text-gray-500">{selectedUser.email}</div>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-medium">Assigned Actions</h3>
                  <Badge variant="outline">
                    {getUserRecommendations(selectedUser.id)?.filter((r: any) => r.isCompleted).length || 0}
                    /{getUserRecommendations(selectedUser.id)?.length || 0} Completed
                  </Badge>
                </div>
                
                {getUserRecommendations(selectedUser.id)?.length > 0 ? (
                  <div className="space-y-3">
                    {getUserRecommendations(selectedUser.id).map((rec: any) => (
                      <Card key={rec.id}>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start">
                            <div className="flex items-start">
                              <div className={`p-2 rounded-full mr-3 ${
                                rec.category === "skills" 
                                  ? "bg-blue-100" 
                                  : rec.category === "networking"
                                  ? "bg-purple-100"
                                  : "bg-amber-100"
                              }`}>
                                {rec.category === "skills" 
                                  ? <FileText className="h-5 w-5 text-blue-600" />
                                  : rec.category === "networking"
                                  ? <User className="h-5 w-5 text-purple-600" />
                                  : <Lightbulb className="h-5 w-5 text-amber-600" />
                                }
                              </div>
                              <div>
                                <h4 className="font-medium">{rec.title}</h4>
                                <p className="text-sm text-gray-500 mt-1">{rec.description}</p>
                                <div className="flex items-center mt-2">
                                  <Badge className={
                                    rec.priority === "critical" 
                                      ? "bg-red-100 text-red-800" 
                                      : rec.priority === "high"
                                      ? "bg-blue-100 text-blue-800"
                                      : rec.priority === "medium"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-gray-100 text-gray-800"
                                  }>
                                    {rec.priority.charAt(0).toUpperCase() + rec.priority.slice(1)}
                                  </Badge>
                                  <div className="flex items-center ml-3 text-sm text-gray-500">
                                    <Clock className="h-3 w-3 mr-1" />
                                    {rec.estimatedTimeMinutes} min
                                  </div>
                                </div>
                              </div>
                            </div>
                            
                            <div>
                              {rec.isCompleted ? (
                                <Badge className="bg-green-100 text-green-800">
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Completed
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="bg-gray-100">
                                  Pending
                                </Badge>
                              )}
                            </div>
                          </div>
                          
                          {rec.isCompleted && rec.completedAt && (
                            <div className="mt-3 text-sm text-gray-500">
                              Completed on {formatDate(rec.completedAt)}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 bg-gray-50 rounded-md">
                    <Lightbulb className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                    <h3 className="text-lg font-medium text-gray-900 mb-1">No Recommendations</h3>
                    <p className="text-gray-500">
                      This client hasn't been assigned any action recommendations yet.
                    </p>
                  </div>
                )}
                
                <div className="bg-blue-50 p-4 rounded-md text-sm text-blue-800">
                  <p className="font-medium mb-1">Coach Guidance:</p>
                  <p>
                    Recommendations are automatically assigned based on assessment results, but you can discuss these with your client during coaching sessions to help them prioritize actions that align with their immediate career goals.
                  </p>
                </div>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsRecommendationsOpen(false);
                setIsUserDetailsOpen(true);
              }}
            >
              Back to User Profile
            </Button>
            <Button 
              onClick={() => {
                setIsRecommendationsOpen(false);
                setSelectedUser(null);
              }}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
