import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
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
  insertAppointmentSchema
} from "@shared/schema";
import { ZodError } from "zod";
import { fromZodError } from "zod-validation-error";

// Types for authenticated requests
interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    role: string;
  };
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

// JWT Authentication middleware
const authenticate = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = await storage.verifyToken(token);
    if (!decoded) {
      return res.status(401).json({ message: "Invalid token" });
    }

    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch (error) {
    return res.status(401).json({ message: "Authentication failed" });
  }
};

// Role-based authorization middleware
const authorize = (roles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    next();
  };
};

export async function registerRoutes(app: Express): Promise<Server> {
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

  app.get("/api/users/:id", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = parseInt(req.params.id);
      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Users can only access their own data, admins can access any user
      if (req.user?.role !== "admin" && req.user?.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      res.json(user);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.put("/api/users/:id", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = parseInt(req.params.id);
      const user = await storage.getUser(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Users can only update their own data, admins can update any user
      if (req.user?.role !== "admin" && req.user?.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const updatedUser = await storage.updateUser(userId, req.body);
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

  app.get("/api/users/:userId/assessment-results", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      // Users can only access their own results, coaches and admins can access any user's results
      if (req.user?.role === "user" && req.user.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const results = await storage.getUserAssessmentResults(userId);
      res.json(results);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user assessment results" });
    }
  });

  app.post("/api/assessment-results", authenticate, validateRequest(insertAssessmentResultSchema), async (req: AuthenticatedRequest, res) => {
    try {
      const result = await storage.createAssessmentResult({
        ...req.body,
        userId: req.user?.id || req.body.userId
      });
      res.status(201).json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to create assessment result" });
    }
  });

  app.put("/api/assessment-results/:id", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const resultId = parseInt(req.params.id);
      const result = await storage.getAssessmentResult(resultId);

      if (!result) {
        return res.status(404).json({ message: "Assessment result not found" });
      }

      // Users can only update their own results, admins can update any result
      if (req.user?.role === "user" && result.userId !== req.user.id) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const updatedResult = await storage.updateAssessmentResult(resultId, req.body);
      res.json(updatedResult);
    } catch (error) {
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
  app.get("/api/users/:userId/recommendations", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      // Users can only access their own recommendations, coaches and admins can access any user's recommendations
      if (req.user?.role === "user" && req.user.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const userRecommendations = await storage.getUserRecommendations(userId);
      res.json(userRecommendations);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user recommendations" });
    }
  });

  app.post("/api/user-recommendations", authenticate, validateRequest(insertUserRecommendationSchema), async (req: AuthenticatedRequest, res) => {
    try {
      // Only admins and coaches can create recommendations for other users
      if (req.user?.role === "user" && req.body.userId !== req.user.id) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const userRecommendation = await storage.createUserRecommendation(req.body);
      res.status(201).json(userRecommendation);
    } catch (error) {
      res.status(500).json({ message: "Failed to create user recommendation" });
    }
  });

  app.put("/api/user-recommendations/:id", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const userRecommendationId = parseInt(req.params.id);
      // Implement permission checks as needed
      const updatedUserRecommendation = await storage.updateUserRecommendation(userRecommendationId, req.body);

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
  app.get("/api/users/:userId/achievements", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      // Users can only access their own achievements, coaches and admins can access any user's achievements
      if (req.user?.role === "user" && req.user.id !== userId) {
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

  app.post("/api/coach-profiles", authenticate, validateRequest(insertCoachProfileSchema), async (req: AuthenticatedRequest, res) => {
    try {
      // Only users with coach role can create a coach profile
      if (req.user?.role !== "coach" && req.user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const coachProfile = await storage.createCoachProfile(req.body);
      res.status(201).json(coachProfile);
    } catch (error) {
      res.status(500).json({ message: "Failed to create coach profile" });
    }
  });

  app.put("/api/coach-profiles/:id", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const coachProfileId = parseInt(req.params.id);
      const coachProfile = await storage.getCoachProfile(coachProfileId);

      if (!coachProfile) {
        return res.status(404).json({ message: "Coach profile not found" });
      }

      // Only the coach themselves or an admin can update a coach profile
      if (req.user?.role !== "admin") {
        const userCoachProfile = await storage.getCoachProfileByUserId(req.user?.id || 0);
        if (!userCoachProfile || userCoachProfile.id !== coachProfileId) {
          return res.status(403).json({ message: "Forbidden" });
        }
      }

      const updatedCoachProfile = await storage.updateCoachProfile(coachProfileId, req.body);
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

  app.get("/api/users/:userId/appointments", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      // Users can only access their own appointments, coaches and admins can access any user's appointments
      if (req.user?.role === "user" && req.user.id !== userId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const appointments = await storage.getUserAppointments(userId);
      res.json(appointments);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user appointments" });
    }
  });

  app.get("/api/coaches/:coachId/appointments", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const coachId = parseInt(req.params.coachId);
      
      // Coaches can only access their own appointments, admins can access any coach's appointments
      if (req.user?.role === "coach") {
        const userCoachProfile = await storage.getCoachProfileByUserId(req.user.id);
        if (!userCoachProfile || userCoachProfile.id !== coachId) {
          return res.status(403).json({ message: "Forbidden" });
        }
      } else if (req.user?.role !== "admin") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const appointments = await storage.getCoachAppointments(coachId);
      res.json(appointments);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch coach appointments" });
    }
  });

  app.post("/api/appointments", authenticate, validateRequest(insertAppointmentSchema), async (req: AuthenticatedRequest, res) => {
    try {
      const appointment = await storage.createAppointment(req.body);
      res.status(201).json(appointment);
    } catch (error) {
      res.status(500).json({ message: "Failed to create appointment" });
    }
  });

  app.put("/api/appointments/:id", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const appointmentId = parseInt(req.params.id);
      const appointment = await storage.getAppointment(appointmentId);

      if (!appointment) {
        return res.status(404).json({ message: "Appointment not found" });
      }

      // Implement permission checks as needed
      const updatedAppointment = await storage.updateAppointment(appointmentId, req.body);
      res.json(updatedAppointment);
    } catch (error) {
      res.status(500).json({ message: "Failed to update appointment" });
    }
  });

  app.delete("/api/appointments/:id", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const appointmentId = parseInt(req.params.id);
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

  app.post("/api/tools/job-recommendations", authenticate, async (req, res) => {
    try {
      // This would normally integrate with an AI service
      res.json({
        jobs: [
          {
            title: "Software Engineer",
            company: "Tech Innovations Inc.",
            location: "Remote",
            description: "Developing web applications using modern frameworks",
            matchScore: 92
          },
          {
            title: "Frontend Developer",
            company: "Digital Solutions",
            location: "San Francisco, CA",
            description: "Creating responsive user interfaces",
            matchScore: 87
          },
          {
            title: "Full Stack Developer",
            company: "Growth Startup",
            location: "Austin, TX",
            description: "Building features across the entire stack",
            matchScore: 81
          }
        ]
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate job recommendations" });
    }
  });

  // Get the latest resume for the current user
  app.get("/api/users/:userId/latest-resume", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      // Check if user is authorized to access this resume
      if (!req.user || (req.user.id !== userId && req.user.role !== 'admin' && req.user.role !== 'coach')) {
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

  app.post("/api/tools/resume-builder", authenticate, async (req: AuthenticatedRequest, res) => {
    try {
      // Generate resume content (this would normally integrate with an AI service)
      const resumeData = {
        sections: [
          {
            type: "summary",
            content: "Experienced software developer with a focus on creating user-friendly applications."
          },
          {
            type: "skills",
            content: ["JavaScript", "React", "Node.js", "TypeScript"]
          },
          {
            type: "experience",
            items: [
              {
                title: "Senior Developer",
                company: "Tech Company",
                dates: "2020-Present",
                description: "Led development team in creating innovative web applications."
              },
              {
                title: "Developer",
                company: "Digital Agency",
                dates: "2018-2020",
                description: "Built responsive web applications for various clients."
              }
            ]
          }
        ],
        suggestions: [
          "Add more specific achievements with metrics",
          "Include relevant certifications",
          "Tailor skills section to match job descriptions"
        ]
      };
      
      // Save the resume to the database if user is authenticated
      if (req.user && req.user.id) {
        await storage.createUserResume({
          userId: req.user.id,
          content: resumeData.sections,
          suggestions: resumeData.suggestions,
          status: "completed"
        });
        
        // Update the user's career readiness score
        const user = await storage.getUser(req.user.id);
        if (user) {
          await storage.updateUser(req.user.id, {
            careerReadinessScore: (user.careerReadinessScore || 0) + 25
          });
        }
      }
      
      res.json(resumeData);
    } catch (error) {
      console.error("Resume generation error:", error);
      res.status(500).json({ message: "Failed to generate resume" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
