"use client";

import { useEffect, useRef, useState } from "react";

export interface TopProgressBarProps {
  isLoading: boolean;
}

const TRICKLE_TARGET = 88;
const TRICKLE_INTERVAL_MS = 200;
const SAFETY_TIMEOUT_MS = 8000;
const HIDE_DELAY_MS = 350;

/**
 * Fixed top-of-page loading indicator for slow route transitions.
 * Trickles toward ~88% while `isLoading` is true, then snaps to 100%
 * and fades out once the destination route has rendered.
 */
export function TopProgressBar({ isLoading }: TopProgressBarProps) {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const trickleTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const safetyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const clearTimers = () => {
      if (trickleTimer.current) clearInterval(trickleTimer.current);
      if (safetyTimer.current) clearTimeout(safetyTimer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };

    clearTimers();

    if (isLoading) {
      const frame = requestAnimationFrame(() => {
        setVisible(true);
        setProgress(12);
      });
      trickleTimer.current = setInterval(() => {
        setProgress((prev) =>
          prev >= TRICKLE_TARGET ? prev : prev + (TRICKLE_TARGET - prev) * 0.15,
        );
      }, TRICKLE_INTERVAL_MS);
      safetyTimer.current = setTimeout(() => {
        if (trickleTimer.current) clearInterval(trickleTimer.current);
        setProgress(100);
      }, SAFETY_TIMEOUT_MS);

      return () => {
        clearTimers();
        cancelAnimationFrame(frame);
      };
    }

    const frame = requestAnimationFrame(() => {
      setProgress((prev) => (prev > 0 ? 100 : 0));
    });
    hideTimer.current = setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, HIDE_DELAY_MS);

    return () => {
      clearTimers();
      cancelAnimationFrame(frame);
    };
  }, [isLoading]);

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px]">
      <div
        className="h-full bg-gradient-to-r from-[#5B21C4] via-[#8C4FE0] to-[#14E8C4] shadow-[0_0_8px_rgba(20,232,196,0.6)] transition-[width,opacity] duration-300 ease-out"
        style={{ width: `${progress}%`, opacity: progress >= 100 ? 0 : 1 }}
      />
    </div>
  );
}
