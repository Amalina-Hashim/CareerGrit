import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import NotFound from "@/pages/not-found";
import { AuthProvider } from "@/hooks/use-auth";

// Auth pages
import Login from "@/pages/auth/Login";
import Register from "@/pages/auth/Register";

// Dashboard pages
import UserDashboard from "@/pages/dashboard/UserDashboard";
import AdminDashboard from "@/pages/dashboard/AdminDashboard";
import CoachDashboard from "@/pages/dashboard/CoachDashboard";

// User-facing pages
import Assessment from "@/pages/assessment/Assessment";
import Recommendations from "@/pages/recommendations/Recommendations";
import Achievements from "@/pages/achievements/Achievements";
import EventsPage from "@/pages/events";
import EventDetailPage from "@/pages/events/[id]";

// Tools pages
import MockInterview from "@/pages/tools/MockInterview";
import InterviewHistory from "@/pages/tools/InterviewHistory";
import InterviewResult from "@/pages/tools/InterviewResult";
import JobRecommender from "@/pages/tools/JobRecommender";
import ResumeBuilder from "@/pages/tools/ResumeBuilder";
import CoachScheduler from "@/pages/tools/CoachScheduler";

// Admin pages
import UserManagement from "@/pages/admin/UserManagement";
import AssessmentManagement from "@/pages/admin/AssessmentManagement";
import RecommendationsManagement from "@/pages/admin/RecommendationsManagement";
import CoachManagement from "@/pages/admin/CoachManagement";
import SchedulingManagement from "@/pages/admin/SchedulingManagement";

// Coach pages
import CoachProfile from "@/pages/coach/CoachProfile";
import AppointmentManagement from "@/pages/coach/AppointmentManagement";
import UserProgress from "@/pages/coach/UserProgress";

// Layout components
import AuthenticatedLayout from "@/components/layout/AuthenticatedLayout";

function Router() {
  return (
    <Switch>
      {/* Auth routes */}
      <Route path="/login">
        <Login />
      </Route>
      <Route path="/register">
        <Register />
      </Route>

      {/* User routes */}
      <Route path="/">
        <AuthenticatedLayout requireAuth={true} requiredRole="user">
          <UserDashboard />
        </AuthenticatedLayout>
      </Route>
      <Route path="/assessment">
        <AuthenticatedLayout requireAuth={true} requiredRole="user">
          <Assessment />
        </AuthenticatedLayout>
      </Route>
      <Route path="/recommendations">
        <AuthenticatedLayout requireAuth={true} requiredRole="user">
          <Recommendations />
        </AuthenticatedLayout>
      </Route>
      <Route path="/achievements">
        <AuthenticatedLayout requireAuth={true} requiredRole="user">
          <Achievements />
        </AuthenticatedLayout>
      </Route>
      
      {/* Events routes - accessible to all users */}
      <Route path="/events">
        <AuthenticatedLayout requireAuth={false}>
          <EventsPage />
        </AuthenticatedLayout>
      </Route>
      <Route path="/events/:id">
        <AuthenticatedLayout requireAuth={false}>
          <EventDetailPage />
        </AuthenticatedLayout>
      </Route>

      {/* Tools routes */}
      <Route path="/tools/mock-interview">
        <AuthenticatedLayout requireAuth={true} requiredRole="user">
          <MockInterview />
        </AuthenticatedLayout>
      </Route>
      <Route path="/tools/job-recommender">
        <AuthenticatedLayout requireAuth={true} requiredRole="user">
          <JobRecommender />
        </AuthenticatedLayout>
      </Route>
      <Route path="/tools/resume-builder">
        <AuthenticatedLayout requireAuth={true} requiredRole="user">
          <ResumeBuilder />
        </AuthenticatedLayout>
      </Route>
      <Route path="/tools/coach-scheduler">
        <AuthenticatedLayout requireAuth={true} requiredRole="user">
          <CoachScheduler />
        </AuthenticatedLayout>
      </Route>
      <Route path="/tools/interview-history">
        <AuthenticatedLayout requireAuth={true} requiredRole="user">
          <InterviewHistory />
        </AuthenticatedLayout>
      </Route>
      <Route path="/tools/interview-result">
        <AuthenticatedLayout requireAuth={true} requiredRole="user">
          <InterviewResult />
        </AuthenticatedLayout>
      </Route>

      {/* Admin routes */}
      <Route path="/admin">
        <AuthenticatedLayout requireAuth={true} requiredRole="admin">
          <AdminDashboard />
        </AuthenticatedLayout>
      </Route>
      <Route path="/admin/users">
        <AuthenticatedLayout requireAuth={true} requiredRole="admin">
          <UserManagement />
        </AuthenticatedLayout>
      </Route>
      <Route path="/admin/assessments">
        <AuthenticatedLayout requireAuth={true} requiredRole="admin">
          <AssessmentManagement />
        </AuthenticatedLayout>
      </Route>
      <Route path="/admin/recommendations">
        <AuthenticatedLayout requireAuth={true} requiredRole="admin">
          <RecommendationsManagement />
        </AuthenticatedLayout>
      </Route>
      <Route path="/admin/coaches">
        <AuthenticatedLayout requireAuth={true} requiredRole="admin">
          <CoachManagement />
        </AuthenticatedLayout>
      </Route>
      <Route path="/admin/scheduling">
        <AuthenticatedLayout requireAuth={true} requiredRole="admin">
          <SchedulingManagement />
        </AuthenticatedLayout>
      </Route>

      {/* Coach routes */}
      <Route path="/coach">
        <AuthenticatedLayout requireAuth={true} requiredRole="coach">
          <CoachDashboard />
        </AuthenticatedLayout>
      </Route>
      <Route path="/coach/profile">
        <AuthenticatedLayout requireAuth={true} requiredRole="coach">
          <CoachProfile />
        </AuthenticatedLayout>
      </Route>
      <Route path="/coach/appointments">
        <AuthenticatedLayout requireAuth={true} requiredRole="coach">
          <AppointmentManagement />
        </AuthenticatedLayout>
      </Route>
      <Route path="/coach/users">
        <AuthenticatedLayout requireAuth={true} requiredRole="coach">
          <UserProgress />
        </AuthenticatedLayout>
      </Route>

      {/* Fallback to 404 */}
      <Route>
        <NotFound />
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
