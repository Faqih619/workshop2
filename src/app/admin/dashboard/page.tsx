"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Users,
  BriefcaseBusiness,
  Database,
  ShieldCheck,
  ArrowRight,
  Clock,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveAdminSession } from "@/lib/session";

type UserRow = {
  user_id: string;
  email: string;
  role: string | null;
  account_status: string | null;
  created_at: string;
};

type OpportunityRow = {
  opportunity_id: string;
  title: string;
  opportunity_type: string | null;
  status: string | null;
  created_at: string;
  organizer_id: string;
};

type ProfileRow = {
  user_id: string;
  full_name: string | null;
  company_name: string | null;
};

const formatDate = (date: string) => {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const opportunityBadge = (status: string | null) => {
  switch (status) {
    case "open":
      return { label: "Published", cls: "bg-emerald-50 text-emerald-700" };
    case "draft":
      return { label: "Draft", cls: "bg-amber-50 text-amber-700" };
    case "closed":
      return { label: "Closed", cls: "bg-slate-100 text-slate-600" };
    default:
      return { label: status ?? "Unknown", cls: "bg-slate-100 text-slate-600" };
  }
};

export default function AdminDashboard() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityRow[]>([]);
  const [profiles, setProfiles] = useState<Map<string, ProfileRow>>(new Map());
  const [skillCount, setSkillCount] = useState(0);
  const [activeCategoryCount, setActiveCategoryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadDashboard = async () => {
      try {
        const admin = await resolveAdminSession();
        if (!admin) {
          if (!cancelled) {
            setErrorMessage("Please sign in with an administrator account to access this dashboard.");
            setLoading(false);
          }
          return;
        }

        const [usersRes, profilesRes, oppsRes, skillsRes, categoriesRes] = await Promise.all([
          supabase
            .from("users")
            .select("user_id, email, role, account_status, created_at")
            .order("created_at", { ascending: false }),
          supabase.from("profile").select("user_id, full_name, company_name"),
          supabase
            .from("opportunity")
            .select("opportunity_id, title, opportunity_type, status, created_at, organizer_id")
            .order("created_at", { ascending: false }),
          supabase.from("skill").select("skill_id", { count: "exact", head: true }),
          supabase
            .from("opportunity_category")
            .select("category_id", { count: "exact", head: true })
            .eq("is_active", true),
        ]);

        if (cancelled) return;

        if (usersRes.error) throw usersRes.error;
        if (oppsRes.error) throw oppsRes.error;

        setUsers((usersRes.data ?? []) as UserRow[]);
        setOpportunities((oppsRes.data ?? []) as OpportunityRow[]);
        setProfiles(
          new Map(((profilesRes.data ?? []) as ProfileRow[]).map((p) => [p.user_id, p]))
        );
        setSkillCount(skillsRes.count ?? 0);
        setActiveCategoryCount(categoriesRes.count ?? 0);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load admin dashboard data."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const students = users.filter((u) => u.role === "student").length;
    const employers = users.filter((u) => u.role === "employer").length;
    const pendingEmployers = users.filter(
      (u) => u.role === "employer" && u.account_status === "pending"
    );
    const activeOpportunities = opportunities.filter((o) => o.status === "open").length;

    return {
      totalUsers: users.length,
      students,
      employers,
      pendingEmployers,
      activeOpportunities,
      totalOpportunities: opportunities.length,
      totalMasterData: skillCount + activeCategoryCount,
    };
  }, [users, opportunities, skillCount, activeCategoryCount]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <p className="text-sm text-slate-500">Admin / Dashboard</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Central oversight for user accounts, opportunity moderation, and platform master data.
        </p>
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
            <p className="text-sm font-medium text-slate-500">Pending Employers</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : stats.pendingEmployers.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Awaiting verification</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Users</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#102B4E]">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : stats.totalUsers}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.students} students · {stats.employers} employers
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Active Opportunities</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <BriefcaseBusiness className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : stats.activeOpportunities}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.totalOpportunities} total listings
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Master Data Records</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Database className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : stats.totalMasterData}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {skillCount} skills · {activeCategoryCount} categories
          </p>
        </div>
      </div>

      {/* Live Queues */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pending Employers Queue */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pending Employer Approvals
              </h2>
              <p className="text-xs text-slate-500">Employers awaiting account verification</p>
            </div>
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#102B4E] hover:underline"
            >
              Manage Users <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-400">Loading...</p>
          ) : stats.pendingEmployers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No employer accounts waiting for approval.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.pendingEmployers.slice(0, 5).map((emp) => {
                const prof = profiles.get(emp.user_id);
                return (
                  <li key={emp.user_id} className="flex items-center justify-between py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {prof?.company_name || prof?.full_name || emp.email}
                      </p>
                      <p className="truncate text-xs text-slate-500">{emp.email}</p>
                    </div>
                    <div className="ml-3 flex shrink-0 items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                        <Clock className="h-3 w-3" /> Pending
                      </span>
                      <Link
                        href="/admin/users"
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Review
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Recent Opportunities */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Recent Opportunities</h2>
              <p className="text-xs text-slate-500">Latest listings posted across employers</p>
            </div>
            <Link
              href="/admin/opportunities"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#102B4E] hover:underline"
            >
              Moderate All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-400">Loading...</p>
          ) : opportunities.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No opportunities posted yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {opportunities.slice(0, 5).map((opp) => {
                const prof = profiles.get(opp.organizer_id);
                const badge = opportunityBadge(opp.status);
                return (
                  <li key={opp.opportunity_id} className="flex items-center justify-between py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{opp.title}</p>
                      <p className="truncate text-xs text-slate-500">
                        {prof?.company_name || "Unknown Company"} · {formatDate(opp.created_at)}
                      </p>
                    </div>
                    <span
                      className={`ml-3 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
