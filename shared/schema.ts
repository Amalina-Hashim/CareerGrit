import { pgTable, text, serial, integer, boolean, json, timestamp, pgEnum, varchar, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums
export const userRoleEnum = pgEnum("user_role", ["user", "coach", "admin"]);
export const assessmentStatusEnum = pgEnum("assessment_status", ["not_started", "in_progress", "completed"]);
export const recommendationCategoryEnum = pgEnum("recommendation_category", ["skills", "networking", "mindset"]);
export const recommendationPriorityEnum = pgEnum("recommendation_priority", ["low", "medium", "high", "critical"]);
export const appointmentStatusEnum = pgEnum("appointment_status", ["scheduled", "completed", "canceled"]);
export const resumeStatusEnum = pgEnum("resume_status", ["not_started", "in_progress", "completed"]);
export const interviewStatusEnum = pgEnum("interview_status", ["completed"]);
export const residencyStatusEnum = pgEnum("residency_status", ["citizen", "permanent_resident", "employment_pass", "dependent_pass", "student_pass", "work_permit", "other"]);
export const careerStageEnum = pgEnum("career_stage", ["student", "early_career", "mid_career", "senior_career", "career_transition", "returning_to_workforce"]);
export const educationLevelEnum = pgEnum("education_level", ["secondary", "diploma", "bachelor", "master", "phd", "other"]);
export const eventTypeEnum = pgEnum("event_type", ["workshop", "webinar", "networking", "conference", "career_fair", "other"]);
export const eventFormatEnum = pgEnum("event_format", ["in_person", "virtual", "hybrid"]);

// Sessions table for authentication
export const sessions = pgTable("sessions", {
  sid: varchar("sid").primaryKey(),
  sess: json("sess").notNull(),
  expire: timestamp("expire").notNull(),
}, (table) => {
  return {
    expireIdx: index("IDX_session_expire").on(table.expire),
  };
});

// Users table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  role: userRoleEnum("role").notNull().default("user"),
  careerReadinessScore: integer("career_readiness_score").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Assessments table
export const assessments = pgTable("assessments", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  questions: json("questions").notNull(),
  enabled: boolean("enabled").notNull().default(true),
});

// Assessment Results table
export const assessmentResults = pgTable("assessment_results", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  assessmentId: integer("assessment_id").notNull(),
  answers: json("answers").notNull(),
  score: integer("score").notNull(),
  status: assessmentStatusEnum("status").notNull().default("not_started"),
  completedAt: timestamp("completed_at"),
});

// Recommendations table
export const recommendations = pgTable("recommendations", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: recommendationCategoryEnum("category").notNull(),
  priority: recommendationPriorityEnum("priority").notNull().default("medium"),
  estimatedTimeMinutes: integer("estimated_time_minutes"),
  enabled: boolean("enabled").notNull().default(true),
});

// User Recommendations table
export const userRecommendations = pgTable("user_recommendations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  recommendationId: integer("recommendation_id").notNull(),
  isCompleted: boolean("is_completed").notNull().default(false),
  completedAt: timestamp("completed_at"),
});

// Achievements table
export const achievements = pgTable("achievements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull(),
  criteria: json("criteria").notNull(),
});

// User Achievements table
export const userAchievements = pgTable("user_achievements", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  achievementId: integer("achievement_id").notNull(),
  earnedAt: timestamp("earned_at").notNull().defaultNow(),
});

// User Profiles table
export const userProfiles = pgTable("user_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  residencyStatus: residencyStatusEnum("residency_status"),
  careerStage: careerStageEnum("career_stage"),
  educationLevel: educationLevelEnum("education_level"),
  currentJobTitle: text("current_job_title"),
  currentIndustry: text("current_industry"),
  yearsOfExperience: integer("years_of_experience"),
  skillsFutureCourses: json("skillsfuture_courses").$type<string[]>(),
  otherTrainings: json("other_trainings").$type<string[]>(),
  careerGoals: text("career_goals"),
  preferredIndustries: json("preferred_industries").$type<string[]>(),
  challengesObstacles: text("challenges_obstacles"),
  additionalInfo: text("additional_info"),
  isCompleted: boolean("is_completed").notNull().default(false),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Coach Profiles table
export const coachProfiles = pgTable("coach_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  bio: text("bio").notNull(),
  specialties: json("specialties").notNull(),
  availability: json("availability"),
  rating: integer("rating"),
  isApproved: boolean("is_approved").notNull().default(false),
  // Added these fields for scheduling
  availableDays: json("available_days").$type<number[]>(), // 0-6 for Sunday-Saturday
  availableTimeStart: text("available_time_start"), // "09:00" format
  availableTimeEnd: text("available_time_end"), // "17:00" format
  sessionDurationMinutes: integer("session_duration_minutes").default(30),
  maxDailyBookings: integer("max_daily_bookings").default(8),
});

// Appointments table
export const appointments = pgTable("appointments", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  coachId: integer("coach_id").notNull(),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  meetingType: text("meeting_type").default("career_consultation"),
  meetingLink: text("meeting_link"),
  sessionAgenda: text("session_agenda"),
  userProfileId: integer("user_profile_id"), // Reference to the profile assessment 
  preferredCoachId: integer("preferred_coach_id"), // For specific coach requests
  roundRobinAssigned: boolean("round_robin_assigned").default(false), // Indicates if this was auto-assigned
  notes: text("notes"),
  feedback: text("feedback"),
  status: appointmentStatusEnum("status").notNull().default("scheduled"),
  createdAt: timestamp("created_at").defaultNow(),
});

// User Resumes table
export const userResumes = pgTable("user_resumes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  content: json("content").notNull(),
  suggestions: json("suggestions").notNull(),
  status: resumeStatusEnum("status").notNull().default("completed"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at"),
});

// User Interviews table
export const userInterviews = pgTable("user_interviews", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  jobTitle: text("job_title").notNull(),
  industry: text("industry"),
  interviewType: text("interview_type").notNull(),
  questions: json("questions").notNull(),
  responses: json("responses").notNull(),
  videoResponseUrls: json("video_response_urls"),
  feedback: text("feedback"),
  score: integer("score").default(0),
  // Add new detailed feedback fields
  strengths: json("strengths").$type<string[]>(),
  areasForImprovement: json("areas_for_improvement").$type<string[]>(),
  tips: json("tips").$type<string[]>(),
  status: interviewStatusEnum("status").notNull().default("completed"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Events table for workshops and webinars
export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  organizer: text("organizer").notNull(),
  eventType: eventTypeEnum("event_type").notNull().default("workshop"),
  format: eventFormatEnum("format").notNull().default("virtual"),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  location: text("location"),
  meetingUrl: text("meeting_url"),
  maxAttendees: integer("max_attendees"),
  coverImage: text("cover_image"),
  tags: json("tags").$type<string[]>().default([]),
  skillsAddressed: json("skills_addressed").$type<string[]>().default([]),
  speakerNames: json("speaker_names").$type<string[]>().default([]),
  speakerBios: json("speaker_bios").$type<string[]>().default([]),
  isEnabled: boolean("is_enabled").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User Event Registrations table
export const eventRegistrations = pgTable("event_registrations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  eventId: integer("event_id").notNull(),
  status: text("status").notNull().default("registered"), // registered, canceled, attended, etc.
  registeredAt: timestamp("registered_at").notNull().defaultNow(),
  canceledAt: timestamp("canceled_at"),
  feedbackProvided: boolean("feedback_provided").default(false),
  feedback: text("feedback"),
  feedbackRating: integer("feedback_rating"),
});

// Insert Schemas
export const insertUserSchema = createInsertSchema(users)
  .omit({ id: true, createdAt: true, careerReadinessScore: true })
  .extend({
    password: z.string(), // Override the default password validation
  });

export const insertAssessmentSchema = createInsertSchema(assessments)
  .omit({ id: true });

export const insertAssessmentResultSchema = createInsertSchema(assessmentResults)
  .omit({ id: true, completedAt: true });

export const insertRecommendationSchema = createInsertSchema(recommendations)
  .omit({ id: true });

export const insertUserRecommendationSchema = createInsertSchema(userRecommendations)
  .omit({ id: true, completedAt: true });

export const insertAchievementSchema = createInsertSchema(achievements)
  .omit({ id: true });

export const insertUserAchievementSchema = createInsertSchema(userAchievements)
  .omit({ id: true, earnedAt: true });

export const insertUserProfileSchema = createInsertSchema(userProfiles)
  .omit({ id: true, updatedAt: true, isCompleted: true });

export const insertCoachProfileSchema = createInsertSchema(coachProfiles)
  .omit({ 
    id: true, 
    rating: true, 
    isApproved: true,
    availableDays: true,
    availableTimeStart: true,
    availableTimeEnd: true,
    sessionDurationMinutes: true,
    maxDailyBookings: true
  });

export const updateCoachAvailabilitySchema = z.object({
  availableDays: z.array(z.number().min(0).max(6)),
  availableTimeStart: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  availableTimeEnd: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  sessionDurationMinutes: z.number().min(15).max(120),
  maxDailyBookings: z.number().min(1).max(24)
});

export const insertAppointmentSchema = createInsertSchema(appointments)
  .omit({ 
    id: true, 
    notes: true, 
    feedback: true, 
    createdAt: true,
    meetingLink: true,
    roundRobinAssigned: true
  });

export const insertUserResumeSchema = createInsertSchema(userResumes)
  .omit({ id: true, createdAt: true, updatedAt: true });

export const insertUserInterviewSchema = createInsertSchema(userInterviews)
  .omit({ id: true, createdAt: true });

export const insertEventSchema = createInsertSchema(events)
  .omit({ id: true, createdAt: true, updatedAt: true, isEnabled: true });

export const insertEventRegistrationSchema = createInsertSchema(eventRegistrations)
  .omit({ 
    id: true, 
    registeredAt: true, 
    canceledAt: true, 
    feedbackProvided: true, 
    feedback: true, 
    feedbackRating: true 
  });

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export type InsertUserResume = z.infer<typeof insertUserResumeSchema>;
export type UserResume = typeof userResumes.$inferSelect;

export type InsertAssessment = z.infer<typeof insertAssessmentSchema>;
export type Assessment = typeof assessments.$inferSelect;

export type InsertAssessmentResult = z.infer<typeof insertAssessmentResultSchema>;
export type AssessmentResult = typeof assessmentResults.$inferSelect;

export type InsertRecommendation = z.infer<typeof insertRecommendationSchema>;
export type Recommendation = typeof recommendations.$inferSelect;

export type InsertUserRecommendation = z.infer<typeof insertUserRecommendationSchema>;
export type UserRecommendation = typeof userRecommendations.$inferSelect;

export type InsertAchievement = z.infer<typeof insertAchievementSchema>;
export type Achievement = typeof achievements.$inferSelect;

export type InsertUserAchievement = z.infer<typeof insertUserAchievementSchema>;
export type UserAchievement = typeof userAchievements.$inferSelect;

export type InsertUserProfile = z.infer<typeof insertUserProfileSchema>;
export type UserProfile = typeof userProfiles.$inferSelect;

export type UpdateCoachAvailability = z.infer<typeof updateCoachAvailabilitySchema>;
export type InsertCoachProfile = z.infer<typeof insertCoachProfileSchema>;
export type CoachProfile = typeof coachProfiles.$inferSelect;

export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointments.$inferSelect;

export type InsertUserInterview = z.infer<typeof insertUserInterviewSchema>;
export type UserInterview = typeof userInterviews.$inferSelect;

export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Event = typeof events.$inferSelect;

export type InsertEventRegistration = z.infer<typeof insertEventRegistrationSchema>;
export type EventRegistration = typeof eventRegistrations.$inferSelect;

// Authentication types
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(), // Remove min length requirement for login
});

export type LoginCredentials = z.infer<typeof loginSchema>;

// Registration type
export const registerSchema = insertUserSchema
  .extend({
    confirmPassword: z.string(),
  })
  .refine(data => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type RegisterData = z.infer<typeof registerSchema>;
