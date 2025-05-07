import { useState, useEffect } from 'react';

/**
 * A hook that waits for the first theme paint to avoid flickering
 * @returns A boolean indicating if the first paint has occurred
 */
export default function useFirstThemePaint() {
  const [hasThemeLoaded, setHasThemeLoaded] = useState(false);

  useEffect(() => {
    // Mark as loaded on first render
    setHasThemeLoaded(true);
  }, []);

  return hasThemeLoaded;
}