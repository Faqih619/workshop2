import {
  LayoutDashboard,
  BriefcaseBusiness,
  Building2,
  Database,
  Users,
} from "lucide-react";

import type { NavigationItem } from "./navigation";

export const adminNavigation: NavigationItem[] = [
  {
    name: "Dashboard",
    href: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "User Management",
    href: "/admin/users",
    icon: Users,
  },
  {
    name: "Companies",
    href: "/admin/companies",
    icon: Building2,
  },
  {
    name: "Opportunities",
    href: "/admin/opportunities",
    icon: BriefcaseBusiness,
  },
  {
    name: "Master Data",
    href: "/admin/master-data",
    icon: Database,
  },
];
