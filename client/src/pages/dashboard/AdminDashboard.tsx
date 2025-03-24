import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  BarChart2,
  Users,
  FileCheck,
  UserCheck,
  CheckCircle,
  ArrowUp,
  ArrowDown,
} from "lucide-react";

export default function AdminDashboard() {
  // Fetch dashboard stats
  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ["/api/users"],
  });

  const { data: assessments, isLoading: assessmentsLoading } = useQuery({
    queryKey: ["/api/assessments"],
  });

  const { data: appointments, isLoading: appointmentsLoading } = useQuery({
    queryKey: ["/api/appointments"],
  });

  // Calculate stats
  const totalUsers = users?.length || 0;
  const activeAssessments = assessments?.filter(a => a.enabled)?.length || 0;
  const coachSessions = appointments?.length || 0;
  const actionCompletionRate = 68; // Mock value for UI demonstration

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Admin Dashboard</h1>
        <div className="mt-4 md:mt-0">
          <Button className="bg-[#4A90E2] text-white hover:bg-opacity-90">
            <BarChart2 className="mr-2 h-4 w-4" />
            Export Reports
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-blue-100 text-[#4A90E2]">
                <Users className="h-6 w-6" />
              </div>
              <div className="ml-4">
                <p className="text-gray-500 text-sm">Total Users</p>
                <p className="text-2xl font-semibold text-[#4A4A4A]">
                  {usersLoading ? "..." : totalUsers.toLocaleString()}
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
              <div className="p-3 rounded-full bg-green-100 text-green-600">
                <FileCheck className="h-6 w-6" />
              </div>
              <div className="ml-4">
                <p className="text-gray-500 text-sm">Active Assessments</p>
                <p className="text-2xl font-semibold text-[#4A4A4A]">
                  {assessmentsLoading ? "..." : activeAssessments.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex items-center">
                <span className="text-green-500 text-sm font-medium flex items-center">
                  <ArrowUp className="h-3 w-3 mr-1" />
                  8%
                </span>
                <span className="text-gray-500 text-sm ml-2">from last month</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-purple-100 text-purple-600">
                <UserCheck className="h-6 w-6" />
              </div>
              <div className="ml-4">
                <p className="text-gray-500 text-sm">Coach Sessions</p>
                <p className="text-2xl font-semibold text-[#4A4A4A]">
                  {appointmentsLoading ? "..." : coachSessions.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex items-center">
                <span className="text-green-500 text-sm font-medium flex items-center">
                  <ArrowUp className="h-3 w-3 mr-1" />
                  18%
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
                <CheckCircle className="h-6 w-6" />
              </div>
              <div className="ml-4">
                <p className="text-gray-500 text-sm">Action Completion</p>
                <p className="text-2xl font-semibold text-[#4A4A4A]">{actionCompletionRate}%</p>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex items-center">
                <span className="text-red-500 text-sm font-medium flex items-center">
                  <ArrowDown className="h-3 w-3 mr-1" />
                  3%
                </span>
                <span className="text-gray-500 text-sm ml-2">from last month</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* User Management Preview */}
      <Card>
        <CardContent className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold text-[#4A4A4A]">Recent Users</h2>
            <Link href="/admin/users">
              <a className="text-[#4A90E2] hover:underline">View All Users</a>
            </Link>
          </div>
          
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr>
                  <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                  <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                  <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Progress</th>
                  <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {usersLoading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-4 text-center text-sm text-gray-500">
                      Loading users...
                    </td>
                  </tr>
                ) : users && users.length > 0 ? (
                  users.slice(0, 5).map((user) => (
                    <tr key={user.id}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                            {`${user.firstName[0]}${user.lastName[0]}`}
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">{`${user.firstName} ${user.lastName}`}</div>
                            <div className="text-sm text-gray-500">
                              Joined {new Date(user.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{user.email}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="w-full bg-gray-200 rounded-full h-2.5">
                          <div 
                            className="bg-[#4A90E2] h-2.5 rounded-full" 
                            style={{ width: `${user.careerReadinessScore || 0}%` }}
                          ></div>
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {user.careerReadinessScore || 0}% Complete
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                          Active
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <Link href={`/admin/users/${user.id}`}>
                          <a className="text-[#4A90E2] hover:text-blue-900 mr-3">View</a>
                        </Link>
                        <button className="text-[#FF6F61] hover:text-red-900">Message</button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-4 text-center text-sm text-gray-500">
                      No users found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
