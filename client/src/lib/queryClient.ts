import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    // Try to parse as JSON first
    let errorText = res.statusText;
    const contentType = res.headers.get('content-type');
    
    try {
      if (contentType && contentType.includes('application/json')) {
        const errorJson = await res.json();
        errorText = errorJson.message || errorJson.error || JSON.stringify(errorJson);
      } else {
        errorText = await res.text();
      }
    } catch (e) {
      // If JSON parsing fails, fallback to text
      errorText = await res.text() || res.statusText;
    }
    
    throw new Error(errorText);
  }
}

export interface ApiRequestOptions<T = any> {
  url: string;
  method: string;
  body?: any;
  headers?: Record<string, string>;
}

/**
 * Make an API request and return the full Response object without parsing
 * Useful when you need to inspect status codes or headers
 */
export async function apiRequestRaw(options: ApiRequestOptions): Promise<Response> {
  // We're now using session-based auth, so we don't need tokens
  // But keep headers handling for other custom headers
  const headers: Record<string, string> = options.headers || {};
  if (options.body) {
    headers["Content-Type"] = "application/json";
  }

  console.log(`API Request: ${options.method} ${options.url}`, options.body);
  
  try {
    const res = await fetch(options.url, {
      method: options.method,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "include",
    });
    
    console.log(`API Response: ${res.status} ${res.statusText}`);
    return res;
  } catch (error) {
    console.error("API Request failed:", error);
    throw error;
  }
}

/**
 * Make an API request and parse the response as JSON
 * This is a convenience wrapper around apiRequestRaw that handles JSON parsing
 */
export async function apiRequest<T = any>(options: ApiRequestOptions): Promise<T> {
  console.log(`API Request: ${options.method} ${options.url}`, options.body ? options.body : null);
  try {
    const response = await apiRequestRaw(options);
    console.log(`API Response: ${response.status} ${response.statusText}`);
    
    // Check if response was successful
    if (!response.ok) {
      // Try to extract error details
      let errorMessage = `API error ${response.status}: ${response.statusText}`;
      
      try {
        // Try to parse as JSON first
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const errorData = await response.json();
          errorMessage = errorData.message || errorData.error || JSON.stringify(errorData);
        } else {
          // If not JSON, try to get as text
          const errorText = await response.text();
          if (errorText) errorMessage = errorText;
        }
      } catch (e) {
        // If parsing fails, use default error message
        console.error("Error parsing error response:", e);
      }
      
      console.error("API error response:", errorMessage);
      throw new Error(errorMessage);
    }
    
    // Parse response as JSON
    return await response.json();
  } catch (error) {
    // Log the error and rethrow
    console.error(`API Request failed for ${options.method} ${options.url}:`, error);
    throw error;
  }
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    try {
      // Always add credentials to include cookies
      const res = await fetch(queryKey[0] as string, {
        credentials: "include", // This is critical for session cookies
      });

      // Special handling for 401 based on option
      if (res.status === 401) {
        if (unauthorizedBehavior === "returnNull") {
          console.log('Auth failed, returning null', queryKey[0]);
          return null;
        } else {
          console.error('Authentication required', queryKey[0]);
          throw new Error("Authentication required");
        }
      }

      if (!res.ok) {
        // For other errors, throw with details
        let errorMessage = `API error ${res.status}: ${res.statusText}`;
        
        try {
          // Try to parse error as JSON
          const errorData = await res.json();
          errorMessage = errorData.message || errorData.error || errorMessage;
        } catch (e) {
          // If not JSON, try to get text
          try {
            const errorText = await res.text();
            if (errorText) errorMessage = errorText;
          } catch (ignored) {
            // Ignore errors reading response body
          }
        }
        
        throw new Error(errorMessage);
      }

      // For successful responses, return JSON data
      return await res.json();
    } catch (error) {
      console.error(`Query error for ${queryKey[0]}:`, error);
      throw error;
    }
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
