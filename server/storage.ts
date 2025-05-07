import { 
  User, users, InsertUser, 
  Assessment, assessments, InsertAssessment,
  AssessmentResult, assessmentResults, InsertAssessmentResult,
  Recommendation, recommendations, InsertRecommendation,
  UserRecommendation, userRecommendations, InsertUserRecommendation,
  Achievement, achievements, InsertAchievement,
  UserAchievement, userAchievements, InsertUserAchievement,
  CoachProfile, coachProfiles, InsertCoachProfile,
  Appointment, appointments, InsertAppointment,
  UserResume, userResumes, InsertUserResume,
  UserInterview, userInterviews, InsertUserInterview,
  Event, events, InsertEvent,
  EventRegistration, eventRegistrations, InsertEventRegistration,
  LoginCredentials
} from "@shared/schema";
import { db } from "./db";
import { eq, and, isNull, desc, gt, ne, count } from "drizzle-orm";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

// Secret key for JWT signing
const JWT_SECRET = process.env.JWT_SECRET || "career-grit-secret-key";

// Storage interface defining all operations
export interface IStorage {
  // User Management
  getUsers(): Promise<User[]>;
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, userData: Partial<User>): Promise<User | undefined>;
  deleteUser(id: number): Promise<boolean>;
  authenticateUser(credentials: LoginCredentials): Promise<User | undefined>;
  verifyToken(token: string): Promise<{ id: number, role: string } | null>;
  generateToken(user: User): string;
  upsertUser(user: { id: string, username: string, email: string | null, firstName: string | null, lastName: string | null, bio: string | null, profileImageUrl: string | null }): Promise<User>;

  // Assessment Management
  getAssessments(): Promise<Assessment[]>;
  getAssessment(id: number): Promise<Assessment | undefined>;
  createAssessment(assessment: InsertAssessment): Promise<Assessment>;
  updateAssessment(id: number, assessmentData: Partial<Assessment>): Promise<Assessment | undefined>;
  deleteAssessment(id: number): Promise<boolean>;
  
  // Assessment Results
  getAssessmentResults(): Promise<AssessmentResult[]>;
  getUserAssessmentResults(userId: number): Promise<AssessmentResult[]>;
  getAssessmentResult(id: number): Promise<AssessmentResult | undefined>;
  createAssessmentResult(result: InsertAssessmentResult): Promise<AssessmentResult>;
  updateAssessmentResult(id: number, resultData: Partial<AssessmentResult>): Promise<AssessmentResult | undefined>;
  
  // Recommendations Management
  getRecommendations(): Promise<Recommendation[]>;
  getRecommendation(id: number): Promise<Recommendation | undefined>;
  getRecommendationByTitle(title: string): Promise<Recommendation | undefined>;
  createRecommendation(recommendation: InsertRecommendation): Promise<Recommendation>;
  updateRecommendation(id: number, recommendationData: Partial<Recommendation>): Promise<Recommendation | undefined>;
  deleteRecommendation(id: number): Promise<boolean>;
  
  // User Recommendations
  getUserRecommendations(userId: number): Promise<UserRecommendation[]>;
  getUserRecommendationsByUserId(userId: number): Promise<UserRecommendation[]>;
  createUserRecommendation(userRecommendation: InsertUserRecommendation): Promise<UserRecommendation>;
  updateUserRecommendation(id: number, userRecommendationData: Partial<UserRecommendation>): Promise<UserRecommendation | undefined>;
  
  // Achievements
  getAchievements(): Promise<Achievement[]>;
  getAchievement(id: number): Promise<Achievement | undefined>;
  createAchievement(achievement: InsertAchievement): Promise<Achievement>;
  updateAchievement(id: number, achievementData: Partial<Achievement>): Promise<Achievement | undefined>;
  deleteAchievement(id: number): Promise<boolean>;
  
  // User Achievements
  getUserAchievements(userId: number): Promise<UserAchievement[]>;
  createUserAchievement(userAchievement: InsertUserAchievement): Promise<UserAchievement>;
  
  // Coach Profiles
  getCoachProfiles(): Promise<CoachProfile[]>;
  getCoachProfile(id: number): Promise<CoachProfile | undefined>;
  getCoachProfileByUserId(userId: number): Promise<CoachProfile | undefined>;
  createCoachProfile(coachProfile: InsertCoachProfile): Promise<CoachProfile>;
  updateCoachProfile(id: number, coachProfileData: Partial<CoachProfile>): Promise<CoachProfile | undefined>;
  
  // Appointments
  getAppointments(): Promise<Appointment[]>;
  getUserAppointments(userId: number): Promise<Appointment[]>;
  getCoachAppointments(coachId: number): Promise<Appointment[]>;
  getAppointment(id: number): Promise<Appointment | undefined>;
  createAppointment(appointment: InsertAppointment): Promise<Appointment>;
  updateAppointment(id: number, appointmentData: Partial<Appointment>): Promise<Appointment | undefined>;
  deleteAppointment(id: number): Promise<boolean>;
  
  // User Resumes
  getUserResumes(userId: number): Promise<UserResume[]>;
  getUserResume(id: number): Promise<UserResume | undefined>;
  getLatestUserResume(userId: number): Promise<UserResume | undefined>;
  createUserResume(userResume: InsertUserResume): Promise<UserResume>;
  updateUserResume(id: number, userResumeData: Partial<UserResume>): Promise<UserResume | undefined>;
  
  // User Interviews
  getUserInterviews(userId: number): Promise<UserInterview[]>;
  getUserInterview(id: number): Promise<UserInterview | undefined>;
  createUserInterview(userInterview: InsertUserInterview): Promise<UserInterview>;
  updateUserInterview(id: number, userInterviewData: Partial<UserInterview>): Promise<UserInterview | undefined>;
  
  // Events
  getEvents(): Promise<Event[]>;
  getEvent(id: number): Promise<Event | undefined>;
  getUpcomingEvents(): Promise<Event[]>;
  createEvent(event: InsertEvent): Promise<Event>;
  updateEvent(id: number, eventData: Partial<Event>): Promise<Event | undefined>;
  deleteEvent(id: number): Promise<boolean>;
  
  // Event Registrations
  getEventRegistrations(eventId: number): Promise<EventRegistration[]>;
  getUserEventRegistrations(userId: number): Promise<EventRegistration[]>;
  getEventRegistration(userId: number, eventId: number): Promise<EventRegistration | undefined>;
  createEventRegistration(registration: InsertEventRegistration): Promise<EventRegistration>;
  updateEventRegistration(id: number, registrationData: Partial<EventRegistration>): Promise<EventRegistration | undefined>;
  deleteEventRegistration(id: number): Promise<boolean>;
}

// PostgreSQL Database Storage implementation
export class DatabaseStorage implements IStorage {
  // User Management
  async getUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async getUser(id: number): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result.length > 0 ? result[0] : undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.email, email));
    return result.length > 0 ? result[0] : undefined;
  }

  async createUser(userData: InsertUser): Promise<User> {
    // Hash password before storing
    const hashedPassword = await bcrypt.hash(userData.password, 10);
    
    const result = await db.insert(users).values({
      ...userData,
      password: hashedPassword
    }).returning();
    
    return result[0];
  }

  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    // If password is being updated, hash it
    if (userData.password) {
      userData.password = await bcrypt.hash(userData.password, 10);
    }
    
    const result = await db
      .update(users)
      .set(userData)
      .where(eq(users.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }

  async deleteUser(id: number): Promise<boolean> {
    const result = await db
      .delete(users)
      .where(eq(users.id, id))
      .returning({ id: users.id });
    
    return result.length > 0;
  }

  async authenticateUser(credentials: LoginCredentials): Promise<User | undefined> {
    const user = await this.getUserByEmail(credentials.email);
    
    if (!user) {
      return undefined;
    }
    
    const isPasswordValid = await bcrypt.compare(credentials.password, user.password);
    
    return isPasswordValid ? user : undefined;
  }

  // JWT Token methods
  generateToken(user: User): string {
    return jwt.sign(
      { id: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
  }

  async verifyToken(token: string): Promise<{ id: number, role: string } | null> {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { id: number, role: string };
      // Verify the user exists
      const user = await this.getUser(decoded.id);
      if (!user) {
        return null;
      }
      return { id: decoded.id, role: decoded.role };
    } catch (error) {
      return null;
    }
  }
  
  async upsertUser(userData: { 
    id: string, 
    username: string, 
    email: string | null, 
    firstName: string | null, 
    lastName: string | null, 
    bio: string | null, 
    profileImageUrl: string | null 
  }): Promise<User> {
    // Try to find existing user by id
    const userId = parseInt(userData.id, 10);
    const existingUser = await this.getUser(userId);
    
    if (existingUser) {
      // Update the user
      const updatedUser = await this.updateUser(userId, {
        email: userData.email || existingUser.email,
        firstName: userData.firstName || existingUser.firstName,
        lastName: userData.lastName || existingUser.lastName,
      });
      return updatedUser!;
    }
    
    // Create a new user
    return await this.createUser({
      email: userData.email || `${userData.username}@example.com`,
      firstName: userData.firstName || userData.username,
      lastName: userData.lastName || '',
      password: Math.random().toString(36).substring(2, 15), // Random password
      role: 'user'
    });
  }

  // Assessment Management
  async getAssessments(): Promise<Assessment[]> {
    return await db.select().from(assessments);
  }

  async getAssessment(id: number): Promise<Assessment | undefined> {
    const result = await db.select().from(assessments).where(eq(assessments.id, id));
    return result.length > 0 ? result[0] : undefined;
  }

  async createAssessment(assessmentData: InsertAssessment): Promise<Assessment> {
    const result = await db.insert(assessments).values(assessmentData).returning();
    return result[0];
  }

  async updateAssessment(id: number, assessmentData: Partial<Assessment>): Promise<Assessment | undefined> {
    const result = await db
      .update(assessments)
      .set(assessmentData)
      .where(eq(assessments.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }

  async deleteAssessment(id: number): Promise<boolean> {
    const result = await db
      .delete(assessments)
      .where(eq(assessments.id, id))
      .returning({ id: assessments.id });
    
    return result.length > 0;
  }

  // Assessment Results
  async getAssessmentResults(): Promise<AssessmentResult[]> {
    return await db.select().from(assessmentResults);
  }

  async getUserAssessmentResults(userId: number): Promise<AssessmentResult[]> {
    return await db.select().from(assessmentResults).where(eq(assessmentResults.userId, userId));
  }

  async getAssessmentResult(id: number): Promise<AssessmentResult | undefined> {
    const result = await db.select().from(assessmentResults).where(eq(assessmentResults.id, id));
    return result.length > 0 ? result[0] : undefined;
  }

  async createAssessmentResult(resultData: InsertAssessmentResult): Promise<AssessmentResult> {
    const result = await db.insert(assessmentResults).values(resultData).returning();
    return result[0];
  }

  async updateAssessmentResult(id: number, resultData: Partial<AssessmentResult>): Promise<AssessmentResult | undefined> {
    const result = await db
      .update(assessmentResults)
      .set(resultData)
      .where(eq(assessmentResults.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }

  // Recommendations Management
  async getRecommendations(): Promise<Recommendation[]> {
    return await db.select().from(recommendations);
  }

  async getRecommendation(id: number): Promise<Recommendation | undefined> {
    const result = await db.select().from(recommendations).where(eq(recommendations.id, id));
    return result.length > 0 ? result[0] : undefined;
  }
  
  async getRecommendationByTitle(title: string): Promise<Recommendation | undefined> {
    const result = await db.select().from(recommendations).where(eq(recommendations.title, title));
    return result.length > 0 ? result[0] : undefined;
  }

  async createRecommendation(recommendationData: InsertRecommendation): Promise<Recommendation> {
    const result = await db.insert(recommendations).values(recommendationData).returning();
    return result[0];
  }

  async updateRecommendation(id: number, recommendationData: Partial<Recommendation>): Promise<Recommendation | undefined> {
    const result = await db
      .update(recommendations)
      .set(recommendationData)
      .where(eq(recommendations.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }

  async deleteRecommendation(id: number): Promise<boolean> {
    const result = await db
      .delete(recommendations)
      .where(eq(recommendations.id, id))
      .returning({ id: recommendations.id });
    
    return result.length > 0;
  }

  // User Recommendations
  async getUserRecommendations(userId: number): Promise<UserRecommendation[]> {
    return await db.select().from(userRecommendations).where(eq(userRecommendations.userId, userId));
  }
  
  // This is an alias for getUserRecommendations for consistency
  async getUserRecommendationsByUserId(userId: number): Promise<UserRecommendation[]> {
    return await this.getUserRecommendations(userId);
  }

  async createUserRecommendation(userRecommendationData: InsertUserRecommendation): Promise<UserRecommendation> {
    const result = await db.insert(userRecommendations).values(userRecommendationData).returning();
    return result[0];
  }

  async updateUserRecommendation(id: number, userRecommendationData: Partial<UserRecommendation>): Promise<UserRecommendation | undefined> {
    const result = await db
      .update(userRecommendations)
      .set(userRecommendationData)
      .where(eq(userRecommendations.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }

  // Achievements
  async getAchievements(): Promise<Achievement[]> {
    return await db.select().from(achievements);
  }

  async getAchievement(id: number): Promise<Achievement | undefined> {
    const result = await db.select().from(achievements).where(eq(achievements.id, id));
    return result.length > 0 ? result[0] : undefined;
  }

  async createAchievement(achievementData: InsertAchievement): Promise<Achievement> {
    const result = await db.insert(achievements).values(achievementData).returning();
    return result[0];
  }

  async updateAchievement(id: number, achievementData: Partial<Achievement>): Promise<Achievement | undefined> {
    const result = await db
      .update(achievements)
      .set(achievementData)
      .where(eq(achievements.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }

  async deleteAchievement(id: number): Promise<boolean> {
    const result = await db
      .delete(achievements)
      .where(eq(achievements.id, id))
      .returning({ id: achievements.id });
    
    return result.length > 0;
  }

  // User Achievements
  async getUserAchievements(userId: number): Promise<UserAchievement[]> {
    return await db.select().from(userAchievements).where(eq(userAchievements.userId, userId));
  }

  async createUserAchievement(userAchievementData: InsertUserAchievement): Promise<UserAchievement> {
    const result = await db.insert(userAchievements).values(userAchievementData).returning();
    return result[0];
  }

  // Coach Profiles
  async getCoachProfiles(): Promise<CoachProfile[]> {
    return await db.select().from(coachProfiles);
  }

  async getCoachProfile(id: number): Promise<CoachProfile | undefined> {
    const result = await db.select().from(coachProfiles).where(eq(coachProfiles.id, id));
    return result.length > 0 ? result[0] : undefined;
  }

  async getCoachProfileByUserId(userId: number): Promise<CoachProfile | undefined> {
    const result = await db.select().from(coachProfiles).where(eq(coachProfiles.userId, userId));
    return result.length > 0 ? result[0] : undefined;
  }

  async createCoachProfile(coachProfileData: InsertCoachProfile): Promise<CoachProfile> {
    const result = await db.insert(coachProfiles).values(coachProfileData).returning();
    return result[0];
  }

  async updateCoachProfile(id: number, coachProfileData: Partial<CoachProfile>): Promise<CoachProfile | undefined> {
    const result = await db
      .update(coachProfiles)
      .set(coachProfileData)
      .where(eq(coachProfiles.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }

  // Appointments
  async getAppointments(): Promise<Appointment[]> {
    return await db.select().from(appointments);
  }

  async getUserAppointments(userId: number): Promise<Appointment[]> {
    return await db.select().from(appointments).where(eq(appointments.userId, userId));
  }

  async getCoachAppointments(coachId: number): Promise<Appointment[]> {
    return await db.select().from(appointments).where(eq(appointments.coachId, coachId));
  }

  async getAppointment(id: number): Promise<Appointment | undefined> {
    const result = await db.select().from(appointments).where(eq(appointments.id, id));
    return result.length > 0 ? result[0] : undefined;
  }

  async createAppointment(appointmentData: InsertAppointment): Promise<Appointment> {
    const result = await db.insert(appointments).values(appointmentData).returning();
    return result[0];
  }

  async updateAppointment(id: number, appointmentData: Partial<Appointment>): Promise<Appointment | undefined> {
    try {
      // First verify if the appointment exists
      const existingAppointment = await this.getAppointment(id);
      if (!existingAppointment) {
        return undefined;
      }
      
      // For date fields, we need special handling
      let updateData: Record<string, any> = {};
      
      // Process the appointment data, converting string dates to Date objects
      for (const [key, value] of Object.entries(appointmentData)) {
        if (value === undefined) continue;
        
        // Handle date fields if they're strings
        if ((key === 'startTime' || key === 'endTime') && typeof value === 'string') {
          // Use drizzle's SQL to create a properly formatted date
          updateData[key] = value; // Direct ISO string which SQL accepts
        } else {
          updateData[key] = value;
        }
      }
      
      // If there's nothing to update, return the original appointment
      if (Object.keys(updateData).length === 0) {
        return existingAppointment;
      }
      
      console.log('Raw update data:', appointmentData);
      console.log('Processed update data:', updateData);
      
      // Use the 'pg' pool for direct SQL access with proper error handling
      const { pgPool } = await import('./db');
      
      // Build SET statements dynamically - convert camelCase to snake_case for PostgreSQL
      const keyMap: Record<string, string> = {
        startTime: 'start_time',
        endTime: 'end_time',
        meetingType: 'meeting_type',
        sessionAgenda: 'session_agenda',
        meetingLink: 'meeting_link',
        userProfileId: 'user_profile_id',
        preferredCoachId: 'preferred_coach_id',
        roundRobinAssigned: 'round_robin_assigned',
        notes: 'notes',
        feedback: 'feedback',
        status: 'status'
      };
      
      const setClauses = Object.entries(updateData).map(([key, _], i) => {
        const dbColumn = keyMap[key] || key;
        return `"${dbColumn}" = $${i + 2}`; // $1 is id
      }).join(', ');
      
      const query = `
        UPDATE appointments 
        SET ${setClauses} 
        WHERE id = $1 
        RETURNING *
      `;
      
      const values = [id, ...Object.values(updateData)];
      console.log('Executing SQL update:', query, values);
      
      const result = await pgPool.query(query, values);
      
      if (result.rows.length === 0) {
        console.error('Update did not affect any rows');
        return undefined;
      }
      
      console.log('Update successful:', result.rows[0]);
      return result.rows[0] as Appointment;
    } catch (error) {
      console.error('Error updating appointment:', error);
      throw error;
    }
  }

  async deleteAppointment(id: number): Promise<boolean> {
    const result = await db
      .delete(appointments)
      .where(eq(appointments.id, id))
      .returning({ id: appointments.id });
    
    return result.length > 0;
  }
  
  // User Resumes
  async getUserResumes(userId: number): Promise<UserResume[]> {
    return await db.select().from(userResumes).where(eq(userResumes.userId, userId));
  }
  
  async getUserResume(id: number): Promise<UserResume | undefined> {
    const result = await db.select().from(userResumes).where(eq(userResumes.id, id));
    return result.length > 0 ? result[0] : undefined;
  }
  
  async getLatestUserResume(userId: number): Promise<UserResume | undefined> {
    const result = await db
      .select()
      .from(userResumes)
      .where(eq(userResumes.userId, userId))
      .orderBy(desc(userResumes.createdAt))
      .limit(1);
    
    return result.length > 0 ? result[0] : undefined;
  }
  
  async createUserResume(userResumeData: InsertUserResume): Promise<UserResume> {
    const result = await db.insert(userResumes).values(userResumeData).returning();
    return result[0];
  }
  
  async updateUserResume(id: number, userResumeData: Partial<UserResume>): Promise<UserResume | undefined> {
    const result = await db
      .update(userResumes)
      .set({
        ...userResumeData,
        updatedAt: new Date(),
      })
      .where(eq(userResumes.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }
  
  // User Interviews
  async getUserInterviews(userId: number): Promise<UserInterview[]> {
    return await db.select().from(userInterviews).where(eq(userInterviews.userId, userId));
  }
  
  async getUserInterview(id: number): Promise<UserInterview | undefined> {
    const result = await db.select().from(userInterviews).where(eq(userInterviews.id, id));
    return result.length > 0 ? result[0] : undefined;
  }
  
  async createUserInterview(userInterviewData: InsertUserInterview): Promise<UserInterview> {
    const result = await db.insert(userInterviews).values(userInterviewData).returning();
    return result[0];
  }
  
  async updateUserInterview(id: number, userInterviewData: Partial<UserInterview>): Promise<UserInterview | undefined> {
    const result = await db
      .update(userInterviews)
      .set(userInterviewData)
      .where(eq(userInterviews.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }

  // Events
  async getEvents(): Promise<Event[]> {
    return await db.select().from(events).where(eq(events.isEnabled, true));
  }

  async getEvent(id: number): Promise<Event | undefined> {
    const result = await db.select().from(events).where(eq(events.id, id));
    return result.length > 0 ? result[0] : undefined;
  }
  
  async getEventById(id: number): Promise<Event | undefined> {
    return this.getEvent(id);
  }

  async getUpcomingEvents(): Promise<Event[]> {
    const now = new Date();
    return await db
      .select()
      .from(events)
      .where(
        and(
          eq(events.isEnabled, true),
          // Only show events that haven't ended yet
          // Comparing the endTime with current date to show only future events
          gt(events.endTime, now)
        )
      )
      .orderBy(events.startTime);
  }

  async createEvent(eventData: InsertEvent): Promise<Event> {
    const result = await db.insert(events).values({
      ...eventData,
      isEnabled: true
    }).returning();
    return result[0];
  }

  async updateEvent(id: number, eventData: Partial<Event>): Promise<Event | undefined> {
    const result = await db
      .update(events)
      .set(eventData)
      .where(eq(events.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }

  async deleteEvent(id: number): Promise<boolean> {
    // Instead of actually deleting, we set isEnabled to false
    const result = await db
      .update(events)
      .set({ isEnabled: false })
      .where(eq(events.id, id))
      .returning({ id: events.id });
    
    return result.length > 0;
  }

  // Event Registrations
  async getEventRegistrations(eventId: number): Promise<EventRegistration[]> {
    return await db.select().from(eventRegistrations).where(eq(eventRegistrations.eventId, eventId));
  }

  async getUserEventRegistrations(userId: number): Promise<EventRegistration[]> {
    return await db.select().from(eventRegistrations).where(eq(eventRegistrations.userId, userId));
  }

  async getEventRegistration(userId: number, eventId: number): Promise<EventRegistration | undefined> {
    const result = await db
      .select()
      .from(eventRegistrations)
      .where(
        and(
          eq(eventRegistrations.userId, userId),
          eq(eventRegistrations.eventId, eventId)
        )
      );
    return result.length > 0 ? result[0] : undefined;
  }

  async createEventRegistration(registrationData: InsertEventRegistration): Promise<EventRegistration> {
    const result = await db.insert(eventRegistrations).values(registrationData).returning();
    return result[0];
  }

  async updateEventRegistration(id: number, registrationData: Partial<EventRegistration>): Promise<EventRegistration | undefined> {
    const result = await db
      .update(eventRegistrations)
      .set(registrationData)
      .where(eq(eventRegistrations.id, id))
      .returning();
    
    return result.length > 0 ? result[0] : undefined;
  }

  async deleteEventRegistration(id: number): Promise<boolean> {
    // Instead of actually deleting, we update the status to 'canceled'
    const result = await db
      .update(eventRegistrations)
      .set({ 
        status: 'canceled',
        canceledAt: new Date()
      })
      .where(eq(eventRegistrations.id, id))
      .returning({ id: eventRegistrations.id });
    
    return result.length > 0;
  }
  
  // Alias for deleteEventRegistration to match the API signature
  async cancelEventRegistration(id: number): Promise<{ id: number }> {
    const result = await db
      .update(eventRegistrations)
      .set({ 
        status: 'canceled',
        canceledAt: new Date()
      })
      .where(eq(eventRegistrations.id, id))
      .returning({ id: eventRegistrations.id });
    
    return result[0];
  }
  
  // Get registration by ID
  async getEventRegistrationById(id: number): Promise<EventRegistration | undefined> {
    const result = await db
      .select()
      .from(eventRegistrations)
      .where(eq(eventRegistrations.id, id));
    
    return result.length > 0 ? result[0] : undefined;
  }
  
  // Get event registration count for capacity checks
  async getEventRegistrationsCount(eventId: number): Promise<number> {
    const registrations = await db
      .select()
      .from(eventRegistrations)
      .where(
        and(
          eq(eventRegistrations.eventId, eventId),
          ne(eventRegistrations.status, 'canceled')
        )
      );
    
    return registrations.length;
  }
}

// Export an instance of the database storage for use in the application
export const storage = new DatabaseStorage();