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
  // Import here to avoid circular dependency
  const getToken = () => localStorage.getItem("career_grit_auth_token");
  const token = getToken();
  
  // Initialize headers with Authorization if token exists
  const headers: Record<string, string> = options.headers || {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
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
  const response = await apiRequestRaw(options);
  
  // Check if response was successful
  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    console.error("API error response:", errorData || response.statusText);
    throw new Error(
      errorData?.error || errorData?.message || response.statusText || "API request failed"
    );
  }
  
  // Parse response as JSON
  return await response.json();
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    // Import here to avoid circular dependency
    const getToken = () => localStorage.getItem("career_grit_auth_token");
    const token = getToken();
    
    // Add Authorization header if token exists
    const headers: Record<string, string> = {};
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(queryKey[0] as string, {
      headers,
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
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
