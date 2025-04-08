import { useState } from "react";
import { Redirect } from "wouter";
import { useAuth } from "@/lib/auth";
import Sidebar from "./Sidebar";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AuthenticatedLayoutProps {
  children: React.ReactNode;
  requireAuth?: boolean;
  requiredRole?: "user" | "admin" | "coach" | string[];
}

export default function AuthenticatedLayout({ 
  children, 
  requireAuth = true,
  requiredRole 
}: AuthenticatedLayoutProps) {
  const { user, isLoading, isAuthenticated, isAdmin, isCoach, isUser } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  
  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  // Check if loading
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F4F4F4]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#4A90E2]"></div>
      </div>
    );
  }

  // Check authentication
  if (requireAuth && !isAuthenticated) {
    return <Redirect to="/login" />;
  }

  // Check role permissions
  if (requiredRole) {
    const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
    let hasPermission = false;
    
    // More robust permission checking to handle potential undefined values
    if (isAdmin && roles.includes("admin")) hasPermission = true;
    if (isCoach && roles.includes("coach")) hasPermission = true;
    if (isUser && roles.includes("user")) hasPermission = true;
    
    // Always log role information for debugging
    console.log("AuthenticatedLayout - Checking permissions:", { 
      requiredRole, 
      user: user?.role,
      isAdmin, 
      isCoach, 
      isUser, 
      hasPermission 
    });
    
    if (!hasPermission) {
      console.log("Permission denied, redirecting");
      return (
        isAuthenticated ? 
          <Redirect to="/" /> : 
          <Redirect to="/login" />
      );
    }
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row bg-[#F4F4F4]">
      {/* Mobile Header */}
      <header className="bg-white shadow md:hidden p-4 flex justify-between items-center z-50 relative">
        <div className="flex items-center">
          <div className="h-8 w-8 bg-[#4A90E2] rounded-md flex items-center justify-center text-white font-bold">
            CG
          </div>
          <h1 className="ml-2 text-xl font-bold text-[#4A4A4A]">Career Grit</h1>
        </div>
        <Button 
          variant="ghost" 
          onClick={toggleSidebar}
          className="text-[#4A4A4A] z-20 relative"
        >
          <Menu className="h-6 w-6" />
        </Button>
      </header>

      {/* Sidebar for mobile (fixed position when open) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div 
            className="fixed inset-0 bg-black/50" 
            onClick={closeSidebar}
          ></div>
          <div className="fixed inset-y-0 left-0 w-64 bg-white">
            <Sidebar isMobile={true} onNavItemClick={closeSidebar} />
          </div>
        </div>
      )}

      {/* Sidebar for desktop */}
      <div className="hidden md:flex md:w-64 h-screen">
        <Sidebar />
      </div>

      {/* Main Content */}
      <main className="flex-1 min-h-screen">
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
