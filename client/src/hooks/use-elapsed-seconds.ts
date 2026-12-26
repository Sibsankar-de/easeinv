"use client";

import { useEffect, useState } from "react";

/** Seconds since an ISO timestamp, updated every second. */
export const useElapsedSeconds = (startedAt: string): number => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
};
