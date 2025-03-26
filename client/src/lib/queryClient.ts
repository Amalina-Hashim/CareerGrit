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

export async function apiRequest<T = any>(options: ApiRequestOptions<T>): Promise<T> {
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

  const res = await fetch(options.url, {
    method: options.method,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res.json();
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
