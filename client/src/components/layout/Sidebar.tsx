import { Link, useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { 
  Home, 
  ClipboardList, 
  Lightbulb, 
  Award, 
  Mic, 
  Briefcase, 
  FileText, 
  UserCheck, 
  LogOut,
  BarChart,
  Users,
  Compass,
  GraduationCap,
  Calendar,
  User,
  IdCard,
  History
} from "lucide-react";

interface SidebarProps {
  isMobile?: boolean;
  onNavItemClick?: () => void;
}

export default function Sidebar({ isMobile, onNavItemClick }: SidebarProps) {
  const { user, isUser, isAdmin, isCoach, logout: authLogout } = useAuth();
  // Maintain compatibility with old code
  const [location] = useLocation();

  const userInitials = user 
    ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`
    : "?";

  const isActive = (path: string) => {
    return location === path;
  };

  const handleNavClick = () => {
    if (onNavItemClick) {
      onNavItemClick();
    }
  };

  return (
    <aside className="flex flex-col bg-white shadow-md h-full">
      <div className="p-4 border-b flex items-center">
        <Link href="/">
          <div className="flex items-center cursor-pointer">
            <div className="h-8 w-8 bg-[#4A90E2] rounded-md flex items-center justify-center text-white font-bold">
              CG
            </div>
            <h1 className="ml-2 text-xl font-bold text-[#4A4A4A]">Career Grit</h1>
          </div>
        </Link>
      </div>

      {user && (
        <div className="p-4 border-b">
          <div className="flex items-center mb-4">
            <div className="w-10 h-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-lg font-medium">
              {userInitials}
            </div>
            <div className="ml-3">
              <p className="font-medium text-[#4A4A4A]">
                {user.firstName} {user.lastName}
              </p>
              <p className="text-xs text-gray-500">{user.email}</p>
            </div>
          </div>
        </div>
      )}

      <nav className="flex-1 p-4 overflow-y-auto">
        <p className="text-xs uppercase font-medium text-gray-500 mb-2">Main Menu</p>
        
        {isUser && (
          <ul className="space-y-1">
            <li>
              <Link href="/">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] cursor-pointer ${isActive("/") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Home className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Dashboard</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/assessment">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/assessment") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <ClipboardList className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Assessment</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/recommendations">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/recommendations") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Lightbulb className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Recommendations</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/achievements">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/achievements") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Award className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Achievements</span>
                </div>
              </Link>
            </li>

            <li>
              <Link href="/events">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/events") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Calendar className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Events</span>
                </div>
              </Link>
            </li>
            
            <li>
              <p className="text-xs uppercase font-medium text-gray-500 mt-4 mb-2">AI Tools</p>
            </li>
            <li>
              <Link href="/tools/mock-interview">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/tools/mock-interview") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Mic className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Mock Interviews</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/tools/interview-history">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/tools/interview-history") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <History className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Interview History</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/tools/job-recommender">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/tools/job-recommender") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Briefcase className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Job Recommender</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/tools/resume-builder">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/tools/resume-builder") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <FileText className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Resume Builder</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/tools/coach-scheduler">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/tools/coach-scheduler") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <UserCheck className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Career Coach</span>
                </div>
              </Link>
            </li>
          </ul>
        )}

        {isAdmin && (
          <ul className="space-y-1">
            <li>
              <Link href="/admin">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/admin") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <BarChart className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Admin Dashboard</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/admin/users">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/admin/users") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Users className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>User Management</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/admin/assessments">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/admin/assessments") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <ClipboardList className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Assessment Management</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/admin/recommendations">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/admin/recommendations") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Compass className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Recommendations</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/admin/coaches">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/admin/coaches") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <GraduationCap className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Coach Management</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/admin/scheduling">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/admin/scheduling") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Calendar className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Scheduling</span>
                </div>
              </Link>
            </li>
          </ul>
        )}

        {isCoach && (
          <ul className="space-y-1">
            <li>
              <Link href="/coach">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/coach") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <BarChart className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Coach Dashboard</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/coach/profile">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/coach/profile") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <IdCard className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Profile Management</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/coach/appointments">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/coach/appointments") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Calendar className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>Appointments</span>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/coach/users">
                <div 
                  onClick={handleNavClick}
                  className={`flex items-center p-2 rounded-lg hover:bg-[#F4F4F4] ${isActive("/coach/users") ? "bg-[#F4F4F4] text-[#4A90E2]" : "text-[#4A4A4A]"}`}
                >
                  <Users className="w-5 h-5 mr-2 text-[#4A90E2]" />
                  <span>User Progress</span>
                </div>
              </Link>
            </li>
          </ul>
        )}
      </nav>

      <div className="p-4 border-t">
        <button 
          onClick={() => authLogout()}
          className="flex items-center p-2 w-full rounded-lg text-[#4A4A4A] hover:bg-[#F4F4F4]"
        >
          <LogOut className="w-5 h-5 mr-2 text-[#4A90E2]" />
          <span>Log Out</span>
        </button>
      </div>
    </aside>
  );
}
