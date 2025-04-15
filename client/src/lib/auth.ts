import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "./queryClient";
import { queryClient } from "./queryClient";
import { LoginCredentials, RegisterData } from "@shared/schema";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";

export interface AuthUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  careerReadinessScore?: number;
}

interface AuthResponse {
  token: string;
  user: AuthUser;
}

// Store auth token in localStorage
const TOKEN_KEY = "career_grit_auth_token";
const USER_KEY = "career_grit_user";

// Auth helper functions
export const getAuthToken = () => localStorage.getItem(TOKEN_KEY);
export const setAuthToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const removeAuthToken = () => localStorage.removeItem(TOKEN_KEY);

export const getStoredUser = (): AuthUser | null => {
  const userJson = localStorage.getItem(USER_KEY);
  return userJson ? JSON.parse(userJson) : null;
};

export const setStoredUser = (user: AuthUser) => {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch (error) {
    console.error("Error updating user data in localStorage:", error);
  }
};

export const removeStoredUser = () => localStorage.removeItem(USER_KEY);

// Function to refresh user data from the server
export const refreshUserData = async (): Promise<AuthUser | null> => {
  try {
    const user = getStoredUser();
    if (!user || !user.id) return null;

    const updatedUser = await apiRequest({
      method: "GET",
      url: `/api/users/${user.id}`
    });
    
    if (updatedUser) {
      setStoredUser(updatedUser);
      queryClient.setQueryData(["/api/user"], updatedUser);
      return updatedUser;
    }
    
    return user;
  } catch (error) {
    console.error("Error refreshing user data:", error);
    return getStoredUser();
  }
};

// Login mutation
export const useLogin = () => {
  const { toast } = useToast();
  
  return useMutation({
    mutationFn: async (credentials: LoginCredentials) => {
      return await apiRequest({
        method: "POST", 
        url: "/api/auth/login", 
        body: credentials
      });
    },
    onSuccess: (data) => {
      setAuthToken(data.token);
      setStoredUser(data.user);
      queryClient.invalidateQueries();
      
      toast({
        title: "Welcome back!",
        description: "You have successfully logged in.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Login failed",
        description: error.message === "Invalid credentials" 
          ? "Email or password is incorrect. Please try again."
          : error.message || "An error occurred during login",
        variant: "destructive",
      });
    }
  });
};

// Register mutation
export const useRegister = () => {
  const { toast } = useToast();
  
  return useMutation({
    mutationFn: async (formData: RegisterData) => {
      return await apiRequest({
        method: "POST", 
        url: "/api/auth/register", 
        body: formData
      });
    },
    onSuccess: (data) => {
      setAuthToken(data.token);
      setStoredUser(data.user);
      queryClient.invalidateQueries();
      
      toast({
        title: "Account created",
        description: "Welcome to Career Grit! Your account has been successfully created.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message === "Email already in use" 
          ? "This email is already registered. Please use a different email or try to log in."
          : error.message || "An error occurred during registration",
        variant: "destructive",
      });
    }
  });
};

// Logout function
export const useLogout = () => {
  const { toast } = useToast();
  
  return () => {
    removeAuthToken();
    removeStoredUser();
    queryClient.clear();
    
    toast({
      title: "Logged out",
      description: "You have been successfully logged out.",
    });
    
    // Use a slight delay to allow the toast to be seen before redirecting
    setTimeout(() => {
      window.location.href = "/login";
    }, 500);
  };
};

// Auth state hook
export const useAuth = () => {
  const [user, setUser] = useState<AuthUser | null>(getStoredUser());
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = getAuthToken();
      const storedUser = getStoredUser();
      
      if (token && storedUser) {
        setUser(storedUser);
      }
      
      setIsLoading(false);
    };

    checkAuth();
  }, []);

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    isAdmin: user?.role === "admin",
    isCoach: user?.role === "coach",
    isUser: user?.role === "user",
  };
};
