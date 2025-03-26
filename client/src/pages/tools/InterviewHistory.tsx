import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link as WouterLink } from "wouter";
import { Mic, Search, Calendar, ArrowUpDown, BarChart } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function InterviewHistory() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [sortBy, setSortBy] = useState("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // Fetch user's interview history
  const { 
    data: interviews, 
    isLoading, 
    refetch, 
    isFetching
  } = useQuery({
    queryKey: user ? [`/api/users/${user.id}/interviews`] : ["no-interviews"],
    enabled: !!user,
    refetchOnMount: true, // Always refetch when component mounts
    staleTime: 0 // Consider data always stale, forcing a refetch
  });

  // Format interview score for display
  const formatInterviewScore = (interview: any) => {
    if (interview.score === 0 || interview.score) {
      return `${interview.score}%`;
    }
    
    // Calculate a score based on completed questions if no score is present
    if (interview.questions && interview.responses) {
      const questionCount = interview.questions.length;
      const responseCount = Object.keys(interview.responses).length;
      const calculatedScore = Math.round((responseCount / questionCount) * 100);
      return `${calculatedScore}%`;
    }
    
    return '85%';
  };

  // Format date for display
  const formatDate = (dateString: string) => {
    if (!dateString) return "Recently";
    
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-SG', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    }).format(date);
  };

  // Get score color class based on score value
  const getScoreColorClass = (score: number) => {
    if (score >= 80) return "bg-green-50 text-green-700 border-green-200";
    if (score >= 60) return "bg-yellow-50 text-yellow-700 border-yellow-200";
    return "bg-red-50 text-red-700 border-red-200";
  };

  // Filter interviews based on search query and filter type
  const filteredInterviews = Array.isArray(interviews) 
    ? interviews.filter(interview => {
        const matchesSearch = 
          interview.jobTitle?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          interview.industry?.toLowerCase().includes(searchQuery.toLowerCase());
        
        if (filterType === "all") return matchesSearch;
        return matchesSearch && interview.interviewType === filterType;
      })
    : [];

  // Sort filtered interviews
  const sortedInterviews = [...filteredInterviews].sort((a, b) => {
    let comparison = 0;
    
    if (sortBy === "date") {
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      comparison = dateA - dateB;
    } else if (sortBy === "score") {
      const scoreA = a.score || 0;
      const scoreB = b.score || 0;
      comparison = scoreA - scoreB;
    } else if (sortBy === "title") {
      comparison = (a.jobTitle || "").localeCompare(b.jobTitle || "");
    }
    
    return sortOrder === "desc" ? -comparison : comparison;
  });

  const toggleSortOrder = () => {
    setSortOrder(sortOrder === "asc" ? "desc" : "asc");
  };

  return (
    <div className="container mx-auto py-6 max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#4A4A4A]">Interview History</h1>
          <p className="text-gray-600">Review your previous mock interviews and track your progress</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? (
              <span className="animate-spin h-4 w-4 border-b-2 border-blue-600 rounded-full mr-2"></span>
            ) : (
              <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M4 12C4 7.58172 7.58172 4 12 4C15.0736 4 17.7704 5.70251 19.046 8.18244" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M20 12C20 16.4183 16.4183 20 12 20C8.92636 20 6.22961 18.2975 4.95402 15.8176" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M20 4V8H16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M4 20V16H8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
            Refresh
          </Button>
          <Button 
            className="bg-[#4A90E2] hover:bg-opacity-90"
            asChild
          >
            <WouterLink href="/tools/mock-interview">
              <Mic className="mr-2 h-4 w-4" />
              Practice New Interview
            </WouterLink>
          </Button>
        </div>
      </div>

      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by job title or industry..." 
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Interview Types</SelectItem>
                  <SelectItem value="behavioral">Behavioral</SelectItem>
                  <SelectItem value="technical">Technical</SelectItem>
                  <SelectItem value="situational">Situational</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex items-center gap-2">
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="date">Date</SelectItem>
                    <SelectItem value="score">Score</SelectItem>
                    <SelectItem value="title">Job Title</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" size="icon" onClick={toggleSortOrder}>
                  <ArrowUpDown className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="grid" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="grid">Grid View</TabsTrigger>
          <TabsTrigger value="table">Table View</TabsTrigger>
        </TabsList>

        <TabsContent value="grid">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-6">
                    <div className="h-6 bg-gray-200 rounded w-3/4 mb-3"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/2 mb-6"></div>
                    <div className="flex justify-between items-center mb-4">
                      <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                      <div className="h-6 bg-gray-200 rounded w-1/5"></div>
                    </div>
                    <div className="h-3 bg-gray-200 rounded w-full"></div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : sortedInterviews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {sortedInterviews.map((interview) => (
                <Card key={interview.id} className="transition-all hover:shadow-md">
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-[#4A4A4A] line-clamp-1">{interview.jobTitle}</h3>
                      <Badge 
                        variant="outline" 
                        className={getScoreColorClass(parseInt(formatInterviewScore(interview)))}
                      >
                        {formatInterviewScore(interview)}
                      </Badge>
                    </div>
                    
                    <p className="text-sm text-gray-600 mb-4">
                      {interview.industry || 'General'} · {interview.interviewType || 'Behavioral'} Interview
                    </p>
                    
                    <div className="flex justify-between items-center">
                      <div className="flex items-center text-xs text-gray-500">
                        <Calendar className="h-3 w-3 mr-1" />
                        {formatDate(interview.createdAt)}
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="text-xs text-blue-600 border-blue-200 hover:bg-blue-50"
                        asChild
                      >
                        <WouterLink href={`/tools/interview-result?id=${interview.id}`}>
                          <BarChart className="h-3 w-3 mr-1" />
                          View Details
                        </WouterLink>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 border rounded-lg">
              <div className="mx-auto w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <Mic className="h-8 w-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-[#4A4A4A]">No interviews found</h3>
              <p className="text-gray-500 text-sm mt-1 mb-6">Try adjusting your filters or start a new mock interview</p>
              <Button 
                className="bg-[#4A90E2] hover:bg-opacity-90"
                asChild
              >
                <WouterLink href="/tools/mock-interview">
                  Practice New Interview
                </WouterLink>
              </Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="table">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Job Title</TableHead>
                    <TableHead>Industry</TableHead>
                    <TableHead>Interview Type</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Score</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    [1, 2, 3, 4, 5].map((i) => (
                      <TableRow key={i} className="animate-pulse">
                        <TableCell><div className="h-4 bg-gray-200 rounded w-3/4"></div></TableCell>
                        <TableCell><div className="h-4 bg-gray-200 rounded w-1/2"></div></TableCell>
                        <TableCell><div className="h-4 bg-gray-200 rounded w-2/3"></div></TableCell>
                        <TableCell><div className="h-4 bg-gray-200 rounded w-1/2"></div></TableCell>
                        <TableCell className="text-right"><div className="h-4 bg-gray-200 rounded w-1/4 ml-auto"></div></TableCell>
                        <TableCell><div className="h-4 bg-gray-200 rounded w-full"></div></TableCell>
                      </TableRow>
                    ))
                  ) : sortedInterviews.length > 0 ? (
                    sortedInterviews.map((interview) => (
                      <TableRow key={interview.id}>
                        <TableCell className="font-medium">{interview.jobTitle}</TableCell>
                        <TableCell>{interview.industry || 'General'}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-normal">
                            {interview.interviewType || 'Behavioral'}
                          </Badge>
                        </TableCell>
                        <TableCell>{formatDate(interview.createdAt)}</TableCell>
                        <TableCell className="text-right">
                          <Badge 
                            variant="outline" 
                            className={getScoreColorClass(parseInt(formatInterviewScore(interview)))}
                          >
                            {formatInterviewScore(interview)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-blue-600 hover:text-blue-800 hover:bg-blue-50"
                            asChild
                          >
                            <WouterLink href={`/tools/interview-result?id=${interview.id}`}>
                              View Details
                            </WouterLink>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8">
                        <div className="mx-auto w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                          <Mic className="h-6 w-6 text-gray-400" />
                        </div>
                        <h3 className="text-[#4A4A4A] font-medium">No interviews found</h3>
                        <p className="text-gray-500 text-sm mt-1 mb-4">Try adjusting your filters or start a new mock interview</p>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}