import {
  User,
  InsertUser,
  Assessment,
  InsertAssessment,
  AssessmentResult,
  InsertAssessmentResult,
  Recommendation,
  InsertRecommendation,
  UserRecommendation,
  InsertUserRecommendation,
  Achievement,
  InsertAchievement,
  UserAchievement,
  InsertUserAchievement,
  CoachProfile,
  InsertCoachProfile,
  Appointment,
  InsertAppointment,
  LoginCredentials
} from "@shared/schema";

export interface IStorage {
  // User Management
  getUsers(): Promise<User[]>;
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, userData: Partial<User>): Promise<User | undefined>;
  deleteUser(id: number): Promise<boolean>;
  authenticateUser(credentials: LoginCredentials): Promise<User | undefined>;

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
  createRecommendation(recommendation: InsertRecommendation): Promise<Recommendation>;
  updateRecommendation(id: number, recommendationData: Partial<Recommendation>): Promise<Recommendation | undefined>;
  deleteRecommendation(id: number): Promise<boolean>;
  
  // User Recommendations
  getUserRecommendations(userId: number): Promise<UserRecommendation[]>;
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
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private assessments: Map<number, Assessment>;
  private assessmentResults: Map<number, AssessmentResult>;
  private recommendations: Map<number, Recommendation>;
  private userRecommendations: Map<number, UserRecommendation>;
  private achievements: Map<number, Achievement>;
  private userAchievements: Map<number, UserAchievement>;
  private coachProfiles: Map<number, CoachProfile>;
  private appointments: Map<number, Appointment>;
  
  private currentIds: {
    users: number;
    assessments: number;
    assessmentResults: number;
    recommendations: number;
    userRecommendations: number;
    achievements: number;
    userAchievements: number;
    coachProfiles: number;
    appointments: number;
  };

  constructor() {
    this.users = new Map();
    this.assessments = new Map();
    this.assessmentResults = new Map();
    this.recommendations = new Map();
    this.userRecommendations = new Map();
    this.achievements = new Map();
    this.userAchievements = new Map();
    this.coachProfiles = new Map();
    this.appointments = new Map();
    
    this.currentIds = {
      users: 1,
      assessments: 1,
      assessmentResults: 1,
      recommendations: 1,
      userRecommendations: 1,
      achievements: 1,
      userAchievements: 1,
      coachProfiles: 1,
      appointments: 1
    };
    
    // Initialize with seed data
    this.initializeSeedData();
  }
  
  private initializeSeedData() {
    // Create admin user
    this.createUser({
      email: "admin@careergrit.com",
      password: "admin123",
      firstName: "Admin",
      lastName: "User",
      role: "admin"
    });
    
    // Create coach user
    const coach = this.createUser({
      email: "coach@careergrit.com",
      password: "coach123",
      firstName: "Career",
      lastName: "Coach",
      role: "coach"
    });
    
    // Create coach profile
    this.createCoachProfile({
      userId: coach.id,
      bio: "Experienced career coach with 10+ years in the industry",
      specialties: ["Resume Review", "Interview Preparation", "Career Transitions"],
      availability: {
        monday: ["9:00", "10:00", "11:00", "13:00", "14:00", "15:00"],
        tuesday: ["9:00", "10:00", "11:00", "13:00", "14:00", "15:00"],
        wednesday: ["9:00", "10:00", "11:00", "13:00", "14:00", "15:00"],
        thursday: ["9:00", "10:00", "11:00", "13:00", "14:00", "15:00"],
        friday: ["9:00", "10:00", "11:00", "13:00", "14:00"]
      }
    });
    
    // Create regular user
    this.createUser({
      email: "user@example.com",
      password: "user123",
      firstName: "John",
      lastName: "Smith",
      role: "user"
    });
    
    // Create assessments
    this.createAssessment({
      title: "Career Readiness Assessment",
      description: "Evaluate your career readiness across multiple dimensions",
      questions: [
        {
          id: 1,
          text: "How comfortable are you with public speaking?",
          type: "radio",
          options: [
            { id: 1, text: "Very comfortable - I enjoy it", value: 5 },
            { id: 2, text: "Somewhat comfortable", value: 4 },
            { id: 3, text: "Neutral", value: 3 },
            { id: 4, text: "Somewhat uncomfortable", value: 2 },
            { id: 5, text: "Very uncomfortable - I avoid it", value: 1 }
          ]
        },
        {
          id: 2,
          text: "Rate your ability to analyze complex data:",
          type: "radio",
          options: [
            { id: 1, text: "Highly proficient", value: 5 },
            { id: 2, text: "Above average", value: 4 },
            { id: 3, text: "Average", value: 3 },
            { id: 4, text: "Below average", value: 2 },
            { id: 5, text: "Not proficient", value: 1 }
          ]
        },
        {
          id: 3,
          text: "Which skills would you like to develop further?",
          type: "checkbox",
          options: [
            { id: 1, text: "Leadership", value: "leadership" },
            { id: 2, text: "Technical skills", value: "technical" },
            { id: 3, text: "Communication", value: "communication" },
            { id: 4, text: "Project management", value: "project_management" },
            { id: 5, text: "Creativity/innovation", value: "creativity" },
            { id: 6, text: "Problem-solving", value: "problem_solving" }
          ]
        }
      ],
      enabled: true
    });
    
    // Create recommendations
    this.createRecommendation({
      title: "Complete Resume Review",
      description: "Get personalized feedback on your resume from AI and career experts.",
      category: "skills",
      priority: "high",
      estimatedTimeMinutes: 20,
      enabled: true
    });
    
    this.createRecommendation({
      title: "Practice Interview Skills",
      description: "Schedule a mock interview session to prepare for your upcoming interviews.",
      category: "skills",
      priority: "critical",
      estimatedTimeMinutes: 45,
      enabled: true
    });
    
    this.createRecommendation({
      title: "Update LinkedIn Profile",
      description: "Follow our guide to optimize your LinkedIn profile for better visibility.",
      category: "networking",
      priority: "high",
      estimatedTimeMinutes: 30,
      enabled: true
    });
    
    // Create achievements
    this.createAchievement({
      title: "Assessment Completer",
      description: "Completed your career assessment",
      icon: "star",
      criteria: { type: "assessment_completed", count: 1 }
    });
    
    this.createAchievement({
      title: "First Coaching Session",
      description: "Completed your first coaching session",
      icon: "calendar-check",
      criteria: { type: "coaching_session_completed", count: 1 }
    });
    
    this.createAchievement({
      title: "Resume Master",
      description: "Complete resume optimization",
      icon: "file-alt",
      criteria: { type: "resume_optimized", count: 1 }
    });
  }

  // User Management
  async getUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email.toLowerCase() === email.toLowerCase()
    );
  }

  async createUser(user: InsertUser): Promise<User> {
    const id = this.currentIds.users++;
    const timestamp = new Date();
    const newUser: User = {
      ...user,
      id,
      careerReadinessScore: 0,
      createdAt: timestamp
    };
    this.users.set(id, newUser);
    return newUser;
  }

  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updatedUser = { ...user, ...userData };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async deleteUser(id: number): Promise<boolean> {
    return this.users.delete(id);
  }

  async authenticateUser(credentials: LoginCredentials): Promise<User | undefined> {
    const user = await this.getUserByEmail(credentials.email);
    if (user && user.password === credentials.password) {
      return user;
    }
    return undefined;
  }

  // Assessment Management
  async getAssessments(): Promise<Assessment[]> {
    return Array.from(this.assessments.values());
  }

  async getAssessment(id: number): Promise<Assessment | undefined> {
    return this.assessments.get(id);
  }

  async createAssessment(assessment: InsertAssessment): Promise<Assessment> {
    const id = this.currentIds.assessments++;
    const newAssessment: Assessment = { ...assessment, id };
    this.assessments.set(id, newAssessment);
    return newAssessment;
  }

  async updateAssessment(id: number, assessmentData: Partial<Assessment>): Promise<Assessment | undefined> {
    const assessment = this.assessments.get(id);
    if (!assessment) return undefined;
    
    const updatedAssessment = { ...assessment, ...assessmentData };
    this.assessments.set(id, updatedAssessment);
    return updatedAssessment;
  }

  async deleteAssessment(id: number): Promise<boolean> {
    return this.assessments.delete(id);
  }

  // Assessment Results
  async getAssessmentResults(): Promise<AssessmentResult[]> {
    return Array.from(this.assessmentResults.values());
  }

  async getUserAssessmentResults(userId: number): Promise<AssessmentResult[]> {
    return Array.from(this.assessmentResults.values()).filter(
      (result) => result.userId === userId
    );
  }

  async getAssessmentResult(id: number): Promise<AssessmentResult | undefined> {
    return this.assessmentResults.get(id);
  }

  async createAssessmentResult(result: InsertAssessmentResult): Promise<AssessmentResult> {
    const id = this.currentIds.assessmentResults++;
    const newResult: AssessmentResult = { ...result, id, completedAt: null };
    this.assessmentResults.set(id, newResult);
    return newResult;
  }

  async updateAssessmentResult(id: number, resultData: Partial<AssessmentResult>): Promise<AssessmentResult | undefined> {
    const result = this.assessmentResults.get(id);
    if (!result) return undefined;
    
    const updatedResult = { ...result, ...resultData };
    this.assessmentResults.set(id, updatedResult);
    return updatedResult;
  }

  // Recommendations Management
  async getRecommendations(): Promise<Recommendation[]> {
    return Array.from(this.recommendations.values());
  }

  async getRecommendation(id: number): Promise<Recommendation | undefined> {
    return this.recommendations.get(id);
  }

  async createRecommendation(recommendation: InsertRecommendation): Promise<Recommendation> {
    const id = this.currentIds.recommendations++;
    const newRecommendation: Recommendation = { ...recommendation, id };
    this.recommendations.set(id, newRecommendation);
    return newRecommendation;
  }

  async updateRecommendation(id: number, recommendationData: Partial<Recommendation>): Promise<Recommendation | undefined> {
    const recommendation = this.recommendations.get(id);
    if (!recommendation) return undefined;
    
    const updatedRecommendation = { ...recommendation, ...recommendationData };
    this.recommendations.set(id, updatedRecommendation);
    return updatedRecommendation;
  }

  async deleteRecommendation(id: number): Promise<boolean> {
    return this.recommendations.delete(id);
  }

  // User Recommendations
  async getUserRecommendations(userId: number): Promise<UserRecommendation[]> {
    return Array.from(this.userRecommendations.values()).filter(
      (userRec) => userRec.userId === userId
    );
  }

  async createUserRecommendation(userRecommendation: InsertUserRecommendation): Promise<UserRecommendation> {
    const id = this.currentIds.userRecommendations++;
    const newUserRecommendation: UserRecommendation = { ...userRecommendation, id, completedAt: null };
    this.userRecommendations.set(id, newUserRecommendation);
    return newUserRecommendation;
  }

  async updateUserRecommendation(id: number, userRecommendationData: Partial<UserRecommendation>): Promise<UserRecommendation | undefined> {
    const userRecommendation = this.userRecommendations.get(id);
    if (!userRecommendation) return undefined;
    
    const updatedUserRecommendation = { ...userRecommendation, ...userRecommendationData };
    this.userRecommendations.set(id, updatedUserRecommendation);
    return updatedUserRecommendation;
  }

  // Achievements
  async getAchievements(): Promise<Achievement[]> {
    return Array.from(this.achievements.values());
  }

  async getAchievement(id: number): Promise<Achievement | undefined> {
    return this.achievements.get(id);
  }

  async createAchievement(achievement: InsertAchievement): Promise<Achievement> {
    const id = this.currentIds.achievements++;
    const newAchievement: Achievement = { ...achievement, id };
    this.achievements.set(id, newAchievement);
    return newAchievement;
  }

  async updateAchievement(id: number, achievementData: Partial<Achievement>): Promise<Achievement | undefined> {
    const achievement = this.achievements.get(id);
    if (!achievement) return undefined;
    
    const updatedAchievement = { ...achievement, ...achievementData };
    this.achievements.set(id, updatedAchievement);
    return updatedAchievement;
  }

  async deleteAchievement(id: number): Promise<boolean> {
    return this.achievements.delete(id);
  }

  // User Achievements
  async getUserAchievements(userId: number): Promise<UserAchievement[]> {
    return Array.from(this.userAchievements.values()).filter(
      (userAchievement) => userAchievement.userId === userId
    );
  }

  async createUserAchievement(userAchievement: InsertUserAchievement): Promise<UserAchievement> {
    const id = this.currentIds.userAchievements++;
    const timestamp = new Date();
    const newUserAchievement: UserAchievement = { 
      ...userAchievement, 
      id, 
      earnedAt: timestamp 
    };
    this.userAchievements.set(id, newUserAchievement);
    return newUserAchievement;
  }

  // Coach Profiles
  async getCoachProfiles(): Promise<CoachProfile[]> {
    return Array.from(this.coachProfiles.values());
  }

  async getCoachProfile(id: number): Promise<CoachProfile | undefined> {
    return this.coachProfiles.get(id);
  }

  async getCoachProfileByUserId(userId: number): Promise<CoachProfile | undefined> {
    return Array.from(this.coachProfiles.values()).find(
      (profile) => profile.userId === userId
    );
  }

  async createCoachProfile(coachProfile: InsertCoachProfile): Promise<CoachProfile> {
    const id = this.currentIds.coachProfiles++;
    const newCoachProfile: CoachProfile = { 
      ...coachProfile, 
      id, 
      rating: 0,
      isApproved: false
    };
    this.coachProfiles.set(id, newCoachProfile);
    return newCoachProfile;
  }

  async updateCoachProfile(id: number, coachProfileData: Partial<CoachProfile>): Promise<CoachProfile | undefined> {
    const coachProfile = this.coachProfiles.get(id);
    if (!coachProfile) return undefined;
    
    const updatedCoachProfile = { ...coachProfile, ...coachProfileData };
    this.coachProfiles.set(id, updatedCoachProfile);
    return updatedCoachProfile;
  }

  // Appointments
  async getAppointments(): Promise<Appointment[]> {
    return Array.from(this.appointments.values());
  }

  async getUserAppointments(userId: number): Promise<Appointment[]> {
    return Array.from(this.appointments.values()).filter(
      (appointment) => appointment.userId === userId
    );
  }

  async getCoachAppointments(coachId: number): Promise<Appointment[]> {
    return Array.from(this.appointments.values()).filter(
      (appointment) => appointment.coachId === coachId
    );
  }

  async getAppointment(id: number): Promise<Appointment | undefined> {
    return this.appointments.get(id);
  }

  async createAppointment(appointment: InsertAppointment): Promise<Appointment> {
    const id = this.currentIds.appointments++;
    const newAppointment: Appointment = { 
      ...appointment, 
      id, 
      notes: "",
      feedback: ""
    };
    this.appointments.set(id, newAppointment);
    return newAppointment;
  }

  async updateAppointment(id: number, appointmentData: Partial<Appointment>): Promise<Appointment | undefined> {
    const appointment = this.appointments.get(id);
    if (!appointment) return undefined;
    
    const updatedAppointment = { ...appointment, ...appointmentData };
    this.appointments.set(id, updatedAppointment);
    return updatedAppointment;
  }

  async deleteAppointment(id: number): Promise<boolean> {
    return this.appointments.delete(id);
  }
}

export const storage = new MemStorage();
