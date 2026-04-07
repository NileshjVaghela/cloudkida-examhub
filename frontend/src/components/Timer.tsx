'use client';

import { useState, useEffect } from 'react';

interface TimerProps {
  duration: number; // Duration in minutes
  startedAt?: string; // ISO timestamp of when attempt started
  onTimeUp: () => void;
}

export const Timer: React.FC<TimerProps> = ({ duration, startedAt, onTimeUp }) => {
  const calcRemaining = () => {
    if (!startedAt) return duration * 60;
    const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
    return Math.max(0, duration * 60 - elapsed);
  };

  const [timeLeft, setTimeLeft] = useState(calcRemaining);

  useEffect(() => {
    if (timeLeft <= 0) {
      onTimeUp();
      return;
    }
    const timer = setInterval(() => setTimeLeft((prev) => {
      const next = prev - 1;
      if (next <= 0) onTimeUp();
      return Math.max(0, next);
    }), 1000);
    return () => clearInterval(timer);
  }, [timeLeft <= 0, onTimeUp]);

  const formatTime = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const totalSeconds = duration * 60;
  const pct = timeLeft / totalSeconds;
  const isRed = pct <= 0.05;
  const isYellow = pct <= 0.20;

  const colorClass = isRed
    ? 'bg-red-600 text-white animate-pulse'
    : isYellow
    ? 'bg-yellow-400 text-yellow-900'
    : 'bg-green-500 text-white';

  return (
    <div className={`inline-flex items-center px-4 py-2 rounded-lg font-mono text-lg font-bold ${colorClass}`}>
      <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      {formatTime(timeLeft)}
    </div>
  );
};
