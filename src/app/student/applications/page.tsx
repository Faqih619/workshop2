"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  XCircle,
  ArrowRight,
  Bell,
  Sparkles,
  UserCheck,
  Undo2,
  Eye,
  Search,
  Send,
  Flag,
  MapPin,
  Calendar,
  Laptop,
  ExternalLink,
  Banknote,
} from "lucide-react";

type ApplicationStatus =
  | "Submitted"
  | "Under Review"
  | "Accepted"
  | "Rejected"
  | "Withdrawn"
  | "Completed";

interface OpportunitySummary {
  opportunity_id: string;
  title: string;
  opportunity_type: string | null;
  location: string | null;
  arrangement: string | null;
  organizer_id: string | null;
  end_date: string | null;
}

interface OpportunitySummary {
  opportunity_id: string;
  title: string;
  opportunity_type: string | null;
  location: string | null;
  arrangement: string | null;
  organizer_id: string | null;
  start_date?: string | null;
  end_date: string | null;
  application_deadline?: string | null;
  compensation?: string | null;
}

const STATUS_TABS: ("All" | ApplicationStatus)[] = [
  "All",
  "Submitted",
  "Under Review",
  "Accepted",
  "Rejected",
  "Withdrawn",
  "Completed",
];

const STATUS_BADGE: Record<
  string,
  { label: string; style: string; icon: React.ReactNode }
> = {
  submitted: {
    label: "Submitted",
    style: "border-amber-200 bg-amber-50 text-amber-700",
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  "under review": {
    label: "Under Review",
    style: "border-[#DCE5EE] bg-white text-[#102B4E]",
    icon: <Eye className="h-3.5 w-3.5" />,
  },
  accepted: {
    label: "Accepted",
    style: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  rejected: {
    label: "Rejected",
    style: "border-rose-200 bg-rose-50 text-rose-700",
    icon: <XCircle className="h-3.5 w-3.5" />,
  },
  withdrawn: {
    label: "Withdrawn",
    style: "border-slate-200 bg-slate-100 text-slate-600",
    icon: <Undo2 className="h-3.5 w-3.5" />,
  },
  completed: {
    label: "Completed",
    style: "border-indigo-200 bg-indigo-50 text-indigo-700",
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
};

function normalizeStatus(status?: string | null): string {
  return (status || "Submitted").trim().toLowerCase();
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "Recently";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Resolves both `users.user_id` (matched via email) and `auth.uid()` so teammate inserts always match
async function resolveStudentIdentity(): Promise<{
  primaryId: string | null;
  candidateIds: string[];
}> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { primaryId: null, candidateIds: [] };

  const ids = new Set<string>([user.id]);
  let primaryId = user.id;

  if (user.email) {
    const { data: userRow } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", user.email)
      .maybeSingle();

    if (userRow?.user_id) {
      ids.add(userRow.user_id);
      primaryId = userRow.user_id;
    }
  }

  return { primaryId, candidateIds: Array.from(ids) };
}

export default function StudentApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"All" | ApplicationStatus>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [primaryStudentId, setPrimaryStudentId] = useState<string | null>(null);

  // Temporary Demo Helper until Employer Portal (UC-06) is integrated
  const [reviewingApp, setReviewingApp] = useState<ApplicationItem | null>(
    null
  );
  const [remarksDraft, setRemarksDraft] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  const loadApplications = async () => {
    setLoading(true);
    setErrorMsg(null);

    try {
      const { primaryId, candidateIds } = await resolveStudentIdentity();
      setPrimaryStudentId(primaryId);

      let appQuery = supabase
        .from("application")
        .select("*")
        .order("applied_at", { ascending: false });

      if (candidateIds.length > 0) {
        appQuery = appQuery.in("student_id", candidateIds);
      }

      const { data: appRows, error: appErr } = await appQuery;
      if (appErr) throw appErr;

      const rows = (appRows as ApplicationItem[]) || [];
      if (rows.length === 0) {
        setApplications([]);
        setLoading(false);
        return;
      }

      const oppIds = Array.from(new Set(rows.map((r) => r.opportunity_id)));
      const { data: oppRows } = await supabase
        .from("opportunity")
        .select("*")
        .in("opportunity_id", oppIds);

      const oppMap = new Map<string, OpportunitySummary>();
      (oppRows || []).forEach((o: OpportunitySummary) => {
        oppMap.set(o.opportunity_id, o);
      });

      const organizerIds = Array.from(
        new Set(
          (oppRows || [])
            .map((o: OpportunitySummary) => o.organizer_id)
            .filter(Boolean) as string[]
        )
      );

      const companyMap = new Map<string, string>();
      if (organizerIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profile")
          .select("user_id, company_name, full_name")
          .in("user_id", organizerIds);

        (profiles || []).forEach(
          (p: {
            user_id: string;
            company_name: string | null;
            full_name: string | null;
          }) => {
            companyMap.set(
              p.user_id,
              p.company_name || p.full_name || "Partner Organization"
            );
          }
        );
      }

      const appIds = rows.map((r) => r.application_id);
      const { data: goalRows } = await supabase
        .from("career_goal")
        .select("goal_id, application_id")
        .in("application_id", appIds);

      const goalByAppMap = new Map<string, string>();
      (goalRows || []).forEach(
        (g: { goal_id: string; application_id: string | null }) => {
          if (g.application_id) goalByAppMap.set(g.application_id, g.goal_id);
        }
      );

      const enriched: ApplicationItem[] = rows.map((app) => {
        const opp = oppMap.get(app.opportunity_id) || null;
        const companyName = opp?.organizer_id
          ? companyMap.get(opp.organizer_id) || "Partner Organization"
          : "Partner Organization";

        return {
          ...app,
          opportunity: opp,
          company_name: companyName,
          goal_id: goalByAppMap.get(app.application_id) || null,
        };
      });

      setApplications(enriched);
      if (!selectedAppId && enriched.length > 0) {
        setSelectedAppId(enriched[0].application_id);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load applications."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplications();
  }, []);

  const acceptedApps = useMemo(
    () =>
      applications.filter((a) => normalizeStatus(a.status) === "accepted"),
    [applications]
  );

  const underReviewCount = useMemo(
    () =>
      applications.filter((a) => {
        const st = normalizeStatus(a.status);
        return st === "submitted" || st === "under review";
      }).length,
    [applications]
  );

  const closedCount = useMemo(
    () =>
      applications.filter((a) => {
        const st = normalizeStatus(a.status);
        return st === "withdrawn" || st === "rejected";
      }).length,
    [applications]
  );

  const filteredApps = useMemo(() => {
    return applications.filter((a) => {
      const tabMatch =
        activeTab === "All" ||
        normalizeStatus(a.status) === activeTab.toLowerCase();
      const q = searchQuery.trim().toLowerCase();
      const searchMatch =
        !q ||
        (a.opportunity?.title || "").toLowerCase().includes(q) ||
        (a.company_name || "").toLowerCase().includes(q);
      return tabMatch && searchMatch;
    });
  }, [applications, activeTab, searchQuery]);

  const spotlightApp = useMemo(
    () =>
      applications.find((a) => a.application_id === selectedAppId) ||
      applications[0] ||
      null,
    [applications, selectedAppId]
  );

  // FR-20: Withdraw submitted application prior to final decision
  const handleWithdraw = async (
    app: ApplicationItem,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    setErrorMsg(null);

    const { error } = await supabase
      .from("application")
      .update({
        status: "Withdrawn",
        updated_at: new Date().toISOString(),
      })
      .eq("application_id", app.application_id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setApplications((prev) =>
      prev.map((item) =>
        item.application_id === app.application_id
          ? { ...item, status: "Withdrawn" }
          : item
      )
    );
  };

  // Temporary Demo Helper simulating Employer Decision -> Accepted
  const handleDemoEmployerDecision = async (
    decision: "Under Review" | "Accepted" | "Rejected"
  ) => {
    if (!reviewingApp) return;
    setSubmittingAction(true);
    setErrorMsg(null);

    const defaultRemark =
      decision === "Accepted"
        ? "Application Accepted! Your opportunity track is now unlocked in the Milestone Tracker."
        : decision === "Under Review"
          ? "Your application is currently under review by our team."
          : "Thank you for applying. We have selected another candidate for this cohort.";

    const finalRemarks = remarksDraft.trim() || defaultRemark;

    try {
      const { error: updateErr } = await supabase
        .from("application")
        .update({
          status: decision,
          employer_remarks: finalRemarks,
          updated_at: new Date().toISOString(),
        })
        .eq("application_id", reviewingApp.application_id);

      if (updateErr) throw updateErr;

      // Unlock Accepted Opportunity in Milestone Tracker (career_goal with application_id)
      if (decision === "Accepted" && !reviewingApp.goal_id) {
        const newGoalId = `CG${Math.floor(100000 + Math.random() * 900000)}`;
        const oppTitle =
          reviewingApp.opportunity?.title || "Accepted Opportunity";
        const company = reviewingApp.company_name || "Partner Organization";

        const { error: goalErr } = await supabase.from("career_goal").insert([
          {
            goal_id: newGoalId,
            user_id: reviewingApp.student_id || primaryStudentId || "guest",
            application_id: reviewingApp.application_id,
            opportunity_id: reviewingApp.opportunity_id,
            parent_goal_id: null,
            title: `${oppTitle} (${company})`,
            target_role: oppTitle,
            target_date: reviewingApp.opportunity?.end_date || null,
            status: "active",
          },
        ]);

        if (goalErr) throw goalErr;
      }

      setReviewingApp(null);
      setRemarksDraft("");
      await loadApplications();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to update status."
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header matching Prototype */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Application Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Stay on top of every application, employer update, and accepted
            opportunity track.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/student/milestones"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <Flag className="h-4 w-4 text-slate-500" />
            View milestones
          </Link>
          <Link
            href="/student/opportunities"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#102B4E] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B1F38]"
          >
            <Briefcase className="h-4 w-4" />
            Browse Opportunities
          </Link>
        </div>
      </div>

      {/* In-App Banner when Accepted Applications exist */}
      {acceptedApps.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                {acceptedApps.length === 1
                  ? `Application Accepted: ${acceptedApps[0].opportunity?.title || "Opportunity"}`
                  : `You have ${acceptedApps.length} accepted opportunities!`}
              </p>
              <p className="mt-0.5 text-xs text-emerald-800">
                Your accepted opportunity is now unlocked in the Milestone
                Tracker.
              </p>
            </div>
          </div>

          <Link
            href="/student/milestones"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            Go to Milestone Tracker
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <strong>Database notice:</strong> {errorMsg}
        </div>
      )}

      {/* 4 KPI Summary Cards (Semantic Theme & Color) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Total Applications - Blue Theme */}
        <button
          type="button"
          onClick={() => setActiveTab("All")}
          className="group rounded-2xl border border-[#DCE5EE]/80 bg-gradient-to-br from-white/75 via-white to-white p-5 text-left shadow-2xs transition hover:border-[#B8CADB] hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#102B4E]/75">
              Total applications
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3F7FA] text-[#102B4E] transition group-hover:scale-105">
              <Send className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#102B4E]">
            {applications.length}
          </p>
          <p className="mt-1.5 text-xs font-medium text-[#102B4E]/80">
            All submitted opportunities
          </p>
        </button>

        {/* 2. Submitted / Under Review - Amber Theme */}
        <button
          type="button"
          onClick={() => setActiveTab("Submitted")}
          className="group rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/75 via-white to-white p-5 text-left shadow-2xs transition hover:border-amber-300 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-900/75">
              Submitted / Under review
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-600 transition group-hover:scale-105">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-amber-950">
            {underReviewCount}
          </p>
          <p className="mt-1.5 text-xs font-medium text-amber-700/80">
            Awaiting employer response
          </p>
        </button>

        {/* 3. Accepted Opportunities - Emerald Theme */}
        <button
          type="button"
          onClick={() => setActiveTab("Accepted")}
          className="group rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/80 via-white to-white p-5 text-left shadow-2xs transition hover:border-emerald-300 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-900/75">
              Accepted opportunities
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 transition group-hover:scale-105">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-emerald-950">
            {acceptedApps.length}
          </p>
          <p className="mt-1.5 text-xs font-semibold text-emerald-600">
            {acceptedApps.length > 0
              ? "Unlocked in Milestone Tracker"
              : "None accepted yet"}
          </p>
        </button>

        {/* 4. Withdrawn / Closed - Rose Theme */}
        <button
          type="button"
          onClick={() => setActiveTab("Withdrawn")}
          className="group rounded-2xl border border-rose-200/75 bg-gradient-to-br from-rose-50/65 via-white to-white p-5 text-left shadow-2xs transition hover:border-rose-300 hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-900/75">
              Withdrawn / Closed
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100/80 text-rose-600 transition group-hover:scale-105">
              <Undo2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-rose-950">
            {closedCount}
          </p>
          <p className="mt-1.5 text-xs font-medium text-rose-700/75">
            Withdrawn or unselected
          </p>
        </button>
      </div>

      {/* Main "Your applications" Table Container (Prototype Layout) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-base font-bold text-slate-900">
            Your applications
          </h2>
        </div>

        {/* Underline Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-5 border-b border-slate-200">
          {STATUS_TABS.map((tab) => {
            const count =
              tab === "All"
                ? applications.length
                : applications.filter(
                  (a) => normalizeStatus(a.status) === tab.toLowerCase()
                ).length;

            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`border-b-2 pb-3 text-xs font-semibold transition ${isActive
                  ? "border-[#102B4E] text-[#102B4E]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
              >
                {tab} ({count})
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by company or opportunity..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#102B4E] focus:outline-none"
            />
          </div>
        </div>

        {/* Table Content */}
        {loading ? (
          <div className="mt-5 space-y-2.5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : filteredApps.length === 0 ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-14 text-center">
            <Sparkles className="h-8 w-8 text-teal-500" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              No applications found
            </h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              {applications.length === 0
                ? "Click View Details and Apply Now on any listing in the Opportunity Hub to track your status here."
                : "No applications match your current filter or search query."}
            </p>
            <Link
              href="/student/opportunities"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#102B4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38]"
            >
              Explore Opportunity Hub
            </Link>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="rounded-l-lg px-4 py-3">Opportunity</th>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Applied</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="rounded-r-lg px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredApps.map((app) => {
                  const stKey = normalizeStatus(app.status);
                  const badge = STATUS_BADGE[stKey] || STATUS_BADGE.submitted;
                  const canWithdraw =
                    stKey === "submitted" || stKey === "under review";
                  const isSelected =
                    spotlightApp?.application_id === app.application_id;

                  return (
                    <tr
                      key={app.application_id}
                      onClick={() => setSelectedAppId(app.application_id)}
                      className={`cursor-pointer transition ${isSelected ? "bg-white/40" : "hover:bg-slate-50/80"
                        }`}
                    >
                      <td className="px-4 py-3.5 font-semibold text-slate-900">
                        <div>
                          {app.opportunity?.title ||
                            `Opportunity (${app.opportunity_id})`}
                        </div>
                        {app.opportunity?.opportunity_type && (
                          <span className="text-[11px] font-normal text-slate-400">
                            {app.opportunity.opportunity_type}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-slate-400" />
                          {app.company_name}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-slate-500">
                        {formatDate(app.applied_at)}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.style}`}
                        >
                          {badge.icon}
                          {badge.label}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-3">
                          {stKey === "accepted" && (
                            <Link
                              href={
                                app.goal_id
                                  ? `/student/milestones?goalId=${app.goal_id}`
                                  : "/student/milestones"
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:text-emerald-700"
                            >
                              Open milestones
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          )}

                          {canWithdraw && (
                            <>
                              <button
                                onClick={(e) => handleWithdraw(app, e)}
                                className="font-medium text-rose-600 hover:text-rose-700"
                              >
                                Withdraw
                              </button>

                              {/* Temporary Demo Helper (Remove when Employer Portal is merged) */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReviewingApp(app);
                                  setRemarksDraft("");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                              >
                                <UserCheck className="h-3 w-3 text-[#102B4E]" />
                                Demo: Approve
                              </button>
                            </>
                          )}

                          {!canWithdraw && stKey !== "accepted" && (
                            <span className="text-slate-400">View details →</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Full-Width Selected Application Timeline & Role Snapshot */}
      {spotlightApp && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          {/* Top Bar: Selected Opportunity Header & Contextual Actions */}
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {spotlightApp.company_name} ·{" "}
                  {spotlightApp.opportunity?.title ||
                    `Opportunity (${spotlightApp.opportunity_id})`}
                </h3>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-500">
                  #{spotlightApp.application_id}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Click any row in the table above to inspect its timeline,
                feedback, and role schedule.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href={`/student/opportunities/${spotlightApp.opportunity_id}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                View Listing
                <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
              </Link>

              {normalizeStatus(spotlightApp.status) === "accepted" && (
                <Link
                  href={
                    spotlightApp.goal_id
                      ? `/student/milestones?goalId=${spotlightApp.goal_id}`
                      : "/student/milestones"
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700"
                >
                  Open Milestone Roadmap
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}

              {(normalizeStatus(spotlightApp.status) === "submitted" ||
                normalizeStatus(spotlightApp.status) === "under review") && (
                  <button
                    type="button"
                    onClick={(e) => handleWithdraw(spotlightApp, e)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Withdraw Application
                  </button>
                )}
            </div>
          </div>

          {/* Inner Split: Timeline & Remarks (Left) + Role Snapshot (Right) */}
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left 7 Cols: Progression Timeline & Full-Length Employer Remarks */}
            <div className="flex flex-col justify-between space-y-4 lg:col-span-7">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Application Progression
                </span>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-lg bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700">
                    Submitted · {formatDate(spotlightApp.applied_at)}
                  </span>
                  <span className="text-slate-300">→</span>
                  <span
                    className={`rounded-lg px-3 py-1.5 font-semibold ${normalizeStatus(spotlightApp.status) !== "submitted"
                        ? "bg-white text-[#102B4E]"
                        : "bg-slate-100 text-slate-400"
                      }`}
                  >
                    Under Review
                  </span>
                  <span className="text-slate-300">→</span>
                  <span
                    className={`rounded-lg px-3 py-1.5 font-semibold ${normalizeStatus(spotlightApp.status) === "accepted"
                        ? "bg-emerald-100 text-emerald-800"
                        : normalizeStatus(spotlightApp.status) === "rejected"
                          ? "bg-rose-50 text-rose-700"
                          : normalizeStatus(spotlightApp.status) === "withdrawn"
                            ? "bg-slate-200 text-slate-600"
                            : "bg-slate-100 text-slate-400"
                      }`}
                  >
                    {STATUS_BADGE[normalizeStatus(spotlightApp.status)]
                      ?.label || spotlightApp.status}
                  </span>
                </div>
              </div>

              <div
                className={`rounded-xl border p-3.5 text-xs leading-relaxed ${normalizeStatus(spotlightApp.status) === "accepted"
                    ? "border-emerald-200/80 bg-emerald-50/50 text-emerald-950"
                    : normalizeStatus(spotlightApp.status) === "rejected"
                      ? "border-rose-200/80 bg-rose-50/50 text-rose-950"
                      : "border-slate-200/80 bg-slate-50/70 text-slate-600"
                  }`}
              >
                <span className="font-semibold">Employer Remarks: </span>
                {spotlightApp.employer_remarks
                  ? spotlightApp.employer_remarks
                  : "No remarks posted yet. Updates from the employer will appear here once reviewed."}
              </div>
            </div>

            {/* Right 5 Cols: Role & Schedule Snapshot */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 lg:col-span-5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Role & Schedule Snapshot
              </span>

              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                <div>
                  <dt className="flex items-center gap-1 text-slate-400">
                    <Laptop className="h-3.5 w-3.5" />
                    Arrangement
                  </dt>
                  <dd className="mt-0.5 font-semibold capitalize text-slate-800">
                    {spotlightApp.opportunity?.arrangement || "Not specified"}
                  </dd>
                </div>

                <div>
                  <dt className="flex items-center gap-1 text-slate-400">
                    <MapPin className="h-3.5 w-3.5" />
                    Location
                  </dt>
                  <dd className="mt-0.5 font-semibold text-slate-800">
                    {spotlightApp.opportunity?.location || "Not specified"}
                  </dd>
                </div>

                <div>
                  <dt className="flex items-center gap-1 text-slate-400">
                    <Calendar className="h-3.5 w-3.5" />
                    Program Timeline
                  </dt>
                  <dd className="mt-0.5 font-semibold text-slate-800">
                    {spotlightApp.opportunity?.start_date
                      ? `${formatDate(spotlightApp.opportunity.start_date)} → ${formatDate(spotlightApp.opportunity.end_date)}`
                      : spotlightApp.opportunity?.end_date
                        ? `Ends ${formatDate(spotlightApp.opportunity.end_date)}`
                        : "Flexible"}
                  </dd>
                </div>

                <div>
                  <dt className="flex items-center gap-1 text-slate-400">
                    <Banknote className="h-3.5 w-3.5" />
                    Compensation
                  </dt>
                  <dd className="mt-0.5 font-semibold text-slate-800">
                    {spotlightApp.opportunity?.compensation || "Unpaid / Credit"}
                  </dd>
                </div>

                {spotlightApp.opportunity?.application_deadline && (
                  <div className="col-span-2 border-t border-slate-200/70 pt-2">
                    <dt className="text-slate-400">Application Deadline</dt>
                    <dd className="mt-0.5 font-semibold text-slate-800">
                      {formatDate(
                        spotlightApp.opportunity.application_deadline
                      )}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* Temporary Demo Modal for Employer Review */}
      {reviewingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              Demo: Employer Decision
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Simulating employer decision for{" "}
              <strong className="text-slate-800">
                {reviewingApp.opportunity?.title}
              </strong>
              . Accepting unlocks it in the Milestone Tracker.
            </p>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700">
                Employer Confirmation / Remarks
              </label>
              <textarea
                rows={3}
                placeholder="e.g., Welcome aboard! Your opportunity track is now active."
                value={remarksDraft}
                onChange={(e) => setRemarksDraft(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
              />
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewingApp(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingAction}
                onClick={() => handleDemoEmployerDecision("Under Review")}
                className="rounded-xl bg-[#102B4E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38] disabled:opacity-50"
              >
                Under Review
              </button>
              <button
                type="button"
                disabled={submittingAction}
                onClick={() => handleDemoEmployerDecision("Rejected")}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={submittingAction}
                onClick={() => handleDemoEmployerDecision("Accepted")}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {submittingAction ? "Saving..." : "Accept & Unlock"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
