import {
  LayoutDashboard,
  BriefcaseBusiness,
  Building2,
  UserRound,
  Flag,
  BadgeCheck,
  Star,
} from "lucide-react";

import type { NavigationItem } from "./navigation";

export const employerNavigation: NavigationItem[] = [
  {
    name: "Employer Dashboard",
    href: "/employer/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Company Profile",
    href: "/employer/profile",
    icon: Building2,
  },
  {
    name: "Manage Opportunities",
    href: "/employer/opportunities",
    icon: BriefcaseBusiness,
  },
  {
    name: "Post Opportunity",
    href: "/employer/opportunities/create",
    icon: BriefcaseBusiness,
  },
  {
    name: "View Applicants",
    href: "/employer/applicants",
    icon: UserRound,
  },
  {
    name: "Milestones & Reviews",
    href: "/employer/milestones",
    icon: Flag,
  },
  {
    name: "Employer Verification",
    href: "/employer/verification",
    icon: BadgeCheck,
  },
  {
    name: "Employer Rating",
    href: "/employer/rating",
    icon: Star,
  },
];