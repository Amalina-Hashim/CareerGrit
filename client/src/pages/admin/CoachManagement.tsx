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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  PlusCircle,
  Edit,
  Trash2,
  MoreHorizontal,
  Search,
  CheckCircle,
  XCircle,
  Star,
  Calendar,
  Mail,
  UserCheck,
  ChalkboardTeacher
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

export default function CoachManagement() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [isApproveCoachOpen, setIsApproveCoachOpen] = useState(false);
  const [isEditCoachOpen, setIsEditCoachOpen] = useState(false);
  const [isDeleteCoachOpen, setIsDeleteCoachOpen] = useState(false);
  const [selectedCoach, setSelectedCoach] = useState<any>(null);
  const [editCoachData, setEditCoachData] = useState<any>({
    bio: "",
    specialties: [],
    isApproved: false
  });
  const [newSpecialty, setNewSpecialty] = useState("");

  // Fetch coach profiles
  const { data: coachProfiles, isLoading: coachesLoading } = useQuery({
    queryKey: ["/api/coach-profiles"],
  });

  // Fetch users (to get coach user details)
  const { data: users } = useQuery({
    queryKey: ["/api/users"],
  });

  // Approve/Reject coach mutation
  const updateCoachApproval = useMutation({
    mutationFn: async ({ id, isApproved }: { id: number; isApproved: boolean }) => {
      const res = await apiRequest("PUT", `/api/coach-profiles/${id}`, { isApproved });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coach-profiles"] });
      toast({
        title: "Coach Status Updated",
        description: `The coach has been ${selectedCoach?.isApproved ? "rejected" : "approved"} successfully.`,
        variant: "default",
      });
      setIsApproveCoachOpen(false);
      setSelectedCoach(null);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update coach status. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Update coach profile mutation
  const updateCoachProfile = useMutation({
    mutationFn: async (data: any) => {
      const { id, ...updateData } = data;
      const res = await apiRequest("PUT", `/api/coach-profiles/${id}`, updateData);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coach-profiles"] });
      toast({
        title: "Coach Profile Updated",
        description: "The coach profile has been updated successfully.",
        variant: "default",
      });
      setIsEditCoachOpen(false);
      setSelectedCoach(null);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update coach profile. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Delete coach mutation
  const deleteCoach = useMutation({
    mutationFn: async (id: number) => {
      // Here we're just removing their coach profile, not the user account
      const res = await apiRequest("DELETE", `/api/coach-profiles/${id}`, undefined);
      return res.ok;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coach-profiles"] });
      toast({
        title: "Coach Removed",
        description: "The coach has been removed successfully.",
        variant: "default",
      });
      setIsDeleteCoachOpen(false);
      setSelectedCoach(null);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to remove coach. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Handle approve/reject coach
  const handleUpdateApproval = (approve: boolean) => {
    if (!selectedCoach) return;
    
    updateCoachApproval.mutate({ 
      id: selectedCoach.id, 
      isApproved: approve 
    });
  };

  // Handle updating coach profile
  const handleUpdateCoachProfile = () => {
    if (!selectedCoach) return;
    
    updateCoachProfile.mutate({
      id: selectedCoach.id,
      ...editCoachData
    });
  };

  // Handle adding specialty
  const handleAddSpecialty = () => {
    if (!newSpecialty.trim()) return;
    
    if (!editCoachData.specialties.includes(newSpecialty)) {
      setEditCoachData({
        ...editCoachData,
        specialties: [...editCoachData.specialties, newSpecialty]
      });
    }
    
    setNewSpecialty("");
  };

  // Handle removing specialty
  const handleRemoveSpecialty = (specialty: string) => {
    setEditCoachData({
      ...editCoachData,
      specialties: editCoachData.specialties.filter((s: string) => s !== specialty)
    });
  };

  // Handle deleting coach
  const handleDeleteCoach = () => {
    if (!selectedCoach) return;
    
    deleteCoach.mutate(selectedCoach.id);
  };

  // Filter coaches based on search query
  const filteredCoaches = coachProfiles?.filter((coach: any) => {
    // Get user data for this coach
    const coachUser = users?.find((user: any) => user.id === coach.userId);
    
    const fullName = coachUser 
      ? `${coachUser.firstName} ${coachUser.lastName}`.toLowerCase() 
      : "";
    
    const email = coachUser ? coachUser.email.toLowerCase() : "";
    
    return fullName.includes(searchQuery.toLowerCase()) || 
           email.includes(searchQuery.toLowerCase()) || 
           coach.bio.toLowerCase().includes(searchQuery.toLowerCase()) ||
           coach.specialties.some((s: string) => s.toLowerCase().includes(searchQuery.toLowerCase()));
  });

  // Prepare coach for display with user data
  const prepareCoachForDisplay = (coach: any) => {
    const coachUser = users?.find((user: any) => user.id === coach.userId);
    return {
      ...coach,
      firstName: coachUser?.firstName || "Unknown",
      lastName: coachUser?.lastName || "User",
      email: coachUser?.email || "",
      initials: coachUser 
        ? `${coachUser.firstName[0]}${coachUser.lastName[0]}` 
        : "??"
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Coach Management</h1>
        <div className="mt-4 md:mt-0">
          <Button 
            className="bg-[#4A90E2] hover:bg-opacity-90"
            onClick={() => {
              // This would typically navigate to a page to create a new coach account
              toast({
                title: "Feature Note",
                description: "In a full implementation, this would navigate to a form to create a new coach account.",
                variant: "default",
              });
            }}
          >
            <PlusCircle className="mr-2 h-4 w-4" />
            Add New Coach
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row justify-between space-y-4 md:space-y-0 md:space-x-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search coaches by name, email, or specialties..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {coachesLoading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-12 bg-gray-200 rounded"></div>
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 bg-gray-200 rounded"></div>
              ))}
            </div>
          ) : filteredCoaches && filteredCoaches.length > 0 ? (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Coach</TableHead>
                    <TableHead>Specialties</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCoaches.map((coach: any) => {
                    const displayCoach = prepareCoachForDisplay(coach);
                    return (
                      <TableRow key={coach.id}>
                        <TableCell>
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-10 w-10 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                              {displayCoach.initials}
                            </div>
                            <div className="ml-4">
                              <div className="font-medium">{`${displayCoach.firstName} ${displayCoach.lastName}`}</div>
                              <div className="text-sm text-gray-500">{displayCoach.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {coach.specialties.map((specialty: string, idx: number) => (
                              <Badge key={idx} variant="outline" className="bg-blue-50 text-blue-700">
                                {specialty}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <Star className="h-4 w-4 text-yellow-500 mr-1" />
                            <span>{coach.rating || "N/A"}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {coach.isApproved ? (
                            <Badge className="bg-green-100 text-green-800">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Approved
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-amber-50 text-amber-700">
                              Pending Approval
                            </Badge>
                          )}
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
                                  setSelectedCoach(coach);
                                  setEditCoachData({
                                    bio: coach.bio,
                                    specialties: [...coach.specialties],
                                    isApproved: coach.isApproved
                                  });
                                  setIsEditCoachOpen(true);
                                }}
                              >
                                <Edit className="mr-2 h-4 w-4" />
                                <span>Edit Profile</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                className="cursor-pointer"
                                onClick={() => {
                                  // Placeholder for view appointments feature
                                  toast({
                                    title: "View Appointments",
                                    description: "This would show all appointments for this coach.",
                                    variant: "default",
                                  });
                                }}
                              >
                                <Calendar className="mr-2 h-4 w-4" />
                                <span>View Appointments</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                className="cursor-pointer"
                                onClick={() => {
                                  // Placeholder for send message feature
                                  toast({
                                    title: "Send Message",
                                    description: "This would open a messaging interface.",
                                    variant: "default",
                                  });
                                }}
                              >
                                <Mail className="mr-2 h-4 w-4" />
                                <span>Send Message</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {!coach.isApproved ? (
                                <DropdownMenuItem 
                                  className="cursor-pointer text-green-600 focus:text-green-600"
                                  onClick={() => {
                                    setSelectedCoach(coach);
                                    setIsApproveCoachOpen(true);
                                  }}
                                >
                                  <CheckCircle className="mr-2 h-4 w-4" />
                                  <span>Approve Coach</span>
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem 
                                  className="cursor-pointer text-amber-600 focus:text-amber-600"
                                  onClick={() => {
                                    setSelectedCoach({...coach, isApproved: true});
                                    setIsApproveCoachOpen(true);
                                  }}
                                >
                                  <XCircle className="mr-2 h-4 w-4" />
                                  <span>Revoke Approval</span>
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem 
                                className="cursor-pointer text-red-600 focus:text-red-600"
                                onClick={() => {
                                  setSelectedCoach(coach);
                                  setIsDeleteCoachOpen(true);
                                }}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                <span>Remove Coach</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12 bg-gray-50 rounded-md">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-100 mb-4">
                <ChalkboardTeacher className="h-6 w-6 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">No Coaches Found</h3>
              <p className="text-gray-500 max-w-sm mx-auto mb-4">
                {searchQuery
                  ? "No coaches match your search criteria. Try adjusting your search."
                  : "There are currently no coaches in the system."}
              </p>
              <Button 
                onClick={() => {
                  // This would typically navigate to a page to create a new coach account
                  toast({
                    title: "Feature Note",
                    description: "In a full implementation, this would navigate to a form to create a new coach account.",
                    variant: "default",
                  });
                }}
                className="bg-[#4A90E2] hover:bg-opacity-90"
              >
                <PlusCircle className="mr-2 h-4 w-4" />
                Add New Coach
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Approve/Revoke Coach Dialog */}
      <Dialog open={isApproveCoachOpen} onOpenChange={setIsApproveCoachOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {selectedCoach?.isApproved 
                ? "Revoke Coach Approval" 
                : "Approve Coach"}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {selectedCoach && (
              <div className="space-y-4">
                <div className="flex items-center">
                  <div className="flex-shrink-0 h-12 w-12 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                    {prepareCoachForDisplay(selectedCoach).initials}
                  </div>
                  <div className="ml-4">
                    <div className="font-medium">
                      {`${prepareCoachForDisplay(selectedCoach).firstName} ${prepareCoachForDisplay(selectedCoach).lastName}`}
                    </div>
                    <div className="text-sm text-gray-500">
                      {prepareCoachForDisplay(selectedCoach).email}
                    </div>
                  </div>
                </div>
                
                <div className="text-sm">
                  <p className="font-medium text-gray-500 mb-1">Specialties:</p>
                  <div className="flex flex-wrap gap-1">
                    {selectedCoach.specialties.map((specialty: string, idx: number) => (
                      <Badge key={idx} variant="outline">
                        {specialty}
                      </Badge>
                    ))}
                  </div>
                </div>
                
                <div className="text-sm">
                  <p className="font-medium text-gray-500 mb-1">Bio:</p>
                  <p className="text-gray-700">{selectedCoach.bio}</p>
                </div>
                
                <div className="bg-amber-50 p-3 rounded-md border border-amber-200 text-sm text-amber-800">
                  {selectedCoach.isApproved
                    ? "Revoking approval will prevent this coach from accessing the coach portal and being visible to users for booking."
                    : "Approving this coach will allow them to access the coach portal and be visible to users for booking sessions."}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsApproveCoachOpen(false);
                setSelectedCoach(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              className={selectedCoach?.isApproved
                ? "bg-amber-500 hover:bg-amber-600"
                : "bg-green-600 hover:bg-green-700"}
              onClick={() => handleUpdateApproval(!selectedCoach?.isApproved)}
              disabled={updateCoachApproval.isPending}
            >
              {updateCoachApproval.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  {selectedCoach?.isApproved ? "Revoking..." : "Approving..."}
                </>
              ) : (
                selectedCoach?.isApproved ? "Revoke Approval" : "Approve Coach"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Coach Profile Dialog */}
      <Dialog open={isEditCoachOpen} onOpenChange={setIsEditCoachOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>Edit Coach Profile</DialogTitle>
          </DialogHeader>
          
          {selectedCoach && (
            <div className="grid gap-4 py-4">
              <div className="flex items-center mb-2">
                <div className="flex-shrink-0 h-12 w-12 rounded-full bg-[#4A90E2] text-white flex items-center justify-center">
                  {prepareCoachForDisplay(selectedCoach).initials}
                </div>
                <div className="ml-4">
                  <div className="font-medium">
                    {`${prepareCoachForDisplay(selectedCoach).firstName} ${prepareCoachForDisplay(selectedCoach).lastName}`}
                  </div>
                  <div className="text-sm text-gray-500">
                    {prepareCoachForDisplay(selectedCoach).email}
                  </div>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="bio">Coach Bio</Label>
                <Textarea
                  id="bio"
                  value={editCoachData.bio}
                  onChange={(e) => setEditCoachData({ 
                    ...editCoachData, 
                    bio: e.target.value 
                  })}
                  placeholder="Enter coach's bio and professional background..."
                  className="min-h-[100px]"
                />
              </div>
              
              <div className="space-y-2">
                <Label>Specialties</Label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {editCoachData.specialties.map((specialty: string, idx: number) => (
                    <Badge key={idx} variant="secondary" className="px-3 py-1 flex items-center gap-1">
                      {specialty}
                      <button
                        type="button"
                        onClick={() => handleRemoveSpecialty(specialty)}
                        className="ml-1 text-gray-500 hover:text-red-500"
                      >
                        <XCircle className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
                <div className="flex space-x-2">
                  <Input
                    placeholder="Add a specialty (e.g., Resume Review, Career Transitions)"
                    value={newSpecialty}
                    onChange={(e) => setNewSpecialty(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    onClick={handleAddSpecialty}
                    variant="outline"
                  >
                    Add
                  </Button>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch
                  id="coach-approved"
                  checked={editCoachData.isApproved}
                  onCheckedChange={(checked) => setEditCoachData({ 
                    ...editCoachData, 
                    isApproved: checked 
                  })}
                />
                <Label htmlFor="coach-approved">Approved Coach</Label>
              </div>
              
              <div className="bg-blue-50 p-3 rounded-md border border-blue-200 text-sm text-blue-800">
                Coach profile information is visible to users when they book coaching sessions.
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsEditCoachOpen(false);
                setSelectedCoach(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={handleUpdateCoachProfile}
              disabled={updateCoachProfile.isPending}
            >
              {updateCoachProfile.isPending ? (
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

      {/* Delete Coach Confirmation Dialog */}
      <Dialog open={isDeleteCoachOpen} onOpenChange={setIsDeleteCoachOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Remove Coach</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {selectedCoach && (
              <div className="space-y-4">
                <p className="text-gray-600">
                  Are you sure you want to remove <strong>{`${prepareCoachForDisplay(selectedCoach).firstName} ${prepareCoachForDisplay(selectedCoach).lastName}`}</strong> as a coach? Their user account will remain, but they will lose access to the coach portal.
                </p>
                
                <div className="bg-red-50 p-3 rounded-md border border-red-200 text-sm text-red-800">
                  <p className="font-medium mb-1">Warning:</p>
                  <p>This will cancel all future coaching sessions with this coach. Users will need to reschedule with a different coach.</p>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsDeleteCoachOpen(false);
                setSelectedCoach(null);
              }}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={handleDeleteCoach}
              disabled={deleteCoach.isPending}
            >
              {deleteCoach.isPending ? (
                <>
                  <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                  Removing...
                </>
              ) : (
                'Remove Coach'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
