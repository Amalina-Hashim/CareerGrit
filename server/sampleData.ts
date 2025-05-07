import { db } from "./db";
import {
  users,
  coachProfiles,
  userProfiles,
  events,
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

/**
 * Add sample events for testing
 */
export async function addSampleEvents(): Promise<void> {
  try {
    // Check if we already have sample events
    const existingEvents = await db.select().from(events);
    
    if (existingEvents.length > 0) {
      console.log("Sample events already exist");
      return;
    }
    
    // Create sample events
    const sampleEvents = [
      {
        title: "Resume Building Workshop",
        description: "Learn how to craft a standout resume that gets you noticed by recruiters. This hands-on workshop will cover resume structure, content optimization, and ATS-friendly formatting.",
        organizer: "Career Grit",
        eventType: "workshop",
        format: "virtual",
        startTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 1 week from now
        endTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000), // 2 hours later
        meetingUrl: "https://zoom.us/j/123456789",
        maxAttendees: 50,
        coverImage: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=800&q=80",
        tags: ["resume", "job search"],
        skillsAddressed: ["Resume Writing", "Personal Branding"],
        speakerNames: ["Sarah Coach", "John Coach"],
        speakerBios: ["Career transition specialist with 10+ years experience", "Resume expert and former tech recruiter"],
        isEnabled: true,
      },
      {
        title: "Live Virtual Career Fair",
        description: "Join our ongoing virtual career fair! Network with employers, attend breakout sessions, and learn about current job opportunities in real-time. This interactive online event allows you to connect directly with hiring managers.",
        organizer: "Career Grit",
        eventType: "career_fair",
        format: "virtual",
        startTime: new Date(Date.now() - 15 * 60 * 1000), // Started 15 minutes ago
        endTime: new Date(Date.now() + 3 * 60 * 60 * 1000), // Ends 3 hours from now
        location: "Online via Jitsi Meet",
        meetingUrl: "career-grit-virtual-fair",
        maxAttendees: 200,
        coverImage: "https://images.unsplash.com/photo-1591115765373-5207764f72e7?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=800&q=80",
        tags: ["career fair", "networking", "job opportunities"],
        skillsAddressed: ["Networking", "Interview Skills", "Career Planning"],
        speakerNames: ["Emily Tan", "David Wong", "Sarah Chen"],
        speakerBios: [
          "Emily is a career strategist with 12+ years experience working with multinational corporations in Singapore", 
          "David leads talent acquisition for a major tech company in APAC", 
          "Sarah specializes in helping professionals transition to high-growth industries"
        ],
        isEnabled: true,
      },
      {
        title: "Tech Interview Preparation",
        description: "Master the technical interview process with our expert-led preparation session. We'll cover common coding questions, system design problems, and behavioral interview techniques.",
        organizer: "Career Grit",
        eventType: "webinar",
        format: "virtual",
        startTime: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 2 weeks from now
        endTime: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000 + 90 * 60 * 1000), // 1.5 hours later
        meetingUrl: "https://zoom.us/j/987654321",
        maxAttendees: 100,
        coverImage: "https://images.unsplash.com/photo-1587614387466-0a72ca909e16?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=800&q=80",
        tags: ["tech", "interview", "coding"],
        skillsAddressed: ["Technical Interviews", "Algorithm Problem Solving"],
        speakerNames: ["John Coach"],
        speakerBios: ["Former Google interviewer with 8+ years of experience coaching technical candidates"],
        isEnabled: true,
      },
      {
        title: "Singapore Tech Careers Networking Event",
        description: "Connect with tech professionals and hiring managers from Singapore's leading companies. This informal networking session is perfect for expanding your professional connections.",
        organizer: "Career Grit",
        eventType: "networking",
        format: "in_person",
        startTime: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000), // 3 weeks from now
        endTime: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000), // 3 hours later
        location: "The Working Capitol, 1 Keong Saik Road, Singapore 089109",
        maxAttendees: 75,
        coverImage: "https://images.unsplash.com/photo-1536337005238-94b997371b40?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=800&q=80",
        tags: ["networking", "tech careers", "singapore"],
        skillsAddressed: ["Networking", "Communication"],
        speakerNames: ["Mei Coach"],
        speakerBios: ["Networking specialist and career coach with expertise in the Singapore tech industry"],
        isEnabled: true,
      }
    ];
    
    // Insert sample events one by one
    for (const eventData of sampleEvents) {
      await db.insert(events).values({
        title: eventData.title,
        description: eventData.description,
        organizer: eventData.organizer,
        eventType: eventData.eventType as any,
        format: eventData.format as any,
        startTime: eventData.startTime,
        endTime: eventData.endTime,
        location: eventData.location || null,
        meetingUrl: eventData.meetingUrl || null,
        maxAttendees: eventData.maxAttendees,
        coverImage: eventData.coverImage || null,
        tags: eventData.tags,
        skillsAddressed: eventData.skillsAddressed,
        speakerNames: eventData.speakerNames,
        speakerBios: eventData.speakerBios,
        isEnabled: true
      });
    }
    
    console.log("Sample events created successfully");
  } catch (error) {
    console.error("Error creating sample events:", error);
  }
}

/**
 * Initialize all sample data
 */
export async function initSampleData(): Promise<void> {
  await addSampleCoaches();
  await addSampleUserProfiles();
  await addSampleEvents();
  
  console.log("Sample data initialized successfully");
}