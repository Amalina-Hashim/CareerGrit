import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, Calendar, Star, ArrowUp, ArrowDown, Clock } from "lucide-react";

export default function CoachDashboard() {
  const { user } = useAuth();

  // Fetch coach profile
  const { data: coachProfile, isLoading: profileLoading } = useQuery({
    queryKey: ["/api/coach-profiles"],
    select: (data) => data.find((profile) => profile.userId === user?.id),
  });

  // Fetch appointments for this coach
  const { data: appointments, isLoading: appointmentsLoading } = useQuery({
    queryKey: coachProfile ? [`/api/coaches/${coachProfile.id}/appointments`] : null,
    enabled: !!coachProfile,
  });

  // Calculate stats
  const assignedUsers = appointments?.reduce((acc, curr) => {
    if (!acc.includes(curr.userId)) {
      acc.push(curr.userId);
    }
    return acc;
  }, [])?.length || 0;

  const upcomingSessions = appointments?.filter(
    (a) => a.status === "scheduled" && new Date(a.startTime) > new Date()
  )?.length || 0;

  const rating = coachProfile?.rating || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Coach Dashboard</h1>
        <div className="mt-4 md:mt-0">
          <Link href="/coach/appointments">
            <Button className="bg-[#4A90E2] text-white hover:bg-opacity-90">
              <Calendar className="mr-2 h-4 w-4" />
              Manage Appointments
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-blue-100 text-[#4A90E2]">
                <Users className="h-6 w-6" />
              </div>
              <div className="ml-4">
                <p className="text-gray-500 text-sm">Assigned Users</p>
                <p className="text-2xl font-semibold text-[#4A4A4A]">
                  {profileLoading || appointmentsLoading ? "..." : assignedUsers}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex items-center">
                <span className="text-green-500 text-sm font-medium flex items-center">
                  <ArrowUp className="h-3 w-3 mr-1" />
                  5%
                </span>
                <span className="text-gray-500 text-sm ml-2">from last month</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-green-100 text-green-600">
                <Calendar className="h-6 w-6" />
              </div>
              <div className="ml-4">
                <p className="text-gray-500 text-sm">Upcoming Sessions</p>
                <p className="text-2xl font-semibold text-[#4A4A4A]">
                  {profileLoading || appointmentsLoading ? "..." : upcomingSessions}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex items-center">
                <span className="text-green-500 text-sm font-medium flex items-center">
                  <ArrowUp className="h-3 w-3 mr-1" />
                  12%
                </span>
                <span className="text-gray-500 text-sm ml-2">from last month</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-yellow-100 text-yellow-600">
                <Star className="h-6 w-6" />
              </div>
              <div className="ml-4">
                <p className="text-gray-500 text-sm">Feedback Score</p>
                <p className="text-2xl font-semibold text-[#4A4A4A]">{rating}/5</p>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex items-center">
                <span className="text-red-500 text-sm font-medium flex items-center">
                  <ArrowDown className="h-3 w-3 mr-1" />
                  0.2
                </span>
                <span className="text-gray-500 text-sm ml-2">from last month</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Sessions */}
      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold text-[#4A4A4A]">Upcoming Sessions</h2>
            <Link href="/coach/appointments">
              <a className="text-[#4A90E2] hover:underline">View All Sessions</a>
            </Link>
          </div>
          
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr>
                  <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                  <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date & Time</th>
                  <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Duration</th>
                  <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {profileLoading || appointmentsLoading ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-4 text-center text-sm text-gray-500">
                      Loading appointments...
                    </td>
                  </tr>
                ) : appointments && appointments.length > 0 ? (
                  appointments
                    .filter(a => a.status === "scheduled" && new Date(a.startTime) > new Date())
                    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
                    .slice(0, 5)
                    .map((appointment) => (
                      <tr key={appointment.id}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                              U{appointment.userId}
                            </div>
                            <div className="ml-4">
                              <div className="text-sm font-medium text-gray-900">User {appointment.userId}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {new Date(appointment.startTime).toLocaleDateString()} at {new Date(appointment.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center text-sm text-gray-900">
                            <Clock className="h-4 w-4 mr-1 text-gray-400" />
                            {Math.round((new Date(appointment.endTime).getTime() - new Date(appointment.startTime).getTime()) / (1000 * 60))} min
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <Link href={`/coach/appointments/${appointment.id}`}>
                            <a className="text-[#4A90E2] hover:text-blue-900 mr-3">View</a>
                          </Link>
                          <button className="text-[#FF6F61] hover:text-red-900">Reschedule</button>
                        </td>
                      </tr>
                    ))
                ) : (
                  <tr>
                    <td colSpan={4} className="px-6 py-4 text-center text-sm text-gray-500">
                      No upcoming sessions found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Recent Feedback */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">Recent Feedback</h2>
          
          <div className="space-y-4">
            {profileLoading ? (
              <div className="animate-pulse space-y-4">
                <div className="h-20 bg-gray-100 rounded"></div>
                <div className="h-20 bg-gray-100 rounded"></div>
              </div>
            ) : appointments && appointments.filter(a => a.feedback).length > 0 ? (
              appointments
                .filter(a => a.feedback)
                .slice(0, 3)
                .map((appointment) => (
                  <div key={appointment.id} className="bg-gray-50 p-4 rounded-lg">
                    <div className="flex justify-between mb-2">
                      <span className="text-sm font-medium">User {appointment.userId}</span>
                      <span className="text-xs text-gray-500">
                        {new Date(appointment.endTime).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">{appointment.feedback}</p>
                  </div>
                ))
            ) : (
              <div className="text-center text-gray-500 py-4">
                No feedback received yet
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
