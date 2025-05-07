// Re-export from the new location 
import { useAuth, AuthProvider } from "@/hooks/use-auth";
import type { AuthUser } from "@/hooks/use-auth";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoginCredentials, RegisterData } from "@shared/schema";

export { useAuth, AuthProvider };
export type { AuthUser };

// Create hook for login
export function useLogin() {
  const auth = useAuth();
  return useMutation<AuthUser, Error, LoginCredentials>({
    mutationFn: (credentials) => auth.login(credentials.email, credentials.password),
  });
}

// Create hook for registration
export function useRegister() {
  const auth = useAuth();
  return useMutation<AuthUser, Error, RegisterData>({
    mutationFn: (userData) => auth.register(userData),
  });
}

// Create hook for logout
export function useLogout() {
  const auth = useAuth();
  return useMutation<void, Error, void>({
    mutationFn: () => auth.logout(),
  });
}

// Legacy JWT token functions - these have been replaced by session-based auth
// but are kept for backwards compatibility
export function getAuthToken(): string | null {
  // In session-based auth, we don't have tokens
  // This is only for backward compatibility
  return "session-auth";
}

// Legacy function to refresh user data
// Updated to use session-based auth
export async function refreshUserData(): Promise<AuthUser | null> {
  try {
    // Use a direct fetch to get the latest user data
    const response = await fetch('/api/auth/user', {
      credentials: 'include', // Ensure cookies are sent with the request
      headers: {
        'Content-Type': 'application/json',
      },
    });
    
    if (!response.ok) {
      throw new Error('Failed to refresh user data');
    }
    
    const user = await response.json();
    
    // We also want to make sure our React Query cache is updated
    // But we can't use useQueryClient here, so we'll use the global queryClient
    import('@/lib/queryClient').then(({ queryClient }) => {
      queryClient.setQueryData(['/api/auth/user'], user);
      queryClient.invalidateQueries();
    }).catch(err => {
      console.error('Error importing queryClient:', err);
    });
    
    return user;
  } catch (error) {
    console.error("Error refreshing user data:", error);
    return null;
  }
}