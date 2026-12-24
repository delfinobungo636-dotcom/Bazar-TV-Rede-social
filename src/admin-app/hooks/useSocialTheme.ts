import { useState, useEffect } from 'react';

const THEME_KEY = 'bazar_social_theme_v2';
const TTL_MS = 5 * 60 * 1000; // 5 minutos

export const useSocialTheme = () => {
  const [isDay, setIsDay] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(THEME_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed.isDay && Date.now() - parsed.timestamp > TTL_MS) {
        localStorage.removeItem(THEME_KEY);
        return false;
      }
      return parsed.isDay;
    } catch {
      return false;
    }
  });

  const toggleDayMode = () => {
    setIsDay(prev => {
      const next = !prev;
      try {
        if (next) {
          localStorage.setItem(THEME_KEY, JSON.stringify({ isDay: true, timestamp: Date.now() }));
        } else {
          localStorage.removeItem(THEME_KEY);
        }
      } catch (e) {
        console.error(e);
      }
      return next;
    });
  };

  useEffect(() => {
    if (!isDay) return;
    const interval = setInterval(() => {
      const raw = localStorage.getItem(THEME_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.isDay && Date.now() - parsed.timestamp > TTL_MS) {
          setIsDay(false);
          localStorage.removeItem(THEME_KEY);
        }
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [isDay]);

  return { isDay, toggleDayMode };
};