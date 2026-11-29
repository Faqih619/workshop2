"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BriefcaseBusiness,
  Users,
  Clock,
  CheckCircle2,
  Plus,
  ArrowRight,
  Calendar,
  MapPin,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";

type EmployerSession = {
  user_id: string;
  email?: string;
  role: string;
};

type DashboardOpportunity = {
  opportunity_id: string;
  title: string;
  opportunity_type: string | null;
  status: string | null;
  created_at: string;
  application_deadline: string | null;
  location: string | null;
  arrangement: string | null;
  open_positions: number | null;
};

type DashboardApplication = {
  application_id: string;
  status: string | null;
  applied_at: string;
  opportunity_id: string;
  student_id: string;
  student_name: string;
  student_email: string;
  opportunity_title: string;
};

const statusBadgeStyle = (status: string | null) => {
  switch (status) {
    case "open":
    case "accepted":
      return "bg-emerald-50 text-emerald-700";
    case "draft":
    case "submitted":
      return "bg-amber-50 text-amber-700";
    case "rejected":
      return "bg-red-50 text-red-700";
    case "closed":
    default:
      return "bg-slate-100 text-slate-600";
  }
};

const opportunityStatusLabel: Record<string, string> = {
  open: "Published",
  draft: "Draft",
  closed: "Closed",
};

const applicationStatusLabel: Record<string, string> = {
  submitted: "Pending Review",
  accepted: "Accepted",
  rejected: "Rejected",
};

const formatDate = (date: string | null, fallback = "No deadline") => {
  if (!date) return fallback;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

async function resolveEmployerSession(): Promise<EmployerSession | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user?.email) {
    const { data: dbUser } = await supabase
      .from("users")
      .select("user_id, email, role")
      .eq("email", user.email)
      .maybeSingle();

    if (dbUser && dbUser.role === "employer") {
      return dbUser as EmployerSession;
    }
  }

  try {
    const stored = localStorage.getItem("skillbridge_user");
    if (stored) {
      const parsed = JSON.parse(stored) as EmployerSession;
      if (parsed.user_id && parsed.role === "employer") {
        return parsed;
      }
    }
  } catch {
    // Ignore malformed local storage
  }

  return null;
}

export default function EmployerDashboard() {
  const [companyName, setCompanyName] = useState<string>("");
  const [opportunities, setOpportunities] = useState<DashboardOpportunity[]>([]);
  const [applications, setApplications] = useState<DashboardApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadDashboard = async () => {
      try {
        const employer = await resolveEmployerSession();
        if (!employer) {
          if (!cancelled) {
            setErrorMessage("Please log in with an employer account to view your dashboard.");
            setLoading(false);
          }
          return;
        }

        const [profileRes, oppsRes] = await Promise.all([
          supabase
            .from("profile")
            .select("company_name, full_name")
            .eq("user_id", employer.user_id)
            .maybeSingle(),
          supabase
            .from("opportunity")
            .select(
              "opportunity_id, title, opportunity_type, status, created_at, application_deadline, location, arrangement, open_positions"
            )
            .eq("organizer_id", employer.user_id)
            .order("created_at", { ascending: false }),
        ]);

        if (cancelled) return;

        if (oppsRes.error) {
          setErrorMessage(oppsRes.error.message);
          setLoading(false);
          return;
        }

        const oppList = (oppsRes.data ?? []) as DashboardOpportunity[];
        setOpportunities(oppList);
        setCompanyName(
          profileRes.data?.company_name ||
          profileRes.data?.full_name ||
          employer.email ||
          "Employer"
        );

        if (oppList.length === 0) {
          setApplications([]);
          setLoading(false);
          return;
        }

        const oppIds = oppList.map((o) => o.opportunity_id);
        const oppTitleMap = new Map(oppList.map((o) => [o.opportunity_id, o.title]));

        const { data: appRows, error: appError } = await supabase
          .from("application")
          .select("application_id, status, applied_at, opportunity_id, student_id")
          .in("opportunity_id", oppIds)
          .order("applied_at", { ascending: false });

        if (cancelled) return;

        if (appError) {
          setErrorMessage(appError.message);
          setLoading(false);
          return;
        }

        const rawApps = appRows ?? [];
        if (rawApps.length === 0) {
          setApplications([]);
          setLoading(false);
          return;
        }

        const studentIds = [...new Set(rawApps.map((a) => a.student_id))];
        const [studentProfilesRes, studentUsersRes] = await Promise.all([
          supabase
            .from("profile")
            .select("user_id, full_name")
            .in("user_id", studentIds),
          supabase
            .from("users")
            .select("user_id, email")
            .in("user_id", studentIds),
        ]);

        if (cancelled) return;

        const nameMap = new Map(
          (studentProfilesRes.data ?? []).map((p) => [p.user_id, p.full_name])
        );
        const emailMap = new Map(
          (studentUsersRes.data ?? []).map((u) => [u.user_id, u.email])
        );

        const formattedApps: DashboardApplication[] = rawApps.map((app) => {
          const email = emailMap.get(app.student_id) ?? "";
          const name = nameMap.get(app.student_id) || email.split("@")[0] || "Student";
          return {
            application_id: app.application_id,
            status: app.status ?? "submitted",
            applied_at: app.applied_at,
            opportunity_id: app.opportunity_id,
            student_id: app.student_id,
            student_name: name,
            student_email: email,
            opportunity_title: oppTitleMap.get(app.opportunity_id) ?? "Opportunity",
          };
        });

        setApplications(formattedApps);
      } catch {
        if (!cancelled) {
          setErrorMessage("Unable to load dashboard data. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const activeOpportunities = opportunities.filter((o) => o.status === "open").length;
    const draftOpportunities = opportunities.filter((o) => o.status === "draft").length;
    const totalApplicants = applications.length;
    const pendingReview = applications.filter((a) => (a.status ?? "submitted") === "submitted").length;
    const acceptedCount = applications.filter((a) => a.status === "accepted").length;

    return {
      activeOpportunities,
      draftOpportunities,
      totalOpportunities: opportunities.length,
      totalApplicants,
      pendingReview,
      acceptedCount,
    };
  }, [opportunities, applications]);

  const applicantCountByOpportunity = useMemo(() => {
    const counts = new Map<string, number>();
    for (const app of applications) {
      counts.set(app.opportunity_id, (counts.get(app.opportunity_id) ?? 0) + 1);
    }
    return counts;
  }, [applications]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">Employer / Dashboard</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            {loading ? "Employer Dashboard" : `Welcome back, ${companyName}`}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your posted opportunities, monitor incoming applicants, and manage hiring progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/employer/applicants"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Users className="h-4 w-4" />
            View Applicants
          </Link>
          <Link
            href="/employer/opportunities/create"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Create Opportunity
          </Link>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Active Opportunities</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <BriefcaseBusiness className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : stats.activeOpportunities}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.totalOpportunities} total · {stats.draftOpportunities} draft
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Applicants</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : stats.totalApplicants}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across all posted opportunities</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Pending Review</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : stats.pendingReview}
          </p>
          <p className="mt-1 text-xs text-slate-500">Awaiting your decision</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Accepted</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : stats.acceptedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Selected candidates</p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: My Opportunities */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">My Opportunities</h2>
              <p className="text-xs text-slate-500">Your most recently created listings</p>
            </div>
            <Link
              href="/employer/opportunities"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              Manage all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading opportunities...</div>
          ) : opportunities.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700">No opportunities posted yet.</p>
              <p className="mt-1 text-xs text-slate-500">
                Publish your first opportunity to start receiving student applications.
              </p>
              <Link
                href="/employer/opportunities/create"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Post Opportunity
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {opportunities.slice(0, 5).map((opp) => {
                const count = applicantCountByOpportunity.get(opp.opportunity_id) ?? 0;
                const editRoute =
                  opp.status === "draft"
                    ? `/employer/opportunities/create?id=${encodeURIComponent(opp.opportunity_id)}`
                    : `/employer/opportunities/edit/${encodeURIComponent(opp.opportunity_id)}`;

                return (
                  <div
                    key={opp.opportunity_id}
                    className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">{opp.title}</p>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeStyle(
                            opp.status
                          )}`}
                        >
                          {opportunityStatusLabel[opp.status ?? ""] ?? opp.status ?? "Unknown"}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 capitalize">
                          <BriefcaseBusiness className="h-3.5 w-3.5 text-slate-400" />
                          {opp.opportunity_type?.replaceAll("_", " ") || "General"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {opp.location || "Unspecified"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          Deadline: {formatDate(opp.application_deadline)}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        href={`/employer/applicants?opportunityId=${encodeURIComponent(
                          opp.opportunity_id
                        )}`}
                        className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {count} {count === 1 ? "Applicant" : "Applicants"}
                      </Link>
                      <Link
                        href={editRoute}
                        className="rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
                      >
                        Edit
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Recent Applicants */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Recent Applicants</h2>
              <p className="text-xs text-slate-500">Latest student submissions</p>
            </div>
            <Link
              href="/employer/applicants"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading applicants...</div>
          ) : applications.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700">No applicants yet.</p>
              <p className="mt-1 text-xs text-slate-500">
                Student applications will appear here as soon as they apply.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {applications.slice(0, 5).map((app) => (
                <Link
                  key={app.application_id}
                  href={`/employer/applicants?opportunityId=${encodeURIComponent(
                    app.opportunity_id
                  )}&applicationId=${encodeURIComponent(app.application_id)}`}
                  className="flex items-start justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700">
                      {app.student_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {app.student_name}
                      </p>
                      <p className="truncate text-xs text-slate-500">{app.opportunity_title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Applied {formatDate(app.applied_at, "Recently")}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${statusBadgeStyle(
                      app.status
                    )}`}
                  >
                    {applicationStatusLabel[app.status ?? "submitted"] ?? app.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}