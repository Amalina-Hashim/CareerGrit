import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  UserCircle,
  Plus,
  X,
  Save,
  Star,
  Clock,
  Calendar,
  Check,
  AlarmClock,
  Pencil
} from "lucide-react";

export default function CoachProfile() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [newSpecialty, setNewSpecialty] = useState("");
  const [profileData, setProfileData] = useState({
    bio: "",
    specialties: [] as string[],
    availability: {
      monday: [] as string[],
      tuesday: [] as string[],
      wednesday: [] as string[],
      thursday: [] as string[],
      friday: [] as string[],
      saturday: [] as string[],
      sunday: [] as string[]
    }
  });

  // All possible time slots
  const allTimeSlots = [
    "09:00", "10:00", "11:00", "12:00", 
    "13:00", "14:00", "15:00", "16:00", "17:00"
  ];

  // Fetch coach profile
  const { data: coachProfile, isLoading: profileLoading } = useQuery({
    queryKey: ["/api/coach-profiles"],
    select: (data) => data.find((profile: any) => profile.userId === user?.id),
    enabled: !!user?.id
  });

  // Fetch coach appointments
  const { data: appointments, isLoading: appointmentsLoading } = useQuery({
    queryKey: coachProfile ? [`/api/coaches/${coachProfile.id}/appointments`] : null,
    enabled: !!coachProfile?.id
  });

  // Update coach profile mutation
  const updateProfile = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("PUT", `/api/coach-profiles/${coachProfile.id}`, data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/coach-profiles"] });
      toast({
        title: "Profile Updated",
        description: "Your coach profile has been updated successfully.",
        variant: "default",
      });
      setIsEditing(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update profile. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Initialize profile data when coach profile is loaded
  useEffect(() => {
    if (coachProfile) {
      setProfileData({
        bio: coachProfile.bio || "",
        specialties: coachProfile.specialties || [],
        availability: coachProfile.availability || {
          monday: [],
          tuesday: [],
          wednesday: [],
          thursday: [],
          friday: [],
          saturday: [],
          sunday: []
        }
      });
    }
  }, [coachProfile]);

  // Handle adding a specialty
  const handleAddSpecialty = () => {
    if (!newSpecialty.trim()) return;
    
    if (!profileData.specialties.includes(newSpecialty.trim())) {
      setProfileData({
        ...profileData,
        specialties: [...profileData.specialties, newSpecialty.trim()]
      });
    }
    
    setNewSpecialty("");
  };

  // Handle removing a specialty
  const handleRemoveSpecialty = (specialty: string) => {
    setProfileData({
      ...profileData,
      specialties: profileData.specialties.filter(s => s !== specialty)
    });
  };

  // Handle toggling a time slot
  const handleToggleTimeSlot = (day: string, time: string) => {
    const availabilityKey = day as keyof typeof profileData.availability;
    const currentSlots = [...profileData.availability[availabilityKey]];
    
    if (currentSlots.includes(time)) {
      // Remove slot
      setProfileData({
        ...profileData,
        availability: {
          ...profileData.availability,
          [availabilityKey]: currentSlots.filter(slot => slot !== time)
        }
      });
    } else {
      // Add slot
      setProfileData({
        ...profileData,
        availability: {
          ...profileData.availability,
          [availabilityKey]: [...currentSlots, time].sort()
        }
      });
    }
  };

  // Handle saving profile changes
  const handleSaveProfile = () => {
    if (!profileData.bio.trim()) {
      toast({
        title: "Missing Information",
        description: "Please provide a bio for your profile.",
        variant: "destructive",
      });
      return;
    }
    
    if (profileData.specialties.length === 0) {
      toast({
        title: "Missing Information",
        description: "Please add at least one specialty.",
        variant: "destructive",
      });
      return;
    }
    
    updateProfile.mutate(profileData);
  };

  // Check if a time slot is selected
  const isTimeSlotSelected = (day: string, time: string) => {
    const availabilityKey = day as keyof typeof profileData.availability;
    return profileData.availability[availabilityKey].includes(time);
  };

  // Format time string for display (24h -> 12h format)
  const formatTimeDisplay = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
  };

  // Count upcoming appointments
  const upcomingAppointmentsCount = appointments?.filter((a: any) => 
    a.status === "scheduled" && new Date(a.startTime) > new Date()
  )?.length || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <h1 className="text-2xl font-bold text-[#4A4A4A]">Profile Management</h1>
        {!isEditing && (
          <div className="mt-4 md:mt-0">
            <Button 
              className="bg-[#4A90E2] hover:bg-opacity-90"
              onClick={() => setIsEditing(true)}
            >
              <Pencil className="mr-2 h-4 w-4" />
              Edit Profile
            </Button>
          </div>
        )}
      </div>

      {profileLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#4A90E2]"></div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Profile Overview */}
          {!isEditing && coachProfile && (
            <Card>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-start gap-6">
                  <div className="flex-shrink-0 flex flex-col items-center">
                    <div className="h-32 w-32 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-4xl font-medium">
                      {user?.firstName?.[0]}{user?.lastName?.[0]}
                    </div>
                    <div className="mt-4 text-center">
                      <h2 className="text-xl font-semibold">{user?.firstName} {user?.lastName}</h2>
                      <p className="text-gray-500">{user?.email}</p>
                    </div>
                    <div className="mt-3 flex items-center">
                      <Star className="h-4 w-4 text-yellow-500 mr-1" />
                      <span className="font-medium">{coachProfile.rating || "No ratings yet"}</span>
                    </div>
                    
                    <div className="mt-4 w-full">
                      <div className="flex justify-between items-center">
                        <Badge className="bg-blue-100 text-blue-800">
                          <Calendar className="h-3 w-3 mr-1" />
                          {upcomingAppointmentsCount} Upcoming
                        </Badge>
                        {coachProfile.isApproved ? (
                          <Badge className="bg-green-100 text-green-800">
                            <Check className="h-3 w-3 mr-1" />
                            Approved
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700">
                            Pending Approval
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex-1 space-y-6">
                    <div>
                      <h3 className="text-lg font-medium text-[#4A4A4A] mb-2">Bio</h3>
                      <p className="text-gray-700">{coachProfile.bio}</p>
                    </div>
                    
                    <div>
                      <h3 className="text-lg font-medium text-[#4A4A4A] mb-2">Specialties</h3>
                      <div className="flex flex-wrap gap-2">
                        {coachProfile.specialties?.map((specialty: string, idx: number) => (
                          <Badge key={idx} className="bg-[#F4F4F4] text-[#4A4A4A] px-3 py-1">
                            {specialty}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="text-lg font-medium text-[#4A4A4A] mb-2">Availability</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {["monday", "tuesday", "wednesday", "thursday", "friday"].map((day) => {
                          const availabilityKey = day as keyof typeof coachProfile.availability;
                          const slots = coachProfile.availability?.[availabilityKey] || [];
                          
                          if (slots.length === 0) return null;
                          
                          return (
                            <div key={day} className="bg-gray-50 p-3 rounded-md">
                              <div className="font-medium capitalize mb-1">{day}</div>
                              <div className="text-sm text-gray-600 flex flex-wrap gap-1">
                                {slots.map((time: string, idx: number) => (
                                  <span key={idx} className="bg-white px-2 py-1 rounded border">
                                    {formatTimeDisplay(time)}
                                  </span>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          
          {/* Edit Profile Form */}
          {isEditing && (
            <Card>
              <CardContent className="p-6">
                <div className="space-y-6">
                  <div className="flex flex-col items-center">
                    <div className="h-24 w-24 rounded-full bg-[#4A90E2] text-white flex items-center justify-center text-3xl font-medium">
                      {user?.firstName?.[0]}{user?.lastName?.[0]}
                    </div>
                    <div className="mt-3 text-center">
                      <h2 className="text-xl font-semibold">{user?.firstName} {user?.lastName}</h2>
                      <p className="text-gray-500">{user?.email}</p>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="bio">Professional Bio</Label>
                      <Textarea
                        id="bio"
                        placeholder="Write a brief description of your background, expertise, and coaching style..."
                        value={profileData.bio}
                        onChange={(e) => setProfileData({ ...profileData, bio: e.target.value })}
                        className="min-h-[120px]"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Specialties</Label>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {profileData.specialties.map((specialty, idx) => (
                          <Badge key={idx} className="bg-[#F4F4F4] px-3 py-1 flex items-center">
                            {specialty}
                            <button
                              type="button"
                              onClick={() => handleRemoveSpecialty(specialty)}
                              className="ml-2 text-gray-500 hover:text-red-500"
                            >
                              <X className="h-3 w-3" />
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
                          className="text-[#4A90E2] border-[#4A90E2]"
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Availability</Label>
                      <p className="text-sm text-gray-500 mb-3">
                        Select the time slots when you're available for coaching sessions.
                      </p>
                      
                      <div className="space-y-4">
                        {["monday", "tuesday", "wednesday", "thursday", "friday"].map((day) => (
                          <div key={day} className="border rounded-md p-3">
                            <h4 className="font-medium capitalize mb-3">{day}</h4>
                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                              {allTimeSlots.map((time) => (
                                <div
                                  key={`${day}-${time}`}
                                  className={`flex items-center justify-center px-3 py-2 rounded-md text-sm font-medium cursor-pointer transition-colors ${
                                    isTimeSlotSelected(day, time)
                                      ? "bg-[#4A90E2] text-white"
                                      : "bg-gray-50 text-gray-700 hover:bg-gray-100"
                                  }`}
                                  onClick={() => handleToggleTimeSlot(day, time)}
                                >
                                  {formatTimeDisplay(time)}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex justify-end space-x-3 pt-4">
                    <Button
                      variant="outline"
                      onClick={() => {
                        // Reset form to original data
                        if (coachProfile) {
                          setProfileData({
                            bio: coachProfile.bio || "",
                            specialties: coachProfile.specialties || [],
                            availability: coachProfile.availability || {
                              monday: [],
                              tuesday: [],
                              wednesday: [],
                              thursday: [],
                              friday: [],
                              saturday: [],
                              sunday: []
                            }
                          });
                        }
                        setIsEditing(false);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="bg-[#4A90E2] hover:bg-opacity-90"
                      onClick={handleSaveProfile}
                      disabled={updateProfile.isPending}
                    >
                      {updateProfile.isPending ? (
                        <>
                          <span className="animate-spin mr-2 h-4 w-4 border-b-2 border-white rounded-full"></span>
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="mr-2 h-4 w-4" />
                          Save Profile
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          
          {/* Quick Tips */}
          {isEditing && (
            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-medium text-[#4A4A4A] mb-3">Profile Tips</h3>
                <ul className="space-y-2 list-disc pl-5 text-gray-600">
                  <li>Write a detailed but concise bio that highlights your expertise and approach to coaching</li>
                  <li>Add specific specialties that match your skills and experience</li>
                  <li>Set your availability realistically based on your schedule</li>
                  <li>Include any certifications or qualifications in your bio</li>
                  <li>Use professional language that builds trust with potential clients</li>
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
