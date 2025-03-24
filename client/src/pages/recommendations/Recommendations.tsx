import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Filter,
  CheckCircle,
  Clock,
  Lightbulb,
  Network,
  Brain,
  ArrowRight
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

export default function Recommendations() {
  const { user } = useAuth();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  
  // Fetch all recommendations
  const { data: recommendations, isLoading: recommendationsLoading } = useQuery({
    queryKey: ["/api/recommendations"],
  });
  
  // Fetch user's personalized recommendations
  const { data: userRecommendations, isLoading: userRecommendationsLoading } = useQuery({
    queryKey: user ? [`/api/users/${user.id}/recommendations`] : null,
    enabled: !!user,
  });

  const filterByCategory = (category: string | null) => {
    setActiveCategory(category);
  };

  // Get filtered recommendations
  const filteredRecommendations = recommendations?.filter(rec => 
    !activeCategory || rec.category === activeCategory
  );

  // Calculate completion progress
  const completedCount = userRecommendations?.filter(rec => rec.isCompleted)?.length || 0;
  const totalCount = userRecommendations?.length || 0;
  const completionPercentage = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;

  const renderCategoryIcon = (category: string) => {
    switch (category) {
      case "skills":
        return <Lightbulb className="h-5 w-5 text-blue-500" />;
      case "networking":
        return <Network className="h-5 w-5 text-purple-500" />;
      case "mindset":
        return <Brain className="h-5 w-5 text-amber-500" />;
      default:
        return <Lightbulb className="h-5 w-5 text-blue-500" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "critical":
        return "bg-red-100 text-red-800";
      case "high":
        return "bg-blue-100 text-blue-800";
      case "medium":
        return "bg-amber-100 text-amber-800";
      case "low":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Your Recommendations</h1>
        <div className="mt-4 md:mt-0 flex space-x-2">
          <Button
            variant="outline"
            className="flex items-center"
            onClick={() => filterByCategory(null)}
          >
            <Filter className="mr-2 h-4 w-4" />
            All Categories
          </Button>
        </div>
      </div>

      {/* Progress Overview */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-xl font-semibold text-[#4A4A4A] mb-4">Your Progress</h2>
          <div className="flex flex-col md:flex-row md:items-center">
            <div className="w-full md:w-2/3">
              <div className="flex justify-between mb-2">
                <span className="text-sm font-medium text-gray-500">
                  {completedCount} of {totalCount} recommendations completed
                </span>
                <span className="text-sm font-medium text-gray-500">
                  {completionPercentage}%
                </span>
              </div>
              <Progress 
                value={completionPercentage} 
                className="h-2.5" 
              />
            </div>
            <div className="mt-4 md:mt-0 md:ml-8 flex flex-col md:items-end">
              <p className="text-gray-600 text-sm">
                Complete more recommendations to unlock achievements and increase your career readiness score.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Category Tabs */}
      <Tabs defaultValue="all" onValueChange={(value) => filterByCategory(value === "all" ? null : value)}>
        <TabsList className="mb-4">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="skills">Skills</TabsTrigger>
          <TabsTrigger value="networking">Networking</TabsTrigger>
          <TabsTrigger value="mindset">Mindset</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-0">
          {/* Recommendations List */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(recommendationsLoading || userRecommendationsLoading) ? (
              Array(6).fill(0).map((_, i) => (
                <div key={i} className="border rounded-lg overflow-hidden shadow-sm animate-pulse">
                  <div className="h-2 bg-gray-200"></div>
                  <div className="p-4">
                    <div className="h-4 bg-gray-200 w-3/4 rounded mb-2"></div>
                    <div className="h-4 bg-gray-200 w-1/4 rounded mb-4"></div>
                    <div className="h-20 bg-gray-200 rounded mb-4"></div>
                    <div className="flex justify-between">
                      <div className="h-4 bg-gray-200 w-1/4 rounded"></div>
                      <div className="h-8 bg-gray-200 w-1/4 rounded"></div>
                    </div>
                  </div>
                </div>
              ))
            ) : filteredRecommendations && filteredRecommendations.length > 0 ? (
              filteredRecommendations.map(recommendation => {
                const userRec = userRecommendations?.find(ur => ur.recommendationId === recommendation.id);
                return (
                  <Card key={recommendation.id} className="overflow-hidden">
                    <div className={`h-2 ${recommendation.category === 'skills' ? 'bg-blue-500' : recommendation.category === 'networking' ? 'bg-purple-500' : 'bg-amber-500'}`}></div>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center">
                          {renderCategoryIcon(recommendation.category)}
                          <h3 className="font-semibold text-[#4A4A4A] ml-2">{recommendation.title}</h3>
                        </div>
                        <Badge className={getPriorityColor(recommendation.priority)}>
                          {recommendation.priority.charAt(0).toUpperCase() + recommendation.priority.slice(1)}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-4">{recommendation.description}</p>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center text-xs text-gray-500">
                          <Clock className="h-3 w-3 mr-1" />
                          <span>Est. time: {recommendation.estimatedTimeMinutes} min</span>
                        </div>
                        {userRec?.isCompleted ? (
                          <div className="flex items-center text-green-600 text-sm">
                            <CheckCircle className="h-4 w-4 mr-1" />
                            <span>Completed</span>
                          </div>
                        ) : (
                          <Button size="sm" className="bg-[#4A90E2] hover:bg-opacity-90">
                            Start
                            <ArrowRight className="ml-1 h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            ) : (
              <div className="col-span-3 text-center py-12">
                <p className="text-gray-500">No recommendations found for the selected category.</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="skills" className="mt-0">
          {/* Skills category content */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(recommendationsLoading || userRecommendationsLoading) ? (
              <div className="col-span-3 text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#4A90E2] mx-auto"></div>
              </div>
            ) : filteredRecommendations && filteredRecommendations.length > 0 ? (
              filteredRecommendations.map(recommendation => {
                const userRec = userRecommendations?.find(ur => ur.recommendationId === recommendation.id);
                return (
                  <Card key={recommendation.id} className="overflow-hidden">
                    <div className="h-2 bg-blue-500"></div>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center">
                          <Lightbulb className="h-5 w-5 text-blue-500" />
                          <h3 className="font-semibold text-[#4A4A4A] ml-2">{recommendation.title}</h3>
                        </div>
                        <Badge className={getPriorityColor(recommendation.priority)}>
                          {recommendation.priority.charAt(0).toUpperCase() + recommendation.priority.slice(1)}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-4">{recommendation.description}</p>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center text-xs text-gray-500">
                          <Clock className="h-3 w-3 mr-1" />
                          <span>Est. time: {recommendation.estimatedTimeMinutes} min</span>
                        </div>
                        {userRec?.isCompleted ? (
                          <div className="flex items-center text-green-600 text-sm">
                            <CheckCircle className="h-4 w-4 mr-1" />
                            <span>Completed</span>
                          </div>
                        ) : (
                          <Button size="sm" className="bg-[#4A90E2] hover:bg-opacity-90">
                            Start
                            <ArrowRight className="ml-1 h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            ) : (
              <div className="col-span-3 text-center py-12">
                <p className="text-gray-500">No skills recommendations found.</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="networking" className="mt-0">
          {/* Networking category content */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(recommendationsLoading || userRecommendationsLoading) ? (
              <div className="col-span-3 text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#4A90E2] mx-auto"></div>
              </div>
            ) : filteredRecommendations && filteredRecommendations.length > 0 ? (
              filteredRecommendations.map(recommendation => {
                const userRec = userRecommendations?.find(ur => ur.recommendationId === recommendation.id);
                return (
                  <Card key={recommendation.id} className="overflow-hidden">
                    <div className="h-2 bg-purple-500"></div>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center">
                          <Network className="h-5 w-5 text-purple-500" />
                          <h3 className="font-semibold text-[#4A4A4A] ml-2">{recommendation.title}</h3>
                        </div>
                        <Badge className={getPriorityColor(recommendation.priority)}>
                          {recommendation.priority.charAt(0).toUpperCase() + recommendation.priority.slice(1)}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-4">{recommendation.description}</p>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center text-xs text-gray-500">
                          <Clock className="h-3 w-3 mr-1" />
                          <span>Est. time: {recommendation.estimatedTimeMinutes} min</span>
                        </div>
                        {userRec?.isCompleted ? (
                          <div className="flex items-center text-green-600 text-sm">
                            <CheckCircle className="h-4 w-4 mr-1" />
                            <span>Completed</span>
                          </div>
                        ) : (
                          <Button size="sm" className="bg-[#4A90E2] hover:bg-opacity-90">
                            Start
                            <ArrowRight className="ml-1 h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            ) : (
              <div className="col-span-3 text-center py-12">
                <p className="text-gray-500">No networking recommendations found.</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="mindset" className="mt-0">
          {/* Mindset category content */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(recommendationsLoading || userRecommendationsLoading) ? (
              <div className="col-span-3 text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#4A90E2] mx-auto"></div>
              </div>
            ) : filteredRecommendations && filteredRecommendations.length > 0 ? (
              filteredRecommendations.map(recommendation => {
                const userRec = userRecommendations?.find(ur => ur.recommendationId === recommendation.id);
                return (
                  <Card key={recommendation.id} className="overflow-hidden">
                    <div className="h-2 bg-amber-500"></div>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center">
                          <Brain className="h-5 w-5 text-amber-500" />
                          <h3 className="font-semibold text-[#4A4A4A] ml-2">{recommendation.title}</h3>
                        </div>
                        <Badge className={getPriorityColor(recommendation.priority)}>
                          {recommendation.priority.charAt(0).toUpperCase() + recommendation.priority.slice(1)}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mb-4">{recommendation.description}</p>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center text-xs text-gray-500">
                          <Clock className="h-3 w-3 mr-1" />
                          <span>Est. time: {recommendation.estimatedTimeMinutes} min</span>
                        </div>
                        {userRec?.isCompleted ? (
                          <div className="flex items-center text-green-600 text-sm">
                            <CheckCircle className="h-4 w-4 mr-1" />
                            <span>Completed</span>
                          </div>
                        ) : (
                          <Button size="sm" className="bg-[#4A90E2] hover:bg-opacity-90">
                            Start
                            <ArrowRight className="ml-1 h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            ) : (
              <div className="col-span-3 text-center py-12">
                <p className="text-gray-500">No mindset recommendations found.</p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
