"use client";

import { motion } from "framer-motion";
import { clamp, cn } from "@/lib/utils";

interface ProgressBarProps {
  /** 0–1 progress */
  progress: number;
  className?: string;
  colorClass?: string;
}

export function ProgressBar({
  progress,
  className,
  colorClass = "bg-brand-500",
}: ProgressBarProps) {
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamp(progress, 0, 1) * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800", className)}
    >
      <motion.div
        className={cn("h-full rounded-full", colorClass)}
        initial={{ width: 0 }}
        animate={{ width: `${clamp(progress, 0, 1) * 100}%` }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      />
    </div>
  );
}
