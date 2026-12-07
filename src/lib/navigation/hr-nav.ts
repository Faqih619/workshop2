import {
  LayoutDashboard,
  Users,
  BriefcaseBusiness,
  Building2,
} from "lucide-react";

import type { NavigationItem } from "./navigation";

export const hrNavigation: NavigationItem[] = [
  {
    name: "HR Dashboard",
    href: "/hr/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Team Management",
    href: "/hr/team",
    icon: Users,
  },
  {
    name: "Company Opportunities",
    href: "/hr/opportunities",
    icon: BriefcaseBusiness,
  },
  {
    name: "Company Profile",
    href: "/hr/profile",
    icon: Building2,
  },
];
