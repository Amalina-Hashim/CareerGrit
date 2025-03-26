import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "./queryClient";
import { queryClient } from "./queryClient";
import { LoginCredentials, RegisterData } from "@shared/schema";
import { useState, useEffect } from "react";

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

export const setStoredUser = (user: AuthUser) => 
  localStorage.setItem(USER_KEY, JSON.stringify(user));

export const removeStoredUser = () => localStorage.removeItem(USER_KEY);

// Login mutation
export const useLogin = () => {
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
    }
  });
};

// Register mutation
export const useRegister = () => {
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
    }
  });
};

// Logout function
export const useLogout = () => {
  return () => {
    removeAuthToken();
    removeStoredUser();
    queryClient.clear();
    window.location.href = "/login";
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
