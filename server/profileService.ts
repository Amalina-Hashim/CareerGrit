import { db } from "./db";
import {
  users,
  userProfiles,
  appointments,
  userInterviews,
  userResumes,
  userRecommendations
} from "@shared/schema";
import { eq, desc, and, isNull } from "drizzle-orm";
import { z } from "zod";
import { scheduleAppointment } from "./schedulerService";

export interface UserProfile {
  id: number;
  userId: number;
  residencyStatus: string | null;
  careerStage: string | null;
  educationLevel: string | null;
  currentJobTitle: string | null;
  currentIndustry: string | null;
  yearsOfExperience: number | null;
  skillsFutureCourses: string[] | null;
  otherTrainings: string[] | null;
  careerGoals: string | null;
  preferredIndustries: string[] | null;
  challengesObstacles: string | null;
  additionalInfo: string | null;
  isCompleted: boolean;
  updatedAt: Date | null;
}

// Schema for validating profile assessment submissions
export const profileAssessmentSchema = z.object({
  userId: z.number(),
  residencyStatus: z.enum(["citizen", "permanent_resident", "employment_pass", "dependent_pass", "student_pass", "work_permit", "other"]).optional(),
  careerStage: z.enum(["student", "early_career", "mid_career", "senior_career", "career_transition", "returning_to_workforce"]).optional(),
  educationLevel: z.enum(["secondary", "diploma", "bachelor", "master", "phd", "other"]).optional(),
  currentJobTitle: z.string().optional(),
  currentIndustry: z.string().optional(),
  yearsOfExperience: z.number().optional(),
  skillsFutureCourses: z.array(z.string()).optional(),
  otherTrainings: z.array(z.string()).optional(),
  careerGoals: z.string().optional(),
  preferredIndustries: z.array(z.string()).optional(),
  challengesObstacles: z.string().optional(),
  additionalInfo: z.string().optional(),
  
  // Optional fields for scheduling a coaching session
  scheduleCoaching: z.boolean().optional(),
  preferredDate: z.union([z.string(), z.date()]).optional(),
  sessionAgenda: z.string().optional(),
});

export type ProfileAssessmentData = z.infer<typeof profileAssessmentSchema>;

/**
 * Get a user profile by userId
 */
export async function getUserProfile(userId: number): Promise<UserProfile | null> {
  try {
    const profile = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .then(profiles => profiles[0]);
    
    return profile || null;
  } catch (error) {
    console.error("Error fetching user profile:", error);
    return null;
  }
}

/**
 * Create or update a user profile with assessment data
 */
export async function submitProfileAssessment(
  data: ProfileAssessmentData
): Promise<{
  profile: UserProfile;
  appointment: any | null;
}> {
  try {
    const existingProfile = await getUserProfile(data.userId);
    
    // Prepare profile data with proper array handling
    const profileData = {
      userId: data.userId,
      residencyStatus: data.residencyStatus,
      careerStage: data.careerStage,
      educationLevel: data.educationLevel,
      currentJobTitle: data.currentJobTitle,
      currentIndustry: data.currentIndustry,
      yearsOfExperience: data.yearsOfExperience,
      skillsFutureCourses: Array.isArray(data.skillsFutureCourses) ? data.skillsFutureCourses : [],
      otherTrainings: Array.isArray(data.otherTrainings) ? data.otherTrainings : [],
      careerGoals: data.careerGoals,
      preferredIndustries: Array.isArray(data.preferredIndustries) ? data.preferredIndustries : [],
      challengesObstacles: data.challengesObstacles,
      additionalInfo: data.additionalInfo,
    };
    
    let profile: UserProfile;
    
    if (existingProfile) {
      // Update existing profile
      const [updated] = await db
        .update(userProfiles)
        .set({
          residencyStatus: profileData.residencyStatus,
          careerStage: profileData.careerStage,
          educationLevel: profileData.educationLevel,
          currentJobTitle: profileData.currentJobTitle,
          currentIndustry: profileData.currentIndustry,
          yearsOfExperience: profileData.yearsOfExperience,
          skillsFutureCourses: profileData.skillsFutureCourses,
          otherTrainings: profileData.otherTrainings,
          careerGoals: profileData.careerGoals,
          preferredIndustries: profileData.preferredIndustries,
          challengesObstacles: profileData.challengesObstacles,
          additionalInfo: profileData.additionalInfo,
          isCompleted: true,
          updatedAt: new Date(),
        })
        .where(eq(userProfiles.id, existingProfile.id))
        .returning();
      
      profile = updated;
    } else {
      // Create new profile
      const [created] = await db
        .insert(userProfiles)
        .values({
          userId: profileData.userId,
          residencyStatus: profileData.residencyStatus,
          careerStage: profileData.careerStage,
          educationLevel: profileData.educationLevel,
          currentJobTitle: profileData.currentJobTitle,
          currentIndustry: profileData.currentIndustry,
          yearsOfExperience: profileData.yearsOfExperience,
          skillsFutureCourses: profileData.skillsFutureCourses,
          otherTrainings: profileData.otherTrainings,
          careerGoals: profileData.careerGoals,
          preferredIndustries: profileData.preferredIndustries,
          challengesObstacles: profileData.challengesObstacles,
          additionalInfo: profileData.additionalInfo,
          isCompleted: true,
          updatedAt: new Date(),
        })
        .returning();
      
      profile = created;
      
      // Update user's career readiness score based on assessment
      // Function is now exported and can be called from other modules
      await updateCareerReadinessScore(data.userId);
    }
    
    // Always update career readiness score when profile is updated as well
    // This ensures the score is recalculated whenever the profile changes
    await updateCareerReadinessScore(data.userId);
    
    // We no longer auto-schedule here to prevent duplicate appointments
    // The scheduling is done in the CoachScheduler component
    let appointment = null;
    
    return {
      profile,
      appointment,
    };
  } catch (error) {
    console.error("Error submitting profile assessment:", error);
    throw error;
  }
}

/**
 * Calculate and update the user's career readiness score
 * Exported so it can be called from various places (profile submission, assessment completion)
 */
export async function updateCareerReadinessScore(userId: number): Promise<void> {
  try {
    const profile = await getUserProfile(userId);
    
    if (!profile) {
      console.log(`No profile found for user ${userId}, creating base career readiness score`);
      // Even without a profile, we'll set a base score for completing an assessment
      await db
        .update(users)
        .set({
          careerReadinessScore: 25, // Base score for assessment completion without a profile
        })
        .where(eq(users.id, userId));
      return;
    }
    
    // Calculate score based on profile completeness and assessment completion
    let score = 0;
    
    // Base points for completing the assessment (20% of total score)
    score += 20;
    
    // Add points for different completed sections (50% of total score)
    if (profile.currentJobTitle) score += 5;
    if (profile.currentIndustry) score += 5;
    if (profile.yearsOfExperience) score += 5;
    if (profile.skillsFutureCourses && profile.skillsFutureCourses.length > 0) score += 5;
    if (profile.otherTrainings && profile.otherTrainings.length > 0) score += 5;
    if (profile.careerGoals) score += 10;
    if (profile.preferredIndustries && profile.preferredIndustries.length > 0) score += 5;
    if (profile.challengesObstacles) score += 10;
    
    // Check for additional career development components (30% of total score)
    
    try {
      // Check if user has completed mock interviews (10%)
      const interviews = await db
        .select()
        .from(userInterviews)
        .where(eq(userInterviews.userId, userId))
        .limit(1);
        
      if (interviews.length > 0) {
        score += 10;
      }
    } catch (error) {
      console.error("Error checking user interviews:", error);
    }
    
    try {
      // Check if user has created a resume (10%)
      const resumes = await db
        .select()
        .from(userResumes)
        .where(eq(userResumes.userId, userId))
        .limit(1);
        
      if (resumes.length > 0) {
        score += 10;
      }
    } catch (error) {
      console.error("Error checking user resumes:", error);
    }
    
    try {
      // Check if user has done job searches (10%)
      // Since we don't have a jobSearches table yet, we'll check if the user has received job recommendations
      const recommendations = await db
        .select()
        .from(userRecommendations)
        .where(eq(userRecommendations.userId, userId))
        .limit(1);
        
      if (recommendations.length > 0) {
        score += 10;
      }
    } catch (error) {
      console.error("Error checking user recommendations:", error);
    }
    
    // Cap score at 100
    score = Math.min(score, 100);
    
    console.log(`Updating career readiness score for user ${userId} to ${score}`);
    
    // Update user's career readiness score
    await db
      .update(users)
      .set({
        careerReadinessScore: score,
      })
      .where(eq(users.id, userId));
  } catch (error) {
    console.error("Error updating career readiness score:", error);
  }
}

/**
 * Check if a user has completed their profile assessment
 */
export async function hasCompletedProfileAssessment(userId: number): Promise<boolean> {
  try {
    const profile = await getUserProfile(userId);
    return !!(profile && profile.isCompleted);
  } catch (error) {
    console.error("Error checking if user completed profile assessment:", error);
    return false;
  }
}

/**
 * Get user's coaching appointments
 */
export async function getUserAppointments(userId: number): Promise<any[]> {
  try {
    return db
      .select()
      .from(appointments)
      .where(eq(appointments.userId, userId))
      .orderBy(desc(appointments.startTime));
  } catch (error) {
    console.error("Error fetching user appointments:", error);
    return [];
  }
}

/**
 * Get users who need coaching (completed profile but no appointment)
 */
export async function getUsersNeedingCoaching(): Promise<any[]> {
  try {
    const profiles = await db
      .select({
        userId: userProfiles.userId,
      })
      .from(userProfiles)
      .where(eq(userProfiles.isCompleted, true))
      .as("completed_profiles");

    const usersWithAppointments = await db
      .select({
        userId: appointments.userId,
      })
      .from(appointments)
      .as("user_appointments");

    // Get users who have completed profiles but no appointments
    const usersNeedingCoaching = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.id, profiles.userId),
          isNull(usersWithAppointments.userId)
        )
      );

    return usersNeedingCoaching;
  } catch (error) {
    console.error("Error finding users needing coaching:", error);
    return [];
  }
}