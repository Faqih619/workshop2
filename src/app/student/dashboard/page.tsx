
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Star,
  TrendingUp,
  Target,
  AlertCircle,
  Loader2,
  Award,
  FileText,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";

type Profile = {
  full_name: string | null;
  university: string | null;
  faculty: string | null;
  academic_year: string | null;
};

type Skill = {
  skill_id: string;
  proficiency_level: string | null;
};

type Opportunity = {
  opportunity_id: string;
  title: string;
  opportunity_type?: string | null;
  description?: string | null;
  required_skills?: string[] | null;
  application_deadline?: string | null;
  status?: string | null;
};

type Application = {
  application_id: string;
  opportunity_id: string;
  status: string | null;
  applied_at: string;
};

type Deliverable = {
  deliverable_id: string;
  rating: number | null;
  verified_flag: boolean | null;
};

type Milestone = {
  milestone_id: string;
  title: string;
  due_date: string | null;
  opportunity_id: string;
};

type DashboardData = {
  profile: Profile | null;
  skills: Skill[];
  opportunities: Opportunity[];
  applications: Application[];
  deliverables: Deliverable[];
  milestones: Milestone[];
};

function getLevel(value: string | null): number {
  const level = (value || "").toLowerCase();

  if (level.includes("expert")) return 5;
  if (level.includes("advanced")) return 4;
  if (level.includes("intermediate")) return 3;
  if (level.includes("beginner")) return 2;

  const number = Number(level);

  return Number.isFinite(number)
    ? Math.max(0, Math.min(5, number))
    : 0;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Not specified";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not specified";

  return date.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";

  return "Good evening";
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;

  if (typeof error === "object" && error !== null) {
    const details = error as {
      message?: string;
      details?: string;
      hint?: string;
      code?: string;
    };

    return [
      details.message,
      details.details,
      details.hint,
      details.code ? `Code: ${details.code}` : "",
    ]
      .filter(Boolean)
      .join(" | ") || JSON.stringify(error);
  }

  return String(error);
}

export default function StudentDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);

  const [data, setData] = useState<DashboardData>({
    profile: null,
    skills: [],
    opportunities: [],
    applications: [],
    deliverables: [],
    milestones: [],
  });

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setError("");
      setWarnings([]);

      try {
        // 1. Get logged-in student.
        const storedUser = localStorage.getItem("skillbridge_user");

        if (!storedUser) {
          throw new Error(
            "Your account information is missing. Please sign in again."
          );
        }

        const user = JSON.parse(storedUser);
        const userId = user.user_id;

        if (!userId) {
          throw new Error(
            "Your student ID is missing. Please sign in again."
          );
        }

        if (user.role && user.role !== "student") {
          throw new Error(
            "This dashboard is for student accounts only."
          );
        }

        const issues: string[] = [];

        // 2. Load profile.
        const profileResult = await supabase
          .from("profile")
          .select("full_name, university, faculty, academic_year")
          .eq("user_id", userId)
          .maybeSingle();

        if (profileResult.error) {
          console.error(
            "Profile query error:",
            getErrorMessage(profileResult.error)
          );
          issues.push(
            `Profile: ${getErrorMessage(profileResult.error)}`
          );
        }

        // 3. Load skills.
        const skillsResult = await supabase
          .from("user_skill")
          .select("skill_id, proficiency_level")
          .eq("user_id", userId);

        if (skillsResult.error) {
          console.error(
            "Skills query error:",
            getErrorMessage(skillsResult.error)
          );
          issues.push(
            `Skills: ${getErrorMessage(skillsResult.error)}`
          );
        }

        // 4. Load opportunities.
        // select("*") avoids requesting columns that may not exist
        // in the live Supabase table.
        const opportunityResult = await supabase
          .from("opportunity")
          .select("*")
          .limit(30);

        if (opportunityResult.error) {
          console.error(
            "Opportunity query error:",
            getErrorMessage(opportunityResult.error)
          );

          issues.push(
            `Opportunities: ${getErrorMessage(opportunityResult.error)}`
          );
        }

        // Only show open opportunities.
        const allOpportunities =
          (opportunityResult.data || []) as Opportunity[];

        const opportunities = allOpportunities
          .filter(
            (item) =>
              !item.status ||
              item.status.toLowerCase() === "open"
          )
          .slice(0, 5);

        // 5. Load applications.
        const applicationResult = await supabase
          .from("application")
          .select("application_id, opportunity_id, status, applied_at")
          .eq("student_id", userId)
          .order("applied_at", { ascending: false });

        if (applicationResult.error) {
          console.error(
            "Application query error:",
            getErrorMessage(applicationResult.error)
          );

          issues.push(
            `Applications: ${getErrorMessage(applicationResult.error)}`
          );
        }

        const profile =
          profileResult.data as Profile | null;

        const skills =
          (skillsResult.data || []) as Skill[];

        const applications =
          (applicationResult.data || []) as Application[];

        // 6. Load deliverables for student's applications.
        let deliverables: Deliverable[] = [];

        if (
          applications.length > 0 &&
          !applicationResult.error
        ) {
          const applicationIds = applications.map(
            (item) => item.application_id
          );

          const deliverableResult = await supabase
            .from("deliverable")
            .select("deliverable_id, rating, verified_flag")
            .in("application_id", applicationIds);

          if (deliverableResult.error) {
            console.error(
              "Deliverable query error:",
              getErrorMessage(deliverableResult.error)
            );

            issues.push(
              `Deliverables: ${getErrorMessage(deliverableResult.error)}`
            );
          } else {
            deliverables =
              (deliverableResult.data || []) as Deliverable[];
          }
        }

        // 7. Load milestones for student's applications.
        let milestones: Milestone[] = [];

        if (
          applications.length > 0 &&
          !applicationResult.error
        ) {
          const opportunityIds = [
            ...new Set(
              applications.map((item) => item.opportunity_id)
            ),
          ];

          const milestoneResult = await supabase
            .from("milestone")
            .select("milestone_id, title, due_date, opportunity_id")
            .in("opportunity_id", opportunityIds)
            .order("due_date", { ascending: true })
            .limit(5);

          if (milestoneResult.error) {
            console.error(
              "Milestone query error:",
              getErrorMessage(milestoneResult.error)
            );

            issues.push(
              `Milestones: ${getErrorMessage(milestoneResult.error)}`
            );
          } else {
            milestones =
              (milestoneResult.data || []) as Milestone[];
          }
        }

        if (cancelled) return;

        setData({
          profile,
          skills,
          opportunities,
          applications,
          deliverables,
          milestones,
        });

        setWarnings(issues);

        // Update cached student name.
        if (profile?.full_name) {
          localStorage.setItem(
            "skillbridge_user",
            JSON.stringify({
              ...user,
              full_name: profile.full_name,
            })
          );
        }
      } catch (err: unknown) {
        console.error(
          "Dashboard loading error:",
          getErrorMessage(err)
        );

        if (!cancelled) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  // 8. Calculate statistics.
  const skillScores = data.skills.map((skill) =>
    getLevel(skill.proficiency_level)
  );

  const readiness = skillScores.length
    ? Math.round(
        (skillScores.reduce((a, b) => a + b, 0) /
          (skillScores.length * 5)) *
          100
      )
    : 0;

  const verifiedCount = data.deliverables.filter(
    (item) => item.verified_flag === true
  ).length;

  const ratings = data.deliverables
    .map((item) => item.rating)
    .filter(
      (rating): rating is number =>
        rating !== null && rating >= 1 && rating <= 5
    );

  const averageRating = ratings.length
    ? ratings.reduce((a, b) => a + b, 0) / ratings.length
    : 0;

  const activeApplications = data.applications.filter((item) =>
    ["submitted", "pending", "in review", "reviewing"].includes(
      (item.status || "").toLowerCase()
    )
  ).length;

  const opportunityNames = new Map(
    data.opportunities.map((item) => [
      item.opportunity_id,
      item.title,
    ])
  );

  // LOADING SCREEN
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-sm text-slate-500">
        <Loader2 className="animate-spin" size={22} />
        Loading your dashboard...
      </div>
    );
  }

  // ERROR SCREEN
  if (error) {
    return (
      <div className="mx-auto mt-10 max-w-xl rounded-xl border border-red-200 bg-white p-6">
        <AlertCircle className="mb-3 text-red-500" size={28} />

        <h2 className="font-semibold text-slate-900">
          Unable to load dashboard
        </h2>

        <p className="mt-2 break-words text-sm text-red-600">
          {error}
        </p>

        <button
          onClick={() => window.location.reload()}
          className="mt-5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Try again
        </button>
      </div>
    );
  }

  const studentName =
    data.profile?.full_name || "Student";

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-6 pb-8">

      {/* HEADER */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-slate-500">
            Student Workspace / Dashboard
          </p>

          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
            {getGreeting()}, {studentName}
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Track your progress, develop your skills and discover new opportunities.
          </p>

          {data.profile?.university && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
              <GraduationCap size={14} />
              {data.profile.university}
            </p>
          )}
        </div>

        <Link
          href="/student/opportunities"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          <BriefcaseBusiness size={16} />
          Explore opportunities
        </Link>
      </section>

      {/* PARTIAL DATA WARNING */}
      {warnings.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-800">
            <AlertCircle size={17} />
            Some dashboard information could not be loaded.
          </div>

          <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-amber-700">
            {warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {/* STATISTICS */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Career readiness"
          value={`${readiness}%`}
          subtitle={`${data.skills.length} skills recorded`}
          icon={<TrendingUp size={19} />}
          color="blue"
          progress={readiness}
        />

        <StatCard
          title="Verified experience"
          value={String(verifiedCount)}
          subtitle="Verified deliverables"
          icon={<CheckCircle2 size={19} />}
          color="green"
        />

        <StatCard
          title="Employer rating"
          value={
            averageRating > 0
              ? `${averageRating.toFixed(1)} / 5`
              : "—"
          }
          subtitle="Average deliverable rating"
          icon={<Star size={19} />}
          color="amber"
        />

        <StatCard
          title="Applications"
          value={String(data.applications.length)}
          subtitle={`${activeApplications} active applications`}
          icon={<FileText size={19} />}
          color="violet"
        />
      </section>

      {/* SKILL READINESS */}
      <section className="rounded-xl border border-blue-100 bg-blue-50/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-blue-600">
              <Target size={19} />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Skill readiness
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Based on your recorded skill proficiency.
              </p>
            </div>
          </div>

          <Link
            href="/student/profile"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            View skill matrix
          </Link>
        </div>

        <div className="mt-5 h-2 overflow-hidden rounded-full bg-white">
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{ width: `${readiness}%` }}
          />
        </div>

        <div className="mt-2 flex justify-between text-xs text-slate-500">
          <span>{data.skills.length} skills recorded</span>
          <span className="font-semibold text-blue-600">
            {readiness}%
          </span>
        </div>
      </section>

      {/* MAIN CONTENT */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[1.7fr_1fr]">

        {/* OPPORTUNITIES */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">
                Recommended opportunities
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Currently open opportunities
              </p>
            </div>

            <Link
              href="/student/opportunities"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              View all <ArrowRight className="inline" size={13} />
            </Link>
          </div>

          {data.opportunities.length === 0 ? (
            <EmptyState text="No open opportunities available at the moment." />
          ) : (
            <div className="space-y-3">
              {data.opportunities.map((item) => (
                <article
                  key={item.opportunity_id}
                  className="rounded-lg border border-slate-200 p-4 transition hover:border-blue-200 hover:shadow-sm"
                >
                  <div className="flex gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <BriefcaseBusiness size={19} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {item.title}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        {item.opportunity_type || "Opportunity"}
                      </p>

                      {item.description && (
                        <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-600">
                          {item.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {(item.required_skills || [])
                          .slice(0, 4)
                          .map((skill) => (
                            <span
                              key={skill}
                              className="rounded bg-slate-100 px-2 py-1 text-[10px] text-slate-600"
                            >
                              {skill}
                            </span>
                          ))}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[11px] text-slate-400">
                          Deadline: {formatDate(item.application_deadline)}
                        </span>

                        <Link
                          href={`/student/opportunities/${item.opportunity_id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          View details <ArrowRight size={12} />
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5">

          {/* SKILL SUMMARY */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Your skill readiness
            </h2>

            <div className="mt-5 flex items-center gap-4">
              <div
                className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(#2563eb ${readiness * 3.6}deg, #e2e8f0 0deg)`,
                }}
              >
                <div className="flex h-[62px] w-[62px] items-center justify-center rounded-full bg-white text-lg font-bold text-blue-600">
                  {readiness}%
                </div>
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-800">
                  Overall proficiency
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Calculated using your saved skill levels.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-500">
                Skills recorded
              </p>

              <p className="mt-1 text-xl font-bold text-slate-900">
                {data.skills.length}
              </p>
            </div>

            <Link
              href="/student/profile"
              className="mt-4 block rounded-lg bg-blue-50 px-3 py-2.5 text-center text-xs font-semibold text-blue-600 hover:bg-blue-100"
            >
              Update my skills
            </Link>
          </div>

          {/* UPCOMING MILESTONES */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Upcoming milestones
              </h2>

              <Award size={18} className="text-blue-500" />
            </div>

            {data.milestones.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No milestones found for your applications yet.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {data.milestones.map((milestone) => (
                  <div
                    key={milestone.milestone_id}
                    className="flex gap-3"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <Clock3 size={15} />
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800">
                        {milestone.title}
                      </p>

                      <p className="mt-1 text-[11px] text-slate-500">
                        {opportunityNames.get(milestone.opportunity_id) ||
                          "Your opportunity"}
                      </p>

                      <p className="mt-1 text-[10px] text-blue-600">
                        {formatDate(milestone.due_date)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* APPLICATION TRACKER */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">
              Application tracker
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Your recent applications and their current status.
            </p>
          </div>

          <Link
            href="/student/applications"
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            View all <ArrowRight className="inline" size={13} />
          </Link>
        </div>

        {data.applications.length === 0 ? (
          <EmptyState text="You have not submitted any applications yet." />
        ) : (
          <div className="divide-y divide-slate-100">
            {data.applications.slice(0, 5).map((application) => (
              <div
                key={application.application_id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <FileText size={17} />
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {opportunityNames.get(application.opportunity_id) ||
                        "Opportunity application"}
                    </p>

                    <p className="mt-1 text-[11px] text-slate-400">
                      Applied {formatDate(application.applied_at)}
                    </p>
                  </div>
                </div>

                <span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-semibold capitalize text-blue-700">
                  {application.status || "Submitted"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="text-center text-[11px] text-slate-400">
        SkillBridge AI · Your next step starts here.
      </p>
    </div>
  );
}

// STATISTICS CARD
function StatCard({
  title,
  value,
  subtitle,
  icon,
  color,
  progress,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  color: string;
  progress?: number;
}) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    violet: "bg-violet-50 text-violet-600",
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-500">
          {title}
        </p>

        <div
          className={`flex h-9 w-9 items-center justify-center rounded-lg ${
            colors[color] || colors.blue
          }`}
        >
          {icon}
        </div>
      </div>

      <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </p>

      <p className="mt-1 text-[11px] text-slate-500">
        {subtitle}
      </p>

      {progress !== undefined && (
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}

// EMPTY STATE
function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-4 py-9 text-center">
      <BriefcaseBusiness
        className="mx-auto text-slate-300"
        size={26}
      />

      <p className="mt-3 text-xs text-slate-500">
        {text}
      </p>
    </div>
  );
}
