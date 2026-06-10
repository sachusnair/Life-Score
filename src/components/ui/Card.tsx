"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  /** Stagger index for entrance animation. */
  index?: number;
}

export function Card({ children, className, index = 0 }: CardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.05, ease: "easeOut" }}
      className={cn("card", className)}
    >
      {children}
    </motion.div>
  );
}

export function CardTitle({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h3 className={cn("mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400", className)}>
      {children}
    </h3>
  );
}
