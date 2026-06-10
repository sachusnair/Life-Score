import {
  Apple,
  Bot,
  Droplets,
  Dumbbell,
  Flame,
  LayoutDashboard,
  LineChart,
  ListChecks,
  Settings,
  Target,
} from "lucide-react";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tracker", label: "Tracker", icon: ListChecks },
  { href: "/food", label: "Food", icon: Apple },
  { href: "/water", label: "Water", icon: Droplets },
  { href: "/workouts", label: "Workouts", icon: Dumbbell },
  { href: "/progress", label: "Progress", icon: LineChart },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/habits", label: "Habits", icon: Flame },
  { href: "/coach", label: "AI Coach", icon: Bot },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

/** Subset shown in the mobile bottom bar. */
export const MOBILE_NAV = NAV_ITEMS.filter((i) =>
  ["/dashboard", "/food", "/water", "/workouts", "/coach"].includes(i.href)
);
