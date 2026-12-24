'use client';

import { useState, useEffect } from 'react';

export const useTheme = () => {
  // Always start with dark theme to prevent hydration mismatch
  const [isDarkTheme, setIsDarkTheme] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load theme from localStorage on mount and mark as loaded
  useEffect(() => {
    // Only run on client side
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('AI Rehberim-theme');
      if (savedTheme) {
        setIsDarkTheme(savedTheme === 'dark');
      }
      setIsLoaded(true);
    }
  }, []);

  // Save theme to localStorage when it changes
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('AI Rehberim-theme', isDarkTheme ? 'dark' : 'light');
    }
  }, [isDarkTheme, isLoaded]);

  const toggleTheme = () => {
    setIsDarkTheme(!isDarkTheme);
  };

  return {
    isDarkTheme,
    toggleTheme,
    isLoaded
  };
}; 