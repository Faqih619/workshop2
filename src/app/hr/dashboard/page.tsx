"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Archive,
  BriefcaseBusiness,
  UserCheck,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveHrSession } from "@/lib/session";

type CompanyInfo = {
  company_id: string;
  company_name: string;
  ssm_number: string;
  hr_email: string | null;
};

type StaffSummary = {
  user_id: string;
  full_name: string | null;
  staff_no: string | null;
  job_title: string | null;
  role: string;
  account_status: string;
};

type OppSummary = {
  opportunity_id: string;
  title: string;
  status: string | null;
  organizer_id: string;
  poster_name: string;
  applicant_count: number;
};

export default function HrDashboardPage() {
  const [company, setCompany] = useState<CompanyInfo | null>(null);
  const [staff, setStaff] = useState<StaffSummary[]>([]);
  const [opportunities, setOpportunities] = useState<OppSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadDashboard = async () => {
      try {
        const hr = await resolveHrSession();
        if (!hr) {
          if (!cancelled) {
            setErrorMessage("Please sign in with a Company HR account to view this dashboard.");
            setLoading(false);
          }
          return;
        }

        const { data: hrProfile, error: profErr } = await supabase
          .from("profile")
          .select("company_id")
          .eq("user_id", hr.user_id)
          .maybeSingle();

        if (profErr || !hrProfile?.company_id) {
          throw new Error("No company is linked to your HR account yet.");
        }

        const companyId = hrProfile.company_id;

        const [compRes, teamProfilesRes] = await Promise.all([
          supabase
            .from("company")
            .select("company_id, company_name, ssm_number, hr_email")
            .eq("company_id", companyId)
            .single(),
          supabase
            .from("profile")
            .select("user_id, full_name, staff_no, job_title")
            .eq("company_id", companyId),
        ]);

        if (cancelled) return;
        if (compRes.error) throw compRes.error;
        setCompany(compRes.data as CompanyInfo);

        const teamProfiles = teamProfilesRes.data ?? [];
        const userIds = teamProfiles.map((p) => p.user_id);

        if (userIds.length === 0) {
          setStaff([]);
          setOpportunities([]);
          setLoading(false);
          return;
        }

        const [usersRes, oppsRes] = await Promise.all([
          supabase
            .from("users")
            .select("user_id, role, account_status")
            .in("user_id", userIds),
          supabase
            .from("opportunity")
            .select("opportunity_id, title, status, organizer_id")
            .in("organizer_id", userIds)
            .order("created_at", { ascending: false }),
        ]);

        if (cancelled) return;

        const userMap = new Map(
          (usersRes.data ?? []).map((u) => [u.user_id, u])
        );
        const nameMap = new Map(
          teamProfiles.map((p) => [p.user_id, p.full_name || "Recruiter"])
        );

        const staffList: StaffSummary[] = teamProfiles.map((p) => {
          const u = userMap.get(p.user_id);
          return {
            user_id: p.user_id,
            full_name: p.full_name,
            staff_no: p.staff_no,
            job_title: p.job_title,
            role: u?.role ?? "employer",
            account_status: u?.account_status ?? "active",
          };
        });
        setStaff(staffList);

        const oppRows = oppsRes.data ?? [];
        const oppIds = oppRows.map((o) => o.opportunity_id);
        const appCounts = new Map<string, number>();

        if (oppIds.length > 0) {
          const { data: apps } = await supabase
            .from("application")
            .select("opportunity_id")
            .in("opportunity_id", oppIds);

          for (const a of apps ?? []) {
            appCounts.set(a.opportunity_id, (appCounts.get(a.opportunity_id) ?? 0) + 1);
          }
        }

        if (cancelled) return;

        setOpportunities(
          oppRows.map((o) => ({
            opportunity_id: o.opportunity_id,
            title: o.title,
            status: o.status,
            organizer_id: o.organizer_id,
            poster_name: nameMap.get(o.organizer_id) ?? "Recruiter",
            applicant_count: appCounts.get(o.opportunity_id) ?? 0,
          }))
        );
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load HR dashboard."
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

  const activeRecruitersList = staff.filter(
    (s) => s.role === "employer" && s.account_status === "active"
  );
  const openOpps = opportunities.filter((o) => o.status === "open").length;
  const closedOpps = opportunities.filter((o) => o.status === "closed").length;
  const totalApplicants = opportunities.reduce((sum, o) => sum + o.applicant_count, 0);
  const oppCountByRecruiter = opportunities.reduce<Record<string, number>>((acc, o) => {
    acc[o.organizer_id] = (acc[o.organizer_id] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {company ? `${company.company_name} — HR Dashboard` : "HR Dashboard"}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your company&apos;s recruiters, monitor staff activity, and oversee posted opportunities.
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
            <p className="text-sm font-medium text-slate-500">Active Recruiters</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#102B4E]">
              <UserCheck className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : activeRecruitersList.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">{staff.length} total team accounts</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Active Opportunities</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <BriefcaseBusiness className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : openOpps}
          </p>
          <p className="mt-1 text-xs text-slate-500">{opportunities.length} posted by your team</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Applicants</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : totalApplicants}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across company opportunities</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Closed Opportunities</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Archive className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : closedOpps}
          </p>
          <p className="mt-1 text-xs text-slate-500">Completed or archived listings</p>
        </div>
      </div>

      {/* Overview Panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Company Recruiters</h2>
              <p className="text-xs text-slate-500">Active hiring staff under your organization</p>
            </div>
            <Link
              href="/hr/team"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#102B4E] hover:underline"
            >
              Manage Team <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-400">Loading...</p>
          ) : activeRecruitersList.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No active recruiters yet. Add your first recruiter in Team Management.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activeRecruitersList.slice(0, 5).map((s) => (
                <li key={s.user_id} className="flex items-center justify-between py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {s.full_name || "Recruiter"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {s.job_title || "Recruiter"} · Staff ID:{" "}
                      <span className="font-mono">{s.staff_no || "—"}</span>
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[#102B4E]">
                    {oppCountByRecruiter[s.user_id] ?? 0} listings
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Team Opportunities Oversight
              </h2>
              <p className="text-xs text-slate-500">
                Listings published by your company&apos;s recruiters
              </p>
            </div>
            <Link
              href="/hr/opportunities"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#102B4E] hover:underline"
            >
              Inspect All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-400">Loading...</p>
          ) : opportunities.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Your recruiters have not posted any opportunities yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {opportunities.slice(0, 5).map((opp) => (
                <li key={opp.opportunity_id} className="flex items-center justify-between py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{opp.title}</p>
                    <p className="text-xs text-slate-500">
                      Posted by {opp.poster_name} · {opp.applicant_count} applicants
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      opp.status === "open"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {opp.status === "open" ? "Published" : opp.status ?? "Closed"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {company && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 text-xs text-slate-600">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Verified SSM: <strong className="font-mono">{company.ssm_number}</strong>
            {company.hr_email ? (
              <>
                {" "}
                · HR Login: <strong className="font-mono">{company.hr_email}</strong>
              </>
            ) : null}
          </span>
          <Link href="/hr/profile" className="font-semibold text-[#102B4E] hover:underline">
            Edit Company Profile →
          </Link>
        </div>
      )}
    </div>
  );
}
