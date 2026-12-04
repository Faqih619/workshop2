import Link from "next/link";
import { Users, BriefcaseBusiness, Database, ShieldCheck } from "lucide-react";

export default function AdminDashboard() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <p className="text-sm text-slate-500">Admin / Dashboard</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Central oversight for user accounts, opportunity moderation, and platform master data.
        </p>
      </div>

      {/* KPI Placeholders (FR-41, FR-42, FR-43) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Pending Employers</p>
            <ShieldCheck className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">—</p>
          <p className="mt-1 text-xs text-slate-400">Module 1 · FR-05 / FR-41</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Users</p>
            <Users className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">—</p>
          <p className="mt-1 text-xs text-slate-400">Module 1 · FR-41</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Active Opportunities</p>
            <BriefcaseBusiness className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">—</p>
          <p className="mt-1 text-xs text-slate-400">Module 2 · FR-42</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Master Data Records</p>
            <Database className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">—</p>
          <p className="mt-1 text-xs text-slate-400">Module 1 &amp; 2 · FR-43</p>
        </div>
      </div>

      {/* Module Workspace Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Link
          href="/admin/users"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300"
        >
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
            Module 1
          </span>
          <h2 className="mt-3 text-lg font-semibold text-slate-900">User Management</h2>
          <p className="mt-1 text-sm text-slate-500">
            Approve or reject employer accounts, inspect user details, and deactivate accounts.
          </p>
        </Link>

        <Link
          href="/admin/opportunities"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300"
        >
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            Module 2
          </span>
          <h2 className="mt-3 text-lg font-semibold text-slate-900">Opportunity Moderation</h2>
          <p className="mt-1 text-sm text-slate-500">
            Review posted opportunities across employers and remove invalid or policy-violating listings.
          </p>
        </Link>

        <Link
          href="/admin/master-data"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300"
        >
          <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            Module 1 &amp; 2
          </span>
          <h2 className="mt-3 text-lg font-semibold text-slate-900">Master Data</h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage platform-wide Skills Tags (Module 1) and Opportunity Categories (Module 2).
          </p>
        </Link>
      </div>
    </div>
  );
}
