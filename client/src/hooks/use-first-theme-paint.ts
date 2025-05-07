import { useEffect, useState } from "react";

/**
 * Hook to prevent UI flickering on initial load by delaying rendering 
 * until the theme has been applied.
 * 
 * @returns {boolean} Whether the first theme has been painted
 */
export function useFirstThemePaint() {
  const [firstPaint, setFirstPaint] = useState(false);

  useEffect(() => {
    // Use requestAnimationFrame to wait for the next paint
    requestAnimationFrame(() => {
      // Wait for next frame to ensure CSS is applied
      requestAnimationFrame(() => {
        setFirstPaint(true);
      });
    });
  }, []);

  return firstPaint;
}