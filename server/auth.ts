import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express, Request, Response, NextFunction } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User } from "@shared/schema";
import connectPg from "connect-pg-simple";
import { pgPool } from "./db";
import bcrypt from "bcrypt";

// Declare the user object for express session
import { User as SchemaUser } from "@shared/schema";

// Define the Express namespace without circular reference
declare global {
  namespace Express {
    // Define a new interface for User in Express context
    interface User {
      id: number;
      role: string;
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      careerReadinessScore: number | null;
      createdAt: Date | null;
      [key: string]: any; // Allow for additional properties
    }
  }
}

const scryptAsync = promisify(scrypt);

// Function to hash passwords - using bcrypt for compatibility with existing passwords
async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

// Function to compare a supplied password with a stored hashed password
async function comparePasswords(supplied: string, stored: string): Promise<boolean> {
  try {
    // Check if the stored password is in bcrypt format (starts with $2b$)
    if (stored.startsWith('$2')) {
      // This is a bcrypt hash
      return bcrypt.compare(supplied, stored);
    } 
    
    // This is our scrypt format (for compatibility with any older scrypt passwords)
    const [hashed, salt] = stored.split(".");
    if (!salt) {
      console.error("Invalid password format - not bcrypt and no salt found");
      return false;
    }
    const hashedBuf = Buffer.from(hashed, "hex");
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    return timingSafeEqual(hashedBuf, suppliedBuf);
  } catch (error) {
    console.error("Password comparison error:", error);
    return false;
  }
}

// Setup authentication middleware
export function setupAuth(app: Express) {
  // Configure session store
  const pgSession = connectPg(session);
  const sessionStore = new pgSession({
    pool: pgPool,
    tableName: "sessions",
    createTableIfMissing: true,
  });

  // Configure session settings
  const sessionSettings: session.SessionOptions = {
    secret: process.env.JWT_SECRET!, // Reuse the JWT secret for session
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
      httpOnly: true,
      secure: false, // Set to true in production with HTTPS
      maxAge: 7 * 24 * 60 * 60 * 1000, // 1 week
    },
  };

  // Set up session and Passport
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  // Configure Passport local strategy
  passport.use(
    new LocalStrategy(
      { usernameField: "email" },
      async (email, password, done) => {
        try {
          const user = await storage.getUserByEmail(email);
          if (!user) {
            return done(null, false, { message: "Invalid email or password" });
          }

          const isValidPassword = await comparePasswords(password, user.password);
          if (!isValidPassword) {
            return done(null, false, { message: "Invalid email or password" });
          }

          return done(null, user);
        } catch (error) {
          return done(error);
        }
      }
    )
  );

  // Serialize user to session
  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  // Deserialize user from session
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error);
    }
  });

  // Define authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, password, firstName, lastName, role = "user" } = req.body;

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ message: "User with this email already exists" });
      }

      // Create new user with hashed password
      const hashedPassword = await hashPassword(password);
      const user = await storage.createUser({
        email,
        password: hashedPassword,
        firstName,
        lastName,
        role,
      });

      // Log in the new user
      req.login(user, (err) => {
        if (err) {
          return res.status(500).json({ message: "Error during login after registration" });
        }
        return res.status(201).json({ user });
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Registration failed" });
    }
  });

  app.post("/api/auth/login", (req, res, next) => {
    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) {
        return next(err);
      }
      if (!user) {
        return res.status(401).json({ message: info.message || "Authentication failed" });
      }
      req.login(user, (err: any) => {
        if (err) {
          return next(err);
        }
        return res.status(200).json({ user });
      });
    })(req, res, next);
  });

  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      res.status(200).json({ message: "Logged out successfully" });
    });
  });

  app.get("/api/auth/user", (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    // Return the user object without sensitive information
    const { password, ...userWithoutPassword } = req.user as User;
    res.status(200).json(userWithoutPassword);
  });
}

// Middleware to check if user is authenticated
export function isAuthenticated(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated()) {
    const user = req.user as User;
    
    // Ensure the req.user property has the id and role properties
    // This helps with TypeScript compatibility in routes
    (req as any).user = {
      ...user,
      id: user.id,
      role: user.role || 'user'
    };
    
    return next();
  }
  res.status(401).json({ message: "Unauthorized" });
}

// Middleware to check if user has specific role
export function authorize(roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = req.user as User;
    
    // Ensure the user object has the expected format, similar to isAuthenticated
    (req as any).user = {
      ...user,
      id: user.id,
      role: user.role || 'user'
    };
    
    if (roles.includes(user.role)) {
      return next();
    }

    res.status(403).json({ message: "Forbidden" });
  };
}