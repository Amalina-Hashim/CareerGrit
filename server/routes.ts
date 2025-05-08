import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from 'url';
import express from "express";
import { generateMeetingLink, isMeetingAccessible } from "./meetingService";
import { isAuthenticated, setupAuth } from "./auth";

// Get the directory path for the current module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import { 
  loginSchema, 
  registerSchema, 
  insertAssessmentSchema,
  insertAssessmentResultSchema,
  insertRecommendationSchema,
  insertUserRecommendationSchema,
  insertAchievementSchema,
  insertUserAchievementSchema,
  insertCoachProfileSchema,
  insertAppointmentSchema,
  insertUserInterviewSchema,
  updateCoachAvailabilitySchema,
  UserRecommendation,
  // Event-related schemas
  insertEventSchema,
  insertEventRegistrationSchema
} from "@shared/schema";
import { ZodError } from "zod";
import { fromZodError } from "zod-validation-error";

// Types for authenticated requests
// This type extends Express.Request to include the user property with expected properties
// Define a more specific type that's compatible with our auth functions
interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    role: string;
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    careerReadinessScore: number | null;
    createdAt: Date | null;
    [key: string]: any; // Allow for additional properties
  };
}

// Type assertion function to help with route handlers
function asAuthenticatedRequest(req: Request): AuthenticatedRequest {
  return req as AuthenticatedRequest;
}

// Middleware to validate request against zod schema
const validateRequest = (schema: any) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const validationError = fromZodError(err);
        res.status(400).json({ error: validationError.message });
      } else {
        res.status(400).json({ error: "Invalid request data" });
      }
    }
  };
};

// Session-based Authentication middleware
// Instead of our own authenticate function, use the isAuthenticated function from auth.ts
// This will provide better type compatibility across the application
const authenticate = isAuthenticated;

// Role-based authorization middleware
const authorize = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Convert the Request to AuthenticatedRequest
    const authReq = asAuthenticatedRequest(req);
    
    if (!authReq.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!roles.includes(authReq.user.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    next();
  };
};

export async function registerRoutes(app: Express): Promise<Server> {
  // Set up session-based authentication
  setupAuth(app);
  
  // Initialize sample data for development
  try {
    const { addSampleCoaches, addSampleUserProfiles } = await import("./sampleData");
    // Add sample coaches
    await addSampleCoaches();
    // Add sample user profiles
    await addSampleUserProfiles();
    console.log("Sample data initialized successfully");
  } catch (error) {
    console.error("Error initializing sample data:", error);
  }

  // Serve audio files for the interviewer
  app.get('/audio/:filename', (req, res) => {
    const filename = req.params.filename;
    const audioPath = path.join(__dirname, '../public/audio', filename);
    
    if (fs.existsSync(audioPath)) {
      res.set('Content-Type', 'audio/mpeg');
      fs.createReadStream(audioPath).pipe(res);
    } else {
      res.status(404).send('Audio file not found');
    }
  });
  
  // Serve images for the interviewer
  app.use('/images', express.static(path.join(__dirname, '../public/images')));
  app.use('/videos', express.static(path.join(__dirname, '../public/videos')));
  
  // Set proper MIME types for video files
  app.use((req, res, next) => {
    if (req.path.endsWith('.mp4')) {
      res.type('video/mp4');
    }
    next();
  });
  // Authentication routes
  app.post("/api/auth/login", validateRequest(loginSchema), async (req, res) => {
    try {
      const { email, password } = req.body;
      const user = await storage.authenticateUser({ email, password });

      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Generate JWT token
      const token = storage.generateToken(user);
      
      res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role
        }
      });
    } catch (error) {
      res.status(500).json({ message: "Authentication failed" });
    }
  });

  app.post("/api/auth/register", validateRequest(registerSchema), async (req, res) => {
    try {
      const { confirmPassword, ...userData } = req.body;
      
      // Check if user with email already exists
      const existingUser = await storage.getUserByEmail(userData.email);
      if (existingUser) {
        return res.status(400).json({ message: "Email already in use" });
      }

      const user = await storage.createUser(userData);
      // Generate JWT token
      const token = storage.generateToken(user);
      
      res.status(201).json({
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role
        }
      });
    } catch (error) {
      res.status(500).json({ message: "Registration failed" });
    }
  });

  // User management routes
  app.get("/api/users", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      const users = await storage.getUsers();
      res.json(users);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.get("/api/users/:id", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const userId = parseInt(authReq.params.id);
      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Users can only access their own data, admins can access any user
      if (authReq.user?.role !== "admin" && authReq.user?.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      res.json(user);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.put("/api/users/:id", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const userId = parseInt(authReq.params.id);
      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Users can only update their own data, admins can update any user
      if (authReq.user?.role !== "admin" && authReq.user?.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const updatedUser = await storage.updateUser(userId, authReq.body);
      res.json(updatedUser);
    } catch (error) {
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  app.delete("/api/users/:id", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const success = await storage.deleteUser(userId);

      if (!success) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json({ message: "User deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  // Assessment routes
  app.get("/api/assessments", authenticate, async (req, res) => {
    try {
      const assessments = await storage.getAssessments();
      res.json(assessments);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch assessments" });
    }
  });

  app.get("/api/assessments/:id", authenticate, async (req, res) => {
    try {
      const assessmentId = parseInt(req.params.id);
      const assessment = await storage.getAssessment(assessmentId);

      if (!assessment) {
        return res.status(404).json({ message: "Assessment not found" });
      }

      res.json(assessment);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch assessment" });
    }
  });

  app.post("/api/assessments", authenticate, authorize(["admin"]), validateRequest(insertAssessmentSchema), async (req, res) => {
    try {
      const assessment = await storage.createAssessment(req.body);
      res.status(201).json(assessment);
    } catch (error) {
      res.status(500).json({ message: "Failed to create assessment" });
    }
  });

  app.put("/api/assessments/:id", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      const assessmentId = parseInt(req.params.id);
      const assessment = await storage.updateAssessment(assessmentId, req.body);

      if (!assessment) {
        return res.status(404).json({ message: "Assessment not found" });
      }

      res.json(assessment);
    } catch (error) {
      res.status(500).json({ message: "Failed to update assessment" });
    }
  });

  app.delete("/api/assessments/:id", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      const assessmentId = parseInt(req.params.id);
      const success = await storage.deleteAssessment(assessmentId);

      if (!success) {
        return res.status(404).json({ message: "Assessment not found" });
      }

      res.json({ message: "Assessment deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete assessment" });
    }
  });

  // Assessment Results routes
  app.get("/api/assessment-results", authenticate, authorize(["admin", "coach"]), async (req, res) => {
    try {
      const results = await storage.getAssessmentResults();
      res.json(results);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch assessment results" });
    }
  });

  app.get("/api/users/:userId/assessment-results", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const userId = parseInt(authReq.params.userId);
      
      // Users can only access their own results, coaches and admins can access any user's results
      if (authReq.user?.role === "user" && authReq.user.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const results = await storage.getUserAssessmentResults(userId);
      res.json(results);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user assessment results" });
    }
  });

  app.post("/api/assessment-results", authenticate, validateRequest(insertAssessmentResultSchema), async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      // Get the user ID from the authenticated user or from the request body
      const userId = authReq.user?.id || authReq.body.userId;
      
      // Create the assessment result
      const result = await storage.createAssessmentResult({
        ...authReq.body,
        userId
      });
      
      // Check if this is the user's first completed assessment
      const userResults = await storage.getUserAssessmentResults(userId);
      
      // If this is the first assessment and it's completed, update the career readiness score
      if (userResults.length === 1 && result.status === 'completed') {
        const { updateCareerReadinessScore } = await import("./profileService");
        await updateCareerReadinessScore(userId);
        console.log(`Updated career readiness score for user ${userId} after first assessment`);
      }
      
      res.status(201).json(result);
    } catch (error) {
      console.error("Error creating assessment result:", error);
      res.status(500).json({ message: "Failed to create assessment result" });
    }
  });

  app.put("/api/assessment-results/:id", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const resultId = parseInt(authReq.params.id);
      const result = await storage.getAssessmentResult(resultId);

      if (!result) {
        return res.status(404).json({ message: "Assessment result not found" });
      }

      // Users can only update their own results, admins can update any result
      if (authReq.user?.role === "user" && result.userId !== authReq.user.id) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const updatedResult = await storage.updateAssessmentResult(resultId, authReq.body);
      
      // Check if the assessment is being marked as completed
      if (authReq.body.status === 'completed' && result.status !== 'completed') {
        // Update the career readiness score
        const { updateCareerReadinessScore } = await import("./profileService");
        await updateCareerReadinessScore(result.userId);
        console.log(`Updated career readiness score for user ${result.userId} after assessment completion`);
      }
      
      res.json(updatedResult);
    } catch (error) {
      console.error("Error updating assessment result:", error);
      res.status(500).json({ message: "Failed to update assessment result" });
    }
  });

  // Recommendations routes
  app.get("/api/recommendations", authenticate, async (req, res) => {
    try {
      const recommendations = await storage.getRecommendations();
      res.json(recommendations);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch recommendations" });
    }
  });

  app.post("/api/recommendations", authenticate, authorize(["admin"]), validateRequest(insertRecommendationSchema), async (req, res) => {
    try {
      const recommendation = await storage.createRecommendation(req.body);
      res.status(201).json(recommendation);
    } catch (error) {
      res.status(500).json({ message: "Failed to create recommendation" });
    }
  });

  app.put("/api/recommendations/:id", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      const recommendationId = parseInt(req.params.id);
      const recommendation = await storage.updateRecommendation(recommendationId, req.body);

      if (!recommendation) {
        return res.status(404).json({ message: "Recommendation not found" });
      }

      res.json(recommendation);
    } catch (error) {
      res.status(500).json({ message: "Failed to update recommendation" });
    }
  });

  app.delete("/api/recommendations/:id", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      const recommendationId = parseInt(req.params.id);
      const success = await storage.deleteRecommendation(recommendationId);

      if (!success) {
        return res.status(404).json({ message: "Recommendation not found" });
      }

      res.json({ message: "Recommendation deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete recommendation" });
    }
  });

  // User Recommendations routes
  app.get("/api/users/:userId/recommendations", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const userId = parseInt(authReq.params.userId);
      
      // Users can only access their own recommendations, coaches and admins can access any user's recommendations
      if (authReq.user?.role === "user" && authReq.user.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const userRecommendations = await storage.getUserRecommendations(userId);
      res.json(userRecommendations);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user recommendations" });
    }
  });

  app.post("/api/user-recommendations", authenticate, validateRequest(insertUserRecommendationSchema), async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      // Only admins and coaches can create recommendations for other users
      if (authReq.user?.role === "user" && authReq.body.userId !== authReq.user.id) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const userRecommendation = await storage.createUserRecommendation(authReq.body);
      res.status(201).json(userRecommendation);
    } catch (error) {
      res.status(500).json({ message: "Failed to create user recommendation" });
    }
  });

  app.put("/api/user-recommendations/:id", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const userRecommendationId = parseInt(authReq.params.id);
      
      // Implement permission checks as needed
      const updatedUserRecommendation = await storage.updateUserRecommendation(userRecommendationId, authReq.body);

      if (!updatedUserRecommendation) {
        return res.status(404).json({ message: "User recommendation not found" });
      }

      res.json(updatedUserRecommendation);
    } catch (error) {
      res.status(500).json({ message: "Failed to update user recommendation" });
    }
  });

  // Achievements routes
  app.get("/api/achievements", authenticate, async (req, res) => {
    try {
      const achievements = await storage.getAchievements();
      res.json(achievements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch achievements" });
    }
  });

  app.post("/api/achievements", authenticate, authorize(["admin"]), validateRequest(insertAchievementSchema), async (req, res) => {
    try {
      const achievement = await storage.createAchievement(req.body);
      res.status(201).json(achievement);
    } catch (error) {
      res.status(500).json({ message: "Failed to create achievement" });
    }
  });

  app.put("/api/achievements/:id", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      const achievementId = parseInt(req.params.id);
      const achievement = await storage.updateAchievement(achievementId, req.body);

      if (!achievement) {
        return res.status(404).json({ message: "Achievement not found" });
      }

      res.json(achievement);
    } catch (error) {
      res.status(500).json({ message: "Failed to update achievement" });
    }
  });

  app.delete("/api/achievements/:id", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      const achievementId = parseInt(req.params.id);
      const success = await storage.deleteAchievement(achievementId);

      if (!success) {
        return res.status(404).json({ message: "Achievement not found" });
      }

      res.json({ message: "Achievement deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete achievement" });
    }
  });

  // User Achievements routes
  app.get("/api/users/:userId/achievements", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const userId = parseInt(authReq.params.userId);
      
      // Users can only access their own achievements, coaches and admins can access any user's achievements
      if (authReq.user?.role === "user" && authReq.user.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const userAchievements = await storage.getUserAchievements(userId);
      res.json(userAchievements);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user achievements" });
    }
  });

  app.post("/api/user-achievements", authenticate, authorize(["admin", "coach"]), validateRequest(insertUserAchievementSchema), async (req, res) => {
    try {
      const userAchievement = await storage.createUserAchievement(req.body);
      res.status(201).json(userAchievement);
    } catch (error) {
      res.status(500).json({ message: "Failed to create user achievement" });
    }
  });

  // Coach Profiles routes
  app.get("/api/coach-profiles", authenticate, async (req, res) => {
    try {
      const coachProfiles = await storage.getCoachProfiles();
      res.json(coachProfiles);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch coach profiles" });
    }
  });

  app.get("/api/coach-profiles/:id", authenticate, async (req, res) => {
    try {
      const coachProfileId = parseInt(req.params.id);
      const coachProfile = await storage.getCoachProfile(coachProfileId);

      if (!coachProfile) {
        return res.status(404).json({ message: "Coach profile not found" });
      }

      res.json(coachProfile);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch coach profile" });
    }
  });

  app.post("/api/coach-profiles", authenticate, validateRequest(insertCoachProfileSchema), async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      // Only users with coach role can create a coach profile
      if (authReq.user?.role !== "coach" && authReq.user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const coachProfile = await storage.createCoachProfile(authReq.body);
      res.status(201).json(coachProfile);
    } catch (error) {
      res.status(500).json({ message: "Failed to create coach profile" });
    }
  });

  app.put("/api/coach-profiles/:id", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const coachProfileId = parseInt(authReq.params.id);
      const coachProfile = await storage.getCoachProfile(coachProfileId);

      if (!coachProfile) {
        return res.status(404).json({ message: "Coach profile not found" });
      }

      // Only the coach themselves or an admin can update a coach profile
      if (authReq.user?.role !== "admin") {
        const userCoachProfile = await storage.getCoachProfileByUserId(authReq.user?.id || 0);
        if (!userCoachProfile || userCoachProfile.id !== coachProfileId) {
          return res.status(403).json({ message: "Forbidden" });
        }
      }

      const updatedCoachProfile = await storage.updateCoachProfile(coachProfileId, authReq.body);
      res.json(updatedCoachProfile);
    } catch (error) {
      res.status(500).json({ message: "Failed to update coach profile" });
    }
  });

  // Appointment routes
  app.get("/api/appointments", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      const appointments = await storage.getAppointments();
      res.json(appointments);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch appointments" });
    }
  });

  app.get("/api/users/:userId/appointments", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const userId = parseInt(authReq.params.userId);
      
      // Users can only access their own appointments, coaches and admins can access any user's appointments
      if (authReq.user?.role === "user" && authReq.user.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const appointments = await storage.getUserAppointments(userId);
      res.json(appointments);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user appointments" });
    }
  });

  app.get("/api/coaches/:coachId/appointments", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const coachId = parseInt(authReq.params.coachId);
      
      // Coaches can only access their own appointments, admins can access any coach's appointments
      if (authReq.user?.role === "coach") {
        const userCoachProfile = await storage.getCoachProfileByUserId(authReq.user.id);
        if (!userCoachProfile || userCoachProfile.id !== coachId) {
          return res.status(403).json({ message: "Forbidden" });
        }
      } else if (authReq.user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const appointments = await storage.getCoachAppointments(coachId);
      res.json(appointments);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch coach appointments" });
    }
  });

  app.post("/api/appointments", authenticate, validateRequest(insertAppointmentSchema), async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      // Generate a Jitsi meeting link for this appointment
      const meetingType = authReq.body.meetingType || 'career_consultation';
      
      // First create the appointment to get the ID
      const appointment = await storage.createAppointment({
        ...authReq.body,
        // Include an empty meeting link initially
        meetingLink: ''
      });
      
      // Generate the meeting link using the appointment ID
      const meetingLink = generateMeetingLink(appointment.id, meetingType);
      
      // Update the appointment with the meeting link
      const updatedAppointment = await storage.updateAppointment(appointment.id, {
        meetingLink
      });
      
      res.status(201).json(updatedAppointment);
    } catch (error) {
      console.error('Error creating appointment:', error);
      res.status(500).json({ message: "Failed to create appointment" });
    }
  });

  app.put("/api/appointments/:id", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const appointmentId = parseInt(authReq.params.id);
      const appointment = await storage.getAppointment(appointmentId);

      if (!appointment) {
        return res.status(404).json({ message: "Appointment not found" });
      }

      console.log("Updating appointment:", appointmentId);
      console.log("Update data:", authReq.body);
      
      // Ensure only valid fields are passed to the database
      const validFields = [
        'startTime', 'endTime', 'meetingType', 'sessionAgenda', 
        'meetingLink', 'notes', 'status'
      ];
      
      // Simply filter the valid fields without parsing dates here
      // Let the storage layer handle proper date conversion
      const cleanedData = Object.keys(authReq.body)
        .filter(key => validFields.includes(key))
        .reduce<Record<string, any>>((obj, key) => {
          obj[key] = authReq.body[key];
          return obj;
        }, {});
      
      console.log("Cleaned update data:", cleanedData);

      // Implement permission checks as needed
      const updatedAppointment = await storage.updateAppointment(appointmentId, cleanedData);
      
      if (!updatedAppointment) {
        console.error("Update returned no appointment");
        return res.status(500).json({ message: "Failed to update appointment - no result returned" });
      }
      
      console.log("Update successful:", updatedAppointment);
      res.json(updatedAppointment);
    } catch (error) {
      console.error("Error updating appointment:", error);
      res.status(500).json({ message: "Failed to update appointment" });
    }
  });

  app.delete("/api/appointments/:id", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const appointmentId = parseInt(authReq.params.id);
      const appointment = await storage.getAppointment(appointmentId);

      if (!appointment) {
        return res.status(404).json({ message: "Appointment not found" });
      }

      // Implement permission checks as needed
      const success = await storage.deleteAppointment(appointmentId);
      if (success) {
        res.json({ message: "Appointment deleted successfully" });
      } else {
        res.status(500).json({ message: "Failed to delete appointment" });
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to delete appointment" });
    }
  });
  
  // Check if a meeting is currently accessible
  app.get("/api/appointments/:id/meeting-status", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const appointmentId = parseInt(authReq.params.id);
      const appointment = await storage.getAppointment(appointmentId);

      if (!appointment) {
        return res.status(404).json({ message: "Appointment not found" });
      }

      // Check if the user has access to this appointment
      if (authReq.user?.role === "user" && authReq.user.id !== appointment.userId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      
      if (authReq.user?.role === "coach" && authReq.user.id !== appointment.coachId) {
        return res.status(403).json({ message: "Forbidden" });
      }
      
      // Check if meeting is accessible (within time window)
      const isAccessible = isMeetingAccessible(
        new Date(appointment.startTime),
        new Date(appointment.endTime),
        15 // 15 minutes buffer before and after the meeting
      );
      
      res.json({
        isAccessible,
        meetingLink: appointment.meetingLink,
        startTime: appointment.startTime,
        endTime: appointment.endTime
      });
    } catch (error) {
      console.error("Error checking meeting status:", error);
      res.status(500).json({ message: "Failed to check meeting status" });
    }
  });

  // Profile Assessment and Scheduling Routes
  app.get("/api/users/:userId/profile", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const userId = parseInt(authReq.params.userId);
      
      // Users can only access their own profile, coaches and admins can access any user's profile
      if (authReq.user?.role === "user" && authReq.user.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const { profileAssessmentSchema, getUserProfile } = await import("./profileService");
      const profile = await getUserProfile(userId);
      
      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }
      
      res.json(profile);
    } catch (error) {
      console.error("Error fetching user profile:", error);
      res.status(500).json({ message: "Failed to fetch user profile" });
    }
  });

  app.post("/api/users/:userId/profile", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const userId = parseInt(authReq.params.userId);
      
      // Users can only submit their own profile, admins can submit for any user
      if (authReq.user?.role !== "admin" && authReq.user?.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const { profileAssessmentSchema, submitProfileAssessment } = await import("./profileService");
      
      // Validate assessment data
      const validatedData = profileAssessmentSchema.parse({
        ...authReq.body,
        userId: userId
      });
      
      const result = await submitProfileAssessment(validatedData);
      
      // Get the updated user data with the new career readiness score
      const updatedUser = await storage.getUser(userId);
      
      // Include the updated user data in the response
      res.status(201).json({
        ...result,
        updatedUser
      });
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        res.status(400).json({ error: validationError.message });
      } else {
        console.error("Error submitting profile assessment:", error);
        res.status(500).json({ message: "Failed to submit profile assessment" });
      }
    }
  });

  app.get("/api/profile-completion/:userId", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const userId = parseInt(authReq.params.userId);
      
      // Users can only check their own profile completion, coaches and admins can check any user
      if (authReq.user?.role === "user" && authReq.user?.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const { hasCompletedProfileAssessment } = await import("./profileService");
      const isCompleted = await hasCompletedProfileAssessment(userId);
      
      res.json({ completed: isCompleted });
    } catch (error) {
      console.error("Error checking profile completion:", error);
      res.status(500).json({ message: "Failed to check profile completion" });
    }
  });

  // Advanced Scheduling Routes
  app.get("/api/coaches/available-slots", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const date = authReq.query.date as string;
      
      if (!date || !date.match(/^\d{4}-\d{2}-\d{2}$/)) {
        return res.status(400).json({ message: "Invalid date format. Use YYYY-MM-DD" });
      }

      const { getAvailableTimeSlotsForDate } = await import("./schedulerService");
      const availableSlots = await getAvailableTimeSlotsForDate(date);
      
      res.json(availableSlots);
    } catch (error) {
      console.error("Error fetching available slots:", error);
      res.status(500).json({ message: "Failed to fetch available slots" });
    }
  });
  
  // New endpoint for available time slots only (for round-robin scheduling)
  app.get("/api/available-time-slots", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const date = authReq.query.date as string;
      
      if (!date || !date.match(/^\d{4}-\d{2}-\d{2}$/)) {
        return res.status(400).json({ message: "Invalid date format. Use YYYY-MM-DD" });
      }
      
      // Get client timezone information 
      // getTimezoneOffset returns minutes WEST of UTC (opposite of what you might expect)
      // So if client is UTC+8, this will be -480 minutes
      const clientTzOffset = authReq.query.tzOffset ? parseInt(authReq.query.tzOffset as string) : 0;
      const clientHour = authReq.query.clientHour ? parseInt(authReq.query.clientHour as string) : new Date().getHours();
      
      const { getAvailableTimeSlotsForDate } = await import("./schedulerService");
      const availableSlots = await getAvailableTimeSlotsForDate(date);
      
      // Extract all unique time slots across all coaches
      const allTimeSlots = new Set<string>();
      
      // Get current date and time in server timezone
      const serverNow = new Date();
      
      // Create a date object representing client's current time
      // This is tricky because we need to account for day boundaries too
      
      // First, get the raw offset in minutes (negative for minutes west of UTC)
      const serverTzOffsetMinutes = serverNow.getTimezoneOffset();
      
      // Create client date by adding the difference between client and server timezone
      // If server is at UTC+0 (offset=0) and client is at UTC+8 (offset=-480),
      // we need to add +480 to server time
      const clientNow = new Date(serverNow.getTime() - (clientTzOffset * 60 * 1000) - (serverTzOffsetMinutes * 60 * 1000));
      
      // Check if the requested date is today for the client
      const clientTodayStr = clientNow.toISOString().split('T')[0];
      const isClientToday = clientTodayStr === date;
      
      // For debugging - log all timezone information
      console.log(`Request date: ${date}`);
      console.log(`Server time: ${serverNow.toISOString()}, server hour: ${serverNow.getHours()}, server offset: ${serverTzOffsetMinutes}`);
      console.log(`Client timezone offset: ${clientTzOffset} minutes, client hour: ${clientHour}`);
      console.log(`Calculated client time: ${clientNow.toISOString()}, hour: ${clientNow.getHours()}`);
      console.log(`Client today date: ${clientTodayStr}, Is client's today: ${isClientToday}`);
      
      // For each time slot
      availableSlots.availableCoaches.forEach(coach => {
        coach.timeSlots.forEach(slot => {
          // Parse the start time from the slot
          const slotServerTime = new Date(slot.startTime);
          
          // Convert to client's timezone
          const slotClientTime = new Date(slotServerTime.getTime() - (clientTzOffset * 60 * 1000) - (serverTzOffsetMinutes * 60 * 1000));
          
          // For debugging
          console.log(`Time slot: server=${slotServerTime.toISOString()}, client=${slotClientTime.toISOString()}`);
          
          // If the slot is for today, check if it's in the past in client's timezone
          if (isClientToday && slotClientTime <= clientNow) {
            console.log(`SKIPPING past slot: ${slotClientTime.toISOString()} <= ${clientNow.toISOString()}`);
            return; // Skip this time slot
          }
          
          // If we got here, the slot is valid and should be shown to the client
          // We'll still display the server time for consistency with the database
          const timeString = slotServerTime.toISOString().substring(11, 16); // HH:MM format
          allTimeSlots.add(timeString);
        });
      });
      
      // Convert to sorted array
      const timeSlots = Array.from(allTimeSlots).sort();
      
      // For debug purposes, log the current time and available slots
      console.log(`Client time: ${clientNow.toISOString()}, Found ${timeSlots.length} available slots for ${date}`);
      
      res.json({
        date,
        timeSlots,
        clientTime: clientNow.toISOString(), // Return client time for debugging
        serverTime: serverNow.toISOString()  // Return server time for debugging
      });
    } catch (error) {
      console.error("Error fetching available time slots:", error);
      res.status(500).json({ message: "Failed to fetch available time slots" });
    }
  });

  app.post("/api/coaches/:coachId/availability", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      const coachId = parseInt(authReq.params.coachId);
      
      // Only coaches can update their own availability, admins can update any coach
      if (authReq.user?.role === "coach" && authReq.user?.id !== coachId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const { updateCoachAvailabilitySchema } = await import("@shared/schema");
      const { updateCoachAvailability } = await import("./schedulerService");
      
      // Validate availability data
      const validatedData = updateCoachAvailabilitySchema.parse(authReq.body);
      
      const result = await updateCoachAvailability(
        coachId,
        validatedData.availableDays,
        validatedData.availableTimeStart,
        validatedData.availableTimeEnd,
        validatedData.sessionDurationMinutes,
        validatedData.maxDailyBookings
      );
      
      if (!result) {
        return res.status(404).json({ message: "Coach profile not found" });
      }
      
      res.json(result);
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        res.status(400).json({ error: validationError.message });
      } else {
        console.error("Error updating coach availability:", error);
        res.status(500).json({ message: "Failed to update coach availability" });
      }
    }
  });

  app.post("/api/schedule/appointment", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      // Validate scheduling data
      const { scheduleAppointmentSchema, scheduleAppointment } = await import("./schedulerService");
      
      const validatedData = scheduleAppointmentSchema.parse({
        ...authReq.body,
        userId: authReq.user?.id || authReq.body.userId
      });
      
      // Only admins and coaches can schedule for other users
      if (authReq.user?.role === "user" && validatedData.userId !== authReq.user.id) {
        return res.status(403).json({ message: "Forbidden" });
      }
      
      const appointment = await scheduleAppointment(validatedData);
      
      if (!appointment) {
        return res.status(400).json({ message: "No available coaches for the selected date" });
      }
      
      res.status(201).json(appointment);
    } catch (error) {
      if (error instanceof ZodError) {
        const validationError = fromZodError(error);
        res.status(400).json({ error: validationError.message });
      } else {
        console.error("Error scheduling appointment:", error);
        res.status(500).json({ message: "Failed to schedule appointment" });
      }
    }
  });

  // AI Mock Tools (simplified implementations)
  app.post("/api/tools/mock-interview", authenticate, async (req, res) => {
    try {
      // This would normally integrate with an AI service
      res.json({
        id: Date.now(),
        questions: [
          "Tell me about yourself and your background.",
          "What are your greatest strengths and weaknesses?",
          "Why are you interested in this position?",
          "Give an example of a challenge you faced and how you overcame it."
        ],
        feedback: "Your interview responses show confidence. Work on providing more specific examples of your achievements."
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate mock interview" });
    }
  });
  
  // Analyze mock interview with AI
  app.post("/api/tools/analyze-interview", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      if (!authReq.user) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const { jobTitle, industry, interviewType, questions, responses, responseCount, experience } = authReq.body;
      
      // Use OpenAI to generate feedback
      const { generateInterviewFeedback } = await import("./openai");
      const feedback = await generateInterviewFeedback({
        jobTitle,
        industry,
        interviewType,
        questions,
        responses,
        responseCount: responseCount || (responses ? Object.keys(responses).length : 0),
        context: {
          experience,
          country: "Singapore"
        }
      });
      
      res.json(feedback);
    } catch (error) {
      console.error("Error analyzing interview:", error);
      res.status(500).json({ 
        error: "Failed to analyze interview",
        // Provide fallback feedback
        fallback: {
          summary: "Based on your interview responses, you demonstrated confidence and clarity. To improve, consider providing more specific examples relevant to Singapore's business context.",
          score: 70,
          strengths: [
            "Clear communication style appropriate for Singapore's business environment",
            "Professional demeanor valued in Singapore",
            "Good understanding of role requirements"
          ],
          areasForImprovement: [
            "Include more quantifiable results in S$ or local metrics",
            "Demonstrate more familiarity with Singapore's regulatory framework",
            "Prepare examples more relevant to Singapore's multicultural workplace"
          ],
          tips: [
            "Research industry-specific regulations in Singapore before your interview",
            "Prepare examples that highlight cross-cultural collaboration experience"
          ]
        }
      });
    }
  });
  
  // Analyze a single interview response
  app.post("/api/tools/analyze-response", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      if (!authReq.user) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      // Check if we have the OpenAI API key
      if (!process.env.OPENAI_API_KEY) {
        return res.status(500).json({ 
          error: "OpenAI API key not configured",
          message: "API key is required to analyze interview responses"
        });
      }
      
      const { transcript, question, jobRole, industry, experience } = authReq.body;
      
      if (!transcript || !question || !jobRole) {
        return res.status(400).json({ 
          error: "Missing required fields",
          message: "Transcript, question, and job role are required"
        });
      }
      
      // Use OpenAI to generate feedback for this response
      const { analyzeSingleResponse, singleResponseFeedbackSchema } = await import("./openai");
      
      // Validate request data
      const validationResult = singleResponseFeedbackSchema.safeParse({
        transcript,
        question,
        jobRole,
        industry,
        experience
      });
      
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Invalid request data",
          details: validationResult.error.format()
        });
      }
      
      const feedback = await analyzeSingleResponse(validationResult.data);
      
      res.json(feedback);
    } catch (error) {
      console.error("Error analyzing interview response:", error);
      res.status(500).json({ 
        error: "Failed to analyze response",
        message: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });
  
  // Save mock interview results
  app.post("/api/tools/save-interview", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      if (!authReq.user) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const { 
        jobTitle, 
        industry, 
        interviewType, 
        questions, 
        responses, 
        videoResponseUrls, 
        feedback, 
        score,
        strengths,
        areasForImprovement,
        tips
      } = authReq.body;
      
      const interviewData = {
        userId: authReq.user.id,
        jobTitle,
        industry: industry || "",
        interviewType,
        questions,
        responses,
        videoResponseUrls: videoResponseUrls || undefined,
        feedback: feedback || "",
        score: score || 0,
        strengths: strengths || undefined,
        areasForImprovement: areasForImprovement || undefined,
        tips: tips || undefined,
      };
      
      const savedInterview = await storage.createUserInterview(interviewData);
      
      // Import the updateCareerReadinessScore function
      const { updateCareerReadinessScore } = await import("./profileService");
      
      // Update user's career readiness score using our centralized function
      await updateCareerReadinessScore(authReq.user.id);
      
      // Check for "Interview Master" achievement
      const interviewMasterAchievement = await storage.getAchievements()
        .then(achievements => achievements.find(a => a.title === "Interview Master"));
        
      if (interviewMasterAchievement) {
        // Check if user already has this achievement
        const userAchievements = await storage.getUserAchievements(authReq.user.id);
        const hasAchievement = userAchievements.some(ua => ua.achievementId === interviewMasterAchievement.id);
          
        if (!hasAchievement) {
          // User doesn't have the achievement yet, award it
          await storage.createUserAchievement({
            userId: authReq.user.id,
            achievementId: interviewMasterAchievement.id
          });
        }
      }
      
      res.status(201).json(savedInterview);
    } catch (error: any) {
      console.error("Error saving interview results:", error);
      res.status(500).json({ error: "Failed to save interview results." });
    }
  });
  
  // Generate interviewer video using OpenAI's Sora
  app.post("/api/tools/generate-interviewer-video", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      if (!authReq.user) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      // Check if we have the OpenAI API key for text-to-speech
      if (!process.env.OPENAI_API_KEY) {
        return res.status(500).json({ 
          error: "OpenAI API key not configured",
          message: "API key is required for speech generation"
        });
      }
      
      const { prompt, question } = authReq.body;
      
      if (!question) {
        return res.status(400).json({ error: "Question text is required" });
      }
      
      // Step 1: Generate text-to-speech audio for the question
      const { generateSpeech } = await import("./openai");
      const speechResult = await generateSpeech(question, 'nova'); // Using female voice
      
      // Step 2: Generate lip-synced video with Wav2Lip
      const { generateLipSyncVideo } = await import("./wav2lipService");
      const faceImage = "/images/professional-interviewer.jpg"; // Real human interviewer image
      
      const videoResult = await generateLipSyncVideo({
        audioPath: speechResult.audioPath,
        faceImage: faceImage,
        outputFormat: 'mp4'
      });
      
      // Return the generated video URL, audio URL, and metadata
      res.json({
        url: videoResult.videoUrl,
        audioUrl: speechResult.audioPath, // Include the audio path from TTS
        duration: speechResult.audioDuration,
        prompt: prompt || "Professional interviewer speaking naturally",
        metadata: {
          resolution: "720p",
          format: "mp4",
          fileSize: 1500000 // Approximate file size in bytes
        }
      });
    } catch (error) {
      console.error("Error generating interviewer video:", error);
      res.status(500).json({ error: "Failed to generate interviewer video" });
    }
  });
  
  // Get user's interview history
  app.get("/api/users/:userId/interviews", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      if (!authReq.user) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const userId = parseInt(authReq.params.userId);
      
      // Only allow users to see their own interviews, or admins to see any interviews
      if (authReq.user.id !== userId && authReq.user.role !== "admin") {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      const interviews = await storage.getUserInterviews(userId);
      res.json(interviews);
    } catch (error: any) {
      console.error("Error fetching user interviews:", error);
      res.status(500).json({ error: "Failed to fetch interviews." });
    }
  });
  
  // Get specific interview by ID
  app.get("/api/interviews/:id", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      if (!authReq.user) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const interviewId = parseInt(authReq.params.id);
      const interview = await storage.getUserInterview(interviewId);
      
      if (!interview) {
        return res.status(404).json({ error: "Interview not found" });
      }
      
      // Only allow users to see their own interviews, or admins/coaches to see any interviews
      if (authReq.user.id !== interview.userId && authReq.user.role !== "admin" && authReq.user.role !== "coach") {
        return res.status(403).json({ error: "Forbidden" });
      }
      
      res.json(interview);
    } catch (error: any) {
      console.error("Error fetching interview:", error);
      res.status(500).json({ error: "Failed to fetch interview." });
    }
  });

  // Job recommendations endpoint
  app.post("/api/tools/job-recommendations", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const { 
        skills, 
        jobTitle, 
        experience, 
        industry, 
        location, 
        remote, 
        salary, 
        workStyle, 
        jobSize 
      } = authReq.body;
      
      // Use real job scraping service instead of AI-generated jobs
      const { scrapeJobListings } = await import('./jobScraperService.js');
      
      try {
        // Try to get real job listings first
        const jobs = await scrapeJobListings({
          skills, 
          jobTitle, 
          experience, 
          industry, 
          location: location || 'Singapore', 
          remote, 
          salary, 
          workStyle, 
          jobSize
        });
        
        // Check if all jobs have AI-Generated in their source
        const allAiGenerated = jobs.length > 0 && jobs.every(job => job.source && job.source.includes('AI-Generated'));
        const someAiGenerated = jobs.some(job => job.source && job.source.includes('AI-Generated'));
        
        // Create a job search record in recommendations if authenticated
        if (authReq.user && authReq.user.id) {
          try {
            // Create a job search recommendation if we don't already have one
            const existingRecommendation = await storage.getRecommendationByTitle("Job Search");
            let recommendationId;
            
            if (!existingRecommendation) {
              // Create the job search recommendation
              const newRecommendation = await storage.createRecommendation({
                title: "Job Search",
                description: "Completed a job search to find matching positions",
                category: "skills",
                priority: "high"
              });
              recommendationId = newRecommendation.id;
            } else {
              recommendationId = existingRecommendation.id;
            }
            
            // Check if the user already has this recommendation
            const userRecs = await storage.getUserRecommendationsByUserId(authReq.user.id);
            const hasJobSearchRec = userRecs.some(rec => rec.recommendationId === recommendationId);
            
            if (!hasJobSearchRec) {
              // Create a new user recommendation entry
              await storage.createUserRecommendation({
                userId: authReq.user.id,
                recommendationId: recommendationId,
                isCompleted: true
              });
              
              // Import and update career readiness score
              const { updateCareerReadinessScore } = await import("./profileService");
              await updateCareerReadinessScore(authReq.user.id);
            }
          } catch (error) {
            console.error("Error saving job search recommendation:", error);
            // Continue execution even if recommendation saving fails
          }
        }
        
        // Return scraped job results with appropriate source flag
        res.json({ 
          jobs,
          source: allAiGenerated ? 'ai-generated' : someAiGenerated ? 'mixed' : 'scraped'
        });
      } catch (scrapeError) {
        console.error("Job scraping error:", scrapeError);
        
        // Fallback to AI-generated jobs if scraping fails
        const { searchJobMatches } = await import('./jobSearchService.js');
        const fallbackJobs = await searchJobMatches({
          skills, 
          jobTitle, 
          experience, 
          industry, 
          location: location || 'Singapore', 
          remote, 
          salary, 
          workStyle, 
          jobSize
        });
        
        // Create a job search record in recommendations if authenticated
        if (authReq.user && authReq.user.id) {
          try {
            // Create a job search recommendation if we don't already have one
            const existingRecommendation = await storage.getRecommendationByTitle("Job Search");
            let recommendationId;
            
            if (!existingRecommendation) {
              // Create the job search recommendation
              const newRecommendation = await storage.createRecommendation({
                title: "Job Search",
                description: "Completed a job search to find matching positions",
                category: "skills",
                priority: "high"
              });
              recommendationId = newRecommendation.id;
            } else {
              recommendationId = existingRecommendation.id;
            }
            
            // Check if the user already has this recommendation
            const userRecs = await storage.getUserRecommendationsByUserId(authReq.user.id);
            const hasJobSearchRec = userRecs.some(rec => rec.recommendationId === recommendationId);
            
            if (!hasJobSearchRec) {
              // Create a new user recommendation entry
              await storage.createUserRecommendation({
                userId: authReq.user.id,
                recommendationId: recommendationId,
                isCompleted: true
              });
              
              // Import and update career readiness score
              const { updateCareerReadinessScore } = await import("./profileService");
              await updateCareerReadinessScore(authReq.user.id);
            }
          } catch (error) {
            console.error("Error saving job search recommendation:", error);
            // Continue execution even if recommendation saving fails
          }
        }
        
        // Return fallback job results with a flag indicating they're generated
        res.json({ 
          jobs: fallbackJobs,
          source: 'ai-generated',
          message: 'Using AI-generated examples as fallback since job scraping failed'
        });
      }
    } catch (error) {
      console.error("Job recommendation error:", error);
      res.status(500).json({ 
        message: "Failed to generate job recommendations", 
        error: (error as Error).message 
      });
    }
  });

  // Get the latest resume for the current user
  app.get("/api/users/:userId/latest-resume", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const userId = parseInt(authReq.params.userId);
      
      // Check if user is authorized to access this resume
      if (!authReq.user || (authReq.user.id !== userId && authReq.user.role !== 'admin' && authReq.user.role !== 'coach')) {
        return res.status(403).json({ message: "Forbidden" });
      }
      
      const latestResume = await storage.getLatestUserResume(userId);
      
      if (!latestResume) {
        return res.status(404).json({ message: "No resume found" });
      }
      
      res.json(latestResume);
    } catch (error) {
      console.error("Error fetching resume:", error);
      res.status(500).json({ message: "Failed to fetch resume" });
    }
  });

  app.post("/api/tools/resume-builder", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const { personalInfo, summary, skills, workExperience, education, resumeType } = authReq.body;
      
      // Import the OpenAI resume generator
      const { generateResume } = await import("./openai");
      
      // Format the data for the OpenAI resume generator
      const formattedData = {
        personalInfo: {
          name: personalInfo.name,
          email: personalInfo.email,
          phone: personalInfo.phone,
          location: personalInfo.location
        },
        summary: summary || "",
        workExperience: workExperience || [],
        education: education || [],
        skills: skills || [],
        resumeType: resumeType || 'professional'
      };
      
      // Generate the resume using OpenAI
      let sections = await generateResume(formattedData);
      
      // Extract suggestions if they exist
      let suggestions: string[] = [];
      const suggestionSection = sections.find(section => section.type === "suggestions");
      
      if (suggestionSection) {
        // Remove suggestions section from main sections
        sections = sections.filter(section => section.type !== "suggestions");
        
        // Parse suggestions from content
        if (typeof suggestionSection.content === 'string') {
          // Extract numbered items from content
          const suggestionText = suggestionSection.content;
          const suggestionItems = suggestionText.split(/\d+\./).filter(item => item.trim() !== '');
          
          if (suggestionItems.length > 0) {
            suggestions = suggestionItems.map(item => item.trim());
          } else {
            // If no numbered items, try to split by paragraphs
            suggestions = suggestionText.split(/\n+/).filter(item => item.trim() !== '');
          }
        }
      }
      
      // If no suggestions were extracted, provide some defaults
      if (suggestions.length === 0) {
        suggestions = [
          "Quantify your achievements with specific metrics",
          "Use action verbs to start each bullet point",
          "Tailor your resume to each job application",
          "Keep your resume to 1-2 pages",
          "Proofread for grammar and spelling errors"
        ];
      }
      
      const resumeData = {
        sections,
        suggestions
      };
      
      // Save the resume to the database if user is authenticated
      if (authReq.user && authReq.user.id) {
        await storage.createUserResume({
          userId: authReq.user.id,
          content: sections,
          suggestions: suggestions,
          status: "completed"
        });
        
        // Import the updateCareerReadinessScore function
        const { updateCareerReadinessScore } = await import("./profileService");
        
        // Update user's career readiness score using our centralized function
        await updateCareerReadinessScore(authReq.user.id);
        
        try {
          // Check if "Resume Master" achievement exists
          const achievements = await storage.getAchievements();
          const resumeMasterAchievement = achievements.find(a => a.title === "Resume Master");
            
          if (resumeMasterAchievement) {
            // Check if user already has this achievement
            const userAchievements = await storage.getUserAchievements(authReq.user.id);
            const hasAchievement = userAchievements.some(ua => ua.achievementId === resumeMasterAchievement.id);
            
            // Award the achievement if not already earned
            if (!hasAchievement) {
              await storage.createUserAchievement({
                userId: authReq.user.id,
                achievementId: resumeMasterAchievement.id
              });
            }
          }
        } catch (error) {
          console.error("Failed to process achievement:", error);
          // Continue execution even if achievement processing fails
        }
      }
      
      res.json(resumeData);
    } catch (error) {
      console.error("Resume generation error:", error);
      res.status(500).json({ message: "Failed to generate resume" });
    }
  });
  
  // Generate interview questions based on job title, industry, experience, and interview type
  app.post("/api/tools/generate-interview-questions", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const { generateInterviewQuestions, interviewQuestionGenerationSchema } = await import("./interviewUtils");
      
      console.log("Received question generation request:", JSON.stringify(authReq.body));
      
      // Validate the request data
      try {
        interviewQuestionGenerationSchema.parse(authReq.body);
        console.log("Request validation successful");
      } catch (err) {
        console.error("Validation error:", err);
        if (err instanceof ZodError) {
          const validationError = fromZodError(err);
          return res.status(400).json({ error: validationError.message });
        } else {
          return res.status(400).json({ error: "Invalid request data" });
        }
      }
      
      // Generate personalized interview questions
      const questions = await generateInterviewQuestions(authReq.body);
      
      // Return the generated questions
      res.status(200).json({ questions });
    } catch (err) {
      const error = err as Error;
      console.error("Error generating interview questions:", error);
      res.status(500).json({ 
        error: "Failed to generate interview questions. Please try again later.",
        message: error.message || "Unknown error"
      });
    }
  });
  
  // Sample data initialization route (development only)
  app.post("/api/dev/init-sample-data", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      const { addSampleCoaches, addSampleUserProfiles } = await import("./sampleData");
      
      // Add sample coaches
      await addSampleCoaches();
      
      // Add sample user profiles
      await addSampleUserProfiles();
      
      res.json({ message: "Sample data initialized successfully" });
    } catch (error) {
      console.error("Error initializing sample data:", error);
      res.status(500).json({ message: "Failed to initialize sample data" });
    }
  });

  const httpServer = createServer(app);
  // Event routes
  app.get("/api/events", async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const events = await storage.getEvents();
      res.json(events);
    } catch (error) {
      console.error("Error fetching events:", error);
      res.status(500).json({ message: "Failed to fetch events" });
    }
  });

  app.get("/api/events/upcoming", async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const upcomingEvents = await storage.getUpcomingEvents();
      res.json(upcomingEvents);
    } catch (error) {
      console.error("Error fetching upcoming events:", error);
      res.status(500).json({ message: "Failed to fetch upcoming events" });
    }
  });

  app.get("/api/events/:id", async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const eventId = parseInt(authReq.params.id);
      const event = await storage.getEvent(eventId);

      if (!event) {
        return res.status(404).json({ message: "Event not found" });
      }

      res.json(event);
    } catch (error) {
      console.error("Error fetching event:", error);
      res.status(500).json({ message: "Failed to fetch event" });
    }
  });

  app.post("/api/events", authenticate, authorize(["admin"]), validateRequest(insertEventSchema), async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const event = await storage.createEvent(authReq.body);
      res.status(201).json(event);
    } catch (error) {
      console.error("Error creating event:", error);
      res.status(500).json({ message: "Failed to create event" });
    }
  });

  app.put("/api/events/:id", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const eventId = parseInt(authReq.params.id);
      const event = await storage.updateEvent(eventId, authReq.body);

      if (!event) {
        return res.status(404).json({ message: "Event not found" });
      }

      res.json(event);
    } catch (error) {
      console.error("Error updating event:", error);
      res.status(500).json({ message: "Failed to update event" });
    }
  });

  app.delete("/api/events/:id", authenticate, authorize(["admin"]), async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const eventId = parseInt(authReq.params.id);
      const success = await storage.deleteEvent(eventId);

      if (!success) {
        return res.status(404).json({ message: "Event not found" });
      }

      res.json({ message: "Event deleted successfully" });
    } catch (error) {
      console.error("Error deleting event:", error);
      res.status(500).json({ message: "Failed to delete event" });
    }
  });

  // Event Registration routes
  app.get("/api/events/:eventId/registrations", authenticate, authorize(["admin", "coach"]), async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const eventId = parseInt(authReq.params.eventId);
      const registrations = await storage.getEventRegistrations(eventId);
      res.json(registrations);
    } catch (error) {
      console.error("Error fetching event registrations:", error);
      res.status(500).json({ message: "Failed to fetch event registrations" });
    }
  });

  app.get("/api/users/:userId/event-registrations", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const userId = parseInt(authReq.params.userId);
      
      // Users can only access their own registrations, coaches and admins can access any user's registrations
      if (authReq.user?.role === "user" && authReq.user.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const registrations = await storage.getUserEventRegistrations(userId);
      res.json(registrations);
    } catch (error) {
      console.error("Error fetching user event registrations:", error);
      res.status(500).json({ message: "Failed to fetch user event registrations" });
    }
  });

  app.post("/api/event-registrations", authenticate, validateRequest(insertEventRegistrationSchema), async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const { userId, eventId } = authReq.body;
      
      // Users can only register themselves, admins/coaches can register other users
      if (authReq.user?.role === "user" && authReq.user.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      // Check if user is already registered for this event
      const existingRegistration = await storage.getEventRegistration(userId, eventId);
      if (existingRegistration && existingRegistration.status !== 'canceled') {
        return res.status(400).json({ message: "User is already registered for this event" });
      }

      // Check if the event exists and is not full
      const event = await storage.getEvent(eventId);
      if (!event) {
        return res.status(404).json({ message: "Event not found" });
      }

      if (event.maxAttendees) {
        // Get current registrations count for the event
        const eventRegistrations = await storage.getEventRegistrations(eventId);
        const activeRegistrations = eventRegistrations.filter(reg => reg.status !== 'canceled').length;
        
        if (activeRegistrations >= event.maxAttendees) {
          return res.status(400).json({ message: "Event is already at full capacity" });
        }
      }

      // Create registration with default status = 'registered'
      const registration = await storage.createEventRegistration({
        ...authReq.body,
        status: 'registered',
        registeredAt: new Date()
      });
      
      res.status(201).json(registration);
    } catch (error) {
      console.error("Error creating event registration:", error);
      res.status(500).json({ message: "Failed to create event registration" });
    }
  });

  app.delete("/api/event-registrations/:id", authenticate, async (req, res) => {
    try {
      // Use our helper function to convert the request to AuthenticatedRequest
      const authReq = asAuthenticatedRequest(req);
      
      const registrationId = parseInt(authReq.params.id);
      
      // Find the registration first to check permissions
      const registration = await storage.getEventRegistrationById(registrationId);
      
      if (!registration) {
        return res.status(404).json({ message: "Registration not found" });
      }
      
      // Users can only cancel their own registrations, admins can cancel any registration
      if (authReq.user?.role === "user" && registration.userId !== authReq.user.id) {
        return res.status(403).json({ message: "Forbidden" });
      }
      
      const success = await storage.deleteEventRegistration(registrationId);
      
      if (!success) {
        return res.status(404).json({ message: "Registration not found" });
      }
      
      res.json({ message: "Registration canceled successfully" });
    } catch (error) {
      console.error("Error canceling event registration:", error);
      res.status(500).json({ message: "Failed to cancel event registration" });
    }
  });

  return httpServer;
}
