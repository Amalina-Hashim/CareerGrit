import { db } from "./db";
import {
  users,
  coachProfiles,
  userProfiles,
} from "@shared/schema";
import { hash } from "bcrypt";
import { eq } from "drizzle-orm";

/**
 * Add sample coach data with availabilities
 */
export async function addSampleCoaches(): Promise<void> {
  try {
    // Check if we already have sample coaches
    const existingCoaches = await db.select().from(coachProfiles);
    
    if (existingCoaches.length > 0) {
      console.log("Sample coaches already exist");
      return;
    }
    
    // Create sample coach users if they don't exist
    const existingCoachEmails = [
      "sarah@careergrit.sg",
      "john@careergrit.sg",
      "mei@careergrit.sg"
    ];
    
    for (const email of existingCoachEmails) {
      const existingUser = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .then(users => users[0]);
      
      if (!existingUser) {
        const firstName = email.split('@')[0];
        const password = await hash('password123', 10);
        
        await db.insert(users).values({
          email,
          password,
          firstName: firstName.charAt(0).toUpperCase() + firstName.slice(1),
          lastName: 'Coach',
          role: 'coach',
          careerReadinessScore: 100,
        });
      }
    }
    
    // Get all coach users
    const coachUsers = await db
      .select()
      .from(users)
      .where(eq(users.role, 'coach'));
    
    // Create coach profiles with availabilities
    for (const user of coachUsers) {
      let specialties: string[] = [];
      let availableDays: number[] = [];
      let availableTimeStart = "09:00";
      let availableTimeEnd = "17:00";
      
      if (user.firstName === 'Sarah') {
        specialties = ['Career Transition', 'Resume Building', 'Interview Preparation'];
        availableDays = [1, 2, 3]; // Mon, Tue, Wed
      } else if (user.firstName === 'John') {
        specialties = ['Technical Interviews', 'Leadership Development', 'Salary Negotiation'];
        availableDays = [3, 4, 5]; // Wed, Thu, Fri
      } else if (user.firstName === 'Mei') {
        specialties = ['Job Search Strategy', 'Personal Branding', 'Communication Skills'];
        availableDays = [1, 3, 5]; // Mon, Wed, Fri
      }
      
      await db.insert(coachProfiles).values({
        userId: user.id,
        bio: `Experienced career coach specializing in ${specialties.join(', ')}. Ready to help you reach your career goals.`,
        specialties,
        isApproved: true,
        availableDays,
        availableTimeStart,
        availableTimeEnd,
        sessionDurationMinutes: 30,
        maxDailyBookings: 8,
      });
    }
    
    console.log("Sample coaches created successfully");
  } catch (error) {
    console.error("Error creating sample coaches:", error);
  }
}

/**
 * Add sample user profiles for testing
 */
export async function addSampleUserProfiles(): Promise<void> {
  try {
    // Check if we already have sample user profiles
    const existingProfiles = await db.select().from(userProfiles);
    
    if (existingProfiles.length > 0) {
      console.log("Sample user profiles already exist");
      return;
    }
    
    // Get all regular users
    const regularUsers = await db
      .select()
      .from(users)
      .where(eq(users.role, 'user'));
    
    if (regularUsers.length === 0) {
      console.log("No regular users found");
      return;
    }
    
    // Create a profile for the first user
    const firstUser = regularUsers[0];
    
    await db.insert(userProfiles).values({
      userId: firstUser.id,
      residencyStatus: "citizen",
      careerStage: "mid_career",
      educationLevel: "bachelor",
      currentJobTitle: "Software Developer",
      currentIndustry: "Technology",
      yearsOfExperience: 5,
      skillsFutureCourses: ["Data Analytics Fundamentals", "AI for Business"],
      otherTrainings: ["Agile Project Management", "Cloud Computing"],
      careerGoals: "Looking to transition into a technical leadership role within the next 2 years",
      preferredIndustries: ["Technology", "Finance", "Healthcare"],
      challengesObstacles: "Finding opportunities that balance technical work with leadership responsibilities",
      additionalInfo: "Interested in mentorship opportunities",
      isCompleted: true,
      updatedAt: new Date(),
    });
    
    // Update user's career readiness score
    await db
      .update(users)
      .set({ careerReadinessScore: 85 })
      .where(eq(users.id, firstUser.id));
    
    console.log("Sample user profiles created successfully");
  } catch (error) {
    console.error("Error creating sample user profiles:", error);
  }
}