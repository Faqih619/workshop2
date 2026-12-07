import { supabase } from "@/lib/supabase/client";

export type UserRole = "student" | "employer" | "hr" | "admin";

export type UserSession = {
  user_id: string;
  email?: string;
  role: string;
};

export async function resolveUserSession(
  expectedRole?: UserRole
): Promise<UserSession | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user?.email) {
    const { data: dbUser } = await supabase
      .from("users")
      .select("user_id, email, role")
      .eq("email", user.email)
      .maybeSingle();

    if (dbUser && (!expectedRole || dbUser.role === expectedRole)) {
      return dbUser as UserSession;
    }
  }

  try {
    const stored = localStorage.getItem("skillbridge_user");
    if (stored) {
      const parsed = JSON.parse(stored) as UserSession;
      if (parsed.user_id && (!expectedRole || parsed.role === expectedRole)) {
        return parsed;
      }
    }
  } catch {
    // Ignore malformed local storage
  }

  return null;
}

export const resolveEmployerSession = () => resolveUserSession("employer");
export const resolveStudentSession = () => resolveUserSession("student");
export const resolveHrSession = () => resolveUserSession("hr");
export const resolveAdminSession = () => resolveUserSession("admin");
