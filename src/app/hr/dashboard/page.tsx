"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Users,
  Clock,
  BriefcaseBusiness,
  UserCheck,
  ArrowRight,
  Building2,
  ShieldCheck,
} from "lucide-react";
import { loadB2BState, type MockB2BState } from "@/lib/mock-b2b-store";

export default function HrDashboardPage() {
  const [state, setState] = useState<MockB2BState>({
    companies: [],
    staff: [],
    opportunities: [],
  });
  const [selectedCompanyId, setSelectedCompanyId] = useState("");

  useEffect(() => {
    const loaded = loadB2BState();
    setState(loaded);
    const paramId = new URLSearchParams(window.location.search).get("companyId");
    const approved = loaded.companies.filter((c) => c.status === "approved");
    if (paramId && approved.some((c) => c.company_id === paramId)) {
      setSelectedCompanyId(paramId);
    } else if (approved.length > 0) {
      setSelectedCompanyId(approved[0].company_id);
    }
  }, []);

  const approvedCompanies = useMemo(
    () => state.companies.filter((c) => c.status === "approved"),
    [state.companies]
  );

  const activeCompany = useMemo(
    () => approvedCompanies.find((c) => c.company_id === selectedCompanyId) ?? null,
    [approvedCompanies, selectedCompanyId]
  );

  const companyStaff = useMemo(
    () => state.staff.filter((s) => s.company_id === selectedCompanyId),
    [state.staff, selectedCompanyId]
  );

  const companyOpps = useMemo(
    () => state.opportunities.filter((o) => o.company_id === selectedCompanyId),
    [state.opportunities, selectedCompanyId]
  );

  const pendingStaff = companyStaff.filter((s) => s.status === "pending");
  const activeRecruiters = companyStaff.filter(
    (s) => s.role === "recruiter" && s.status === "active"
  ).length;
  const openOpps = companyOpps.filter((o) => o.status === "open").length;
  const totalApplicants = companyOpps.reduce((sum, o) => sum + o.applicants_count, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-amber-900">
          <strong>Company HR Prototype (Mock Data):</strong> Dedicated HR cockpit—zero recruiter
          clutter, Supabase untouched.
        </p>
        <Link
          href="/admin/companies"
          className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
        >
          ← Switch to Platform Admin
        </Link>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {activeCompany ? `${activeCompany.company_name} — HR Dashboard` : "HR Dashboard"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Verify company recruiters, monitor staff activity, and oversee posted opportunities.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-slate-500" />
          <select
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-blue-500"
          >
            {approvedCompanies.map((c) => (
              <option key={c.company_id} value={c.company_id}>
                {c.company_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Active Recruiters</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <UserCheck className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{activeRecruiters}</p>
          <p className="mt-1 text-xs text-slate-500">{companyStaff.length} total team accounts</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Pending Staff Checks</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{pendingStaff.length}</p>
          <p className="mt-1 text-xs text-slate-500">Awaiting Staff ID verification</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Active Opportunities</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <BriefcaseBusiness className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{openOpps}</p>
          <p className="mt-1 text-xs text-slate-500">{companyOpps.length} posted by your team</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Applicants</p>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{totalApplicants}</p>
          <p className="mt-1 text-xs text-slate-500">Across company opportunities</p>
        </div>
      </div>

      {/* Overview Panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Pending Staff Verification</h2>
              <p className="text-xs text-slate-500">Confirm Staff IDs before granting posting access</p>
            </div>
            <Link
              href={`/hr/team?companyId=${selectedCompanyId}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              Manage Team <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pendingStaff.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No pending recruiter requests for this company.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingStaff.map((s) => (
                <li key={s.staff_member_id} className="flex items-center justify-between py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{s.full_name}</p>
                    <p className="text-xs text-slate-500">
                      {s.job_title} · Staff ID: <span className="font-mono">{s.staff_no}</span>
                    </p>
                  </div>
                  <Link
                    href={`/hr/team?companyId=${selectedCompanyId}`}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Verify
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Team Opportunities Oversight</h2>
              <p className="text-xs text-slate-500">Listings published by your company&apos;s recruiters</p>
            </div>
            <Link
              href={`/hr/opportunities?companyId=${selectedCompanyId}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              Inspect All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {companyOpps.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Your recruiters have not posted any opportunities yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {companyOpps.map((opp) => (
                <li key={opp.opportunity_id} className="flex items-center justify-between py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{opp.title}</p>
                    <p className="text-xs text-slate-500">
                      Posted by {opp.posted_by_name} ({opp.posted_by_staff_no}) · {opp.applicants_count} applicants
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      opp.status === "open"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {opp.status === "open" ? "Published" : "Closed"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {activeCompany && (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4 text-xs text-slate-600">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Verified SSM: <strong className="font-mono">{activeCompany.ssm_number}</strong> · HR
            Login: <strong className="font-mono">{activeCompany.hr_email}</strong>
          </span>
          <Link href="/hr/profile" className="font-semibold text-blue-600 hover:underline">
            Edit Company Profile →
          </Link>
        </div>
      )}
    </div>
  );
}
