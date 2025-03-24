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
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  PlusCircle,
  Edit,
  Trash2,
  MoreHorizontal,
  Search,
  Filter,
  Lightbulb,
  Network,
  Brain,
  Clock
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

export default function RecommendationsManagement() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [selectedRecommendation, setSelectedRecommendation] = useState<any>(null);
  const [newRecommendation, setNewRecommendation] = useState({
    title: "",
    description: "",
    category: "skills",
    priority: "medium",
    estimatedTimeMinutes: 30,
    enabled: true
  });

  // Fetch recommendations
  const { data: recommendations, isLoading: recommendationsLoading } = useQuery({
    queryKey: ["/api/recommendations"],
  });

  // Create recommendation mutation
  const createRecommendation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/recommendations", data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
      toast({
        title: "Recommendation Created",
        description: "The recommendation has been created successfully.",
        variant: "default",
      });
      setIsCreateOpen(false);
      resetNewRecommendation();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create recommendation. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Update recommendation mutation
  const updateRecommendation = useMutation({
    mutationFn: async (data: any) => {
      const { id, ...updateData } = data;
      const res = await apiRequest("PUT", `/api/recommendations/${id}`, updateData);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
      toast({
        title: "Recommendation Updated",
        description: "The recommendation has been updated successfully.",
        variant: "default",
      });
      setIsEditOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update recommendation. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Delete recommendation mutation
  const deleteRecommendation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/recommendations/${id}`, undefined);
      return res.ok;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
      toast({
        title: "Recommendation Deleted",
        description: "The recommendation has been deleted successfully.",
        variant: "default",
      });
      setIsDeleteOpen(false);
      setSelectedRecommendation(null);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete recommendation. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Toggle recommendation enabled/disabled
  const toggleRecommendationStatus = useMutation({
    mutationFn: async ({ id, enabled }: { id: number; enabled: boolean }) => {
      const res = await apiRequest("PUT", `/api/recommendations/${id}`, { enabled });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recommendations"] });
      toast({
        title: "Status Updated",
        description: "Recommendation status has been updated successfully.",
        variant: "default",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update recommendation status. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Reset new recommendation form
  const resetNewRecommendation = () => {
    setNewRecommendation({
      title: "",
      description: "",
      category: "skills",
      priority: "medium",
      estimatedTimeMinutes: 30,
      enabled: true
    });
  };

  // Handle creating new recommendation
  const handleCreateRecommendation = () => {
    if (!newRecommendation.title || !newRecommendation.description) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    createRecommendation.mutate(newRecommendation);
  };

  // Handle updating recommendation
  const handleUpdateRecommendation = () => {
    if (!selectedRecommendation) return;
    
    updateRecommendation.mutate(selectedRecommendation);
  };

  // Handle deleting recommendation
  const handleDeleteRecommendation = () => {
    if (!selectedRecommendation) return;
    
    deleteRecommendation.mutate(selectedRecommendation.id);
  };

  // Filter recommendations based on search query and category filter
  const filteredRecommendations = recommendations?.filter((rec: any) => {
    const matchesSearch = 
      rec.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rec.description?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = categoryFilter === "all" || rec.category === categoryFilter;
    
    return matchesSearch && matchesCategory;
  });

  // Get category icon
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "skills":
        return <Lightbulb className="h-4 w-4 text-blue-500" />;
      case "networking":
        return <Network className="h-4 w-4 text-purple-500" />;
      case "mindset":
        return <Brain className="h-4 w-4 text-amber-500" />;
      default:
        return <Lightbulb className="h-4 w-4 text-blue-500" />;
    }
  };

  // Get priority badge color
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
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Recommendations Management</h1>
        <div className="mt-4 md:mt-0">
          <Button 
            className="bg-[#4A90E2] hover:bg-opacity-90"
            onClick={() => {
              resetNewRecommendation();
              setIsCreateOpen(true);
            }}
          >
            <PlusCircle className="mr-2 h-4 w-4" />
            Create Recommendation
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row justify-between space-y-4 md:space-y-0 md:space-x-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search recommendations by title or description..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex space-x-2">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-[180px]">
                  <div className="flex items-center">
                    <Filter className="mr-2 h-4 w-4" />
                    <span>Filter by Category</span>
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="skills">Skills</SelectItem>
                  <SelectItem value="networking">Networking</SelectItem>
                  <SelectItem value="mindset">Mindset</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {recommendationsLoading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-12 bg-gray-200 rounded"></div>
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-16 bg-gray-200 rounded"></div>
              ))}
            </div>
          ) : filteredRecommendations && filteredRecommendations.length > 0 ? (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Recommendation</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Time (min)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecommendations.map((recommendation: any) => (
                    <TableRow key={recommendation.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{recommendation.title}</div>
                          <div className="text-sm text-gray-500 truncate max-w-md">
                            {recommendation.description}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center">
                          {getCategoryIcon(recommendation.category)}
                          <span className="ml-2 capitalize">{recommendation.category}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getPriorityColor(recommendation.priority)}>
                          {recommendation.priority.charAt(0).toUpperCase() + recommendation.priority.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center text-sm">
                          <Clock className="h-3 w-3 mr-1 text-gray-400" />
                          {recommendation.estimatedTimeMinutes}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <Switch
                            checked={recommendation.enabled}
                            onCheckedChange={(checked) => 
                              toggleRecommendationStatus.mutate({ id: recommendation.id, enabled: checked })
                            }
                          />
                          <span className={recommendation.enabled ? "text-green-600" : "text-gray-500"}>
                            {recommendation.enabled ? "Enabled" : "Disabled"}
                          </span>
                        </div>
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
                                setSelectedRecommendation(recommendation);
                                setIsEditOpen(true);
                              }}
                            >
                              <Edit className="mr-2 h-4 w-4" />
                              <span>Edit Recommendation</span>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              className="cursor-pointer text-red-600 focus:text-red-600"
                              onClick={() => {
                                setSelectedRecommendation(recommendation);
                                setIsDeleteOpen(true);
                              }}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              <span>Delete Recommendation</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 bg-gray-50 rounded-md">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-100 mb-4">
                <Lightbulb className="h-6 w-6 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">No Recommendations Found</h3>
              <p className="text-gray-500 max-w-sm mx-auto mb-4">
                {searchQuery || categoryFilter !== "all"
                  ? "No recommendations match your search criteria. Try adjusting your filters."
                  : "There are currently no recommendations in the system."}
              </p>
              <Button 
                onClick={() => {
                  resetNewRecommendation();
                  setIsCreateOpen(true);
                }}
                className="bg-[#4A90E2] hover:bg-opacity-90"
              >
                <PlusCircle className="mr-2 h-4 w-4" />
                Create Recommendation
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Recommendation Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>Create New Recommendation</DialogTitle>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Recommendation Title</Label>
              <Input
                id="title"
                value={newRecommendation.title}
                onChange={(e) => setNewRecommendation({ ...newRecommendation, title: e.target.value })}
                placeholder="e.g., Complete Resume Review"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={newRecommendation.description}
                onChange={(e) => setNewRecommendation({ ...newRecommendation, description: e.target.value })}
                placeholder="Explain what this recommendation entails..."
              />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Select
                  value={newRecommendation.category}
                  onValueChange={(value) => setNewRecommendation({ ...newRecommendation, category: value })}
                >
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="skills">Skills</SelectItem>
                    <SelectItem value="networking">Networking</SelectItem>
                    <SelectItem value="mindset">Mindset</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <Select
                  value={newRecommendation.priority}
                  onValueChange={(value) => setNewRecommendation({ ...newRecommendation, priority: value })}
                >
                  <SelectTrigger id="priority">
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="estimatedTime">Estimated Time (minutes)</Label>
              <Input
                id="estimatedTime"
                type="number"
                value={newRecommendation.estimatedTimeMinutes.toString()}
                onChange={(e) => setNewRecommendation({ 
                  ...newRecommendation, 
                  estimatedTimeMinutes: parseInt(e.target.value) || 0 
                })}
                min="0"
              />
            </div>
            
            <div className="flex items-center space-x-2">
              <Switch
                id="recommendation-enabled"
                checked={newRecommendation.enabled}
                onCheckedChange={(checked) => setNewRecommendation({ ...newRecommendation, enabled: checked })}
              />
              <Label htmlFor="recommendation-enabled">Enable Recommendation</Label>
            </div>
          </div>
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                resetNewRecommendation();
                setIsCreateOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={handleCreateRecommendation}
              disabled={createRecommendation.isPending}
            >
              {createRecommendation.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Creating...
                </>
              ) : (
                'Create Recommendation'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Recommendation Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>Edit Recommendation</DialogTitle>
          </DialogHeader>
          
          {selectedRecommendation && (
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="edit-title">Recommendation Title</Label>
                <Input
                  id="edit-title"
                  value={selectedRecommendation.title}
                  onChange={(e) => setSelectedRecommendation({ 
                    ...selectedRecommendation, 
                    title: e.target.value 
                  })}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  value={selectedRecommendation.description}
                  onChange={(e) => setSelectedRecommendation({ 
                    ...selectedRecommendation, 
                    description: e.target.value 
                  })}
                />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-category">Category</Label>
                  <Select
                    value={selectedRecommendation.category}
                    onValueChange={(value) => setSelectedRecommendation({ 
                      ...selectedRecommendation, 
                      category: value 
                    })}
                  >
                    <SelectTrigger id="edit-category">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="skills">Skills</SelectItem>
                      <SelectItem value="networking">Networking</SelectItem>
                      <SelectItem value="mindset">Mindset</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="edit-priority">Priority</Label>
                  <Select
                    value={selectedRecommendation.priority}
                    onValueChange={(value) => setSelectedRecommendation({ 
                      ...selectedRecommendation, 
                      priority: value 
                    })}
                  >
                    <SelectTrigger id="edit-priority">
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="edit-estimatedTime">Estimated Time (minutes)</Label>
                <Input
                  id="edit-estimatedTime"
                  type="number"
                  value={selectedRecommendation.estimatedTimeMinutes.toString()}
                  onChange={(e) => setSelectedRecommendation({ 
                    ...selectedRecommendation, 
                    estimatedTimeMinutes: parseInt(e.target.value) || 0 
                  })}
                  min="0"
                />
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch
                  id="edit-recommendation-enabled"
                  checked={selectedRecommendation.enabled}
                  onCheckedChange={(checked) => setSelectedRecommendation({ 
                    ...selectedRecommendation, 
                    enabled: checked 
                  })}
                />
                <Label htmlFor="edit-recommendation-enabled">Enable Recommendation</Label>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsEditOpen(false);
                setSelectedRecommendation(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={handleUpdateRecommendation}
              disabled={updateRecommendation.isPending}
            >
              {updateRecommendation.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Updating...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Recommendation Confirmation Dialog */}
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-600">
              Are you sure you want to delete the recommendation <strong>{selectedRecommendation?.title}</strong>? This action cannot be undone.
            </p>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsDeleteOpen(false);
                setSelectedRecommendation(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={handleDeleteRecommendation}
              disabled={deleteRecommendation.isPending}
            >
              {deleteRecommendation.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Deleting...
                </>
              ) : (
                'Delete Recommendation'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
