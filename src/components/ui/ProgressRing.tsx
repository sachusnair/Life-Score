"use client";

import { motion } from "framer-motion";
import { clamp } from "@/lib/utils";

interface ProgressRingProps {
  /** 0–1 progress */
  progress: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  /** Tailwind stroke color class, e.g. "stroke-brand-500" */
  colorClass?: string;
  children?: React.ReactNode;
}

/** Animated circular progress indicator (Apple-rings style). */
export function ProgressRing({
  progress,
  size = 120,
  strokeWidth = 10,
  className,
  colorClass = "stroke-brand-500",
  children,
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = clamp(progress, 0, 1);

  return (
    <div className={className} style={{ width: size, height: size, position: "relative" }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-zinc-100 dark:stroke-zinc-800"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className={colorClass}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - clamped) }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}
