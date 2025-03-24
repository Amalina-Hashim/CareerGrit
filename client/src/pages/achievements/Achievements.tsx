import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Star, Award, CalendarCheck, BookOpen, Lock, FileText, Users, Briefcase } from "lucide-react";

export default function Achievements() {
  const { user } = useAuth();
  
  // Fetch all achievements
  const { data: achievements, isLoading: achievementsLoading } = useQuery({
    queryKey: ["/api/achievements"],
  });
  
  // Fetch user's achievements
  const { data: userAchievements, isLoading: userAchievementsLoading } = useQuery({
    queryKey: user ? [`/api/users/${user.id}/achievements`] : null,
    enabled: !!user,
  });

  // Get earned and locked achievements
  const earnedAchievementIds = userAchievements?.map(ua => ua.achievementId) || [];
  
  const getAchievementIcon = (icon: string) => {
    switch (icon) {
      case "star":
        return <Star className="h-8 w-8" />;
      case "award":
        return <Award className="h-8 w-8" />;
      case "calendar-check":
        return <CalendarCheck className="h-8 w-8" />;
      case "book":
        return <BookOpen className="h-8 w-8" />;
      case "file-alt":
        return <FileText className="h-8 w-8" />;
      case "users":
        return <Users className="h-8 w-8" />;
      case "briefcase":
        return <Briefcase className="h-8 w-8" />;
      default:
        return <Award className="h-8 w-8" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Achievements & Milestones</h1>
      </div>

      {/* Progress Overview */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">Your Achievement Progress</h2>
          <div className="flex flex-col md:flex-row md:items-center">
            <div className="w-full md:w-2/3">
              <div className="flex justify-between mb-2">
                <span className="text-sm font-medium text-gray-500">
                  {earnedAchievementIds.length} of {achievements?.length || 0} achievements earned
                </span>
                <span className="text-sm font-medium text-gray-500">
                  {achievements?.length ? Math.round((earnedAchievementIds.length / achievements.length) * 100) : 0}%
                </span>
              </div>
              <Progress 
                value={achievements?.length ? Math.round((earnedAchievementIds.length / achievements.length) * 100) : 0} 
                className="h-2.5" 
              />
            </div>
            <div className="mt-4 md:mt-0 md:ml-8 flex flex-col md:items-end">
              <p className="text-gray-600 text-sm">
                Earn more achievements to demonstrate your career development progress.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Achievements Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {(achievementsLoading || userAchievementsLoading) ? (
          Array(6).fill(0).map((_, i) => (
            <div key={i} className="animate-pulse bg-white rounded-lg p-6 shadow-sm">
              <div className="flex items-center space-x-4 mb-4">
                <div className="h-16 w-16 bg-gray-200 rounded-full"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                  <div className="h-3 bg-gray-200 rounded w-5/6"></div>
                </div>
              </div>
              <div className="h-20 bg-gray-200 rounded"></div>
            </div>
          ))
        ) : achievements?.length ? (
          achievements.map(achievement => {
            const isEarned = earnedAchievementIds.includes(achievement.id);
            const userAchievement = userAchievements?.find(ua => ua.achievementId === achievement.id);
            
            return (
              <Card key={achievement.id} className={!isEarned ? "opacity-70" : ""}>
                <CardContent className="p-6">
                  <div className="flex items-center space-x-4 mb-4">
                    <div className={`h-16 w-16 rounded-full flex items-center justify-center ${
                      isEarned ? 'bg-yellow-100 text-yellow-600' : 'bg-gray-100 text-gray-400'
                    }`}>
                      {isEarned ? getAchievementIcon(achievement.icon) : <Lock className="h-8 w-8" />}
                    </div>
                    <div>
                      <h3 className={`font-semibold ${isEarned ? 'text-[#4A4A4A]' : 'text-gray-400'}`}>
                        {achievement.title}
                      </h3>
                      <p className="text-xs text-gray-500">
                        {isEarned 
                          ? `Earned on ${new Date(userAchievement?.earnedAt || 0).toLocaleDateString()}`
                          : 'Locked - Complete criteria to unlock'}
                      </p>
                    </div>
                  </div>
                  <p className={`text-sm ${isEarned ? 'text-gray-600' : 'text-gray-400'}`}>
                    {achievement.description}
                  </p>
                  
                  {!isEarned && (
                    <div className="mt-4 p-3 bg-gray-50 rounded-md">
                      <p className="text-xs text-gray-500">
                        <strong>Unlock criteria: </strong>
                        {achievement.criteria.type === "assessment_completed" 
                          ? "Complete your career assessment"
                          : achievement.criteria.type === "coaching_session_completed"
                          ? "Complete your first coaching session"
                          : achievement.criteria.type === "resume_optimized"
                          ? "Complete resume optimization"
                          : "Complete specific career actions"}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        ) : (
          <div className="col-span-3 text-center py-12">
            <p className="text-gray-500">No achievements available yet.</p>
          </div>
        )}
      </div>
    </div>
  );
}
