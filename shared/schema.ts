import { pgTable, text, serial, integer, boolean, json, timestamp, pgEnum } from "drizzle-orm/pg-core";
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

// Coach Profiles table
export const coachProfiles = pgTable("coach_profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  bio: text("bio").notNull(),
  specialties: json("specialties").notNull(),
  availability: json("availability"),
  rating: integer("rating"),
  isApproved: boolean("is_approved").notNull().default(false),
});

// Appointments table
export const appointments = pgTable("appointments", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  coachId: integer("coach_id").notNull(),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  notes: text("notes"),
  feedback: text("feedback"),
  status: appointmentStatusEnum("status").notNull().default("scheduled"),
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

export const insertCoachProfileSchema = createInsertSchema(coachProfiles)
  .omit({ id: true, rating: true, isApproved: true });

export const insertAppointmentSchema = createInsertSchema(appointments)
  .omit({ id: true, notes: true, feedback: true });

export const insertUserResumeSchema = createInsertSchema(userResumes)
  .omit({ id: true, createdAt: true, updatedAt: true });

export const insertUserInterviewSchema = createInsertSchema(userInterviews)
  .omit({ id: true, createdAt: true });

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

export type InsertCoachProfile = z.infer<typeof insertCoachProfileSchema>;
export type CoachProfile = typeof coachProfiles.$inferSelect;

export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointments.$inferSelect;

export type InsertUserInterview = z.infer<typeof insertUserInterviewSchema>;
export type UserInterview = typeof userInterviews.$inferSelect;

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
