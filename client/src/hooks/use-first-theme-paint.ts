import { useEffect, useState } from 'react';

/**
 * Hook to prevent UI flickering during first paint when theme loads
 * Returns true after first theme has been applied
 */
export function useFirstThemePaint() {
  const [hasPainted, setHasPainted] = useState(false);
  
  useEffect(() => {
    // Small delay to make sure theme has been applied
    const timer = setTimeout(() => {
      setHasPainted(true);
    }, 50);
    
    return () => clearTimeout(timer);
  }, []);
  
  return hasPainted;
}