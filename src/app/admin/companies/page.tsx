"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  ExternalLink,
  RotateCcw,
  KeyRound,
  ArrowRight,
  X,
} from "lucide-react";
import {
  loadB2BState,
  approveMockCompany,
  rejectMockCompany,
  resetB2BState,
  type MockCompany,
  type CompanyStatus,
} from "@/lib/mock-b2b-store";

type TabKey = "all" | CompanyStatus;

const statusStyles: Record<CompanyStatus, { label: string; cls: string }> = {
  pending: { label: "Pending Verification", cls: "bg-amber-50 text-amber-700" },
  approved: { label: "Approved", cls: "bg-emerald-50 text-emerald-700" },
  rejected: { label: "Rejected", cls: "bg-red-50 text-red-700" },
};

const isFreeEmail = (email: string) =>
  /@(gmail|yahoo|hotmail|outlook|icloud)\./i.test(email);

export default function AdminCompaniesPrototypePage() {
  const [companies, setCompanies] = useState<MockCompany[]>([]);
  const [tab, setTab] = useState<TabKey>("all");
  const [selected, setSelected] = useState<MockCompany | null>(null);
  const [newlyApproved, setNewlyApproved] = useState<MockCompany | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCompanies(loadB2BState().companies);
  }, []);

  const counts = useMemo(
    () => ({
      all: companies.length,
      pending: companies.filter((c) => c.status === "pending").length,
      approved: companies.filter((c) => c.status === "approved").length,
      rejected: companies.filter((c) => c.status === "rejected").length,
    }),
    [companies]
  );

  const filtered = useMemo(
    () => (tab === "all" ? companies : companies.filter((c) => c.status === tab)),
    [companies, tab]
  );

  const handleApprove = (companyId: string) => {
    const { state, company } = approveMockCompany(companyId);
    setCompanies(state.companies);
    if (company) {
      setNewlyApproved(company);
      setSelected(company);
    }
  };

  const handleReject = (companyId: string) => {
    const state = rejectMockCompany(companyId);
    setCompanies(state.companies);
    setSelected((prev) =>
      prev && prev.company_id === companyId ? { ...prev, status: "rejected" } : prev
    );
  };

  const handleCopyCredentials = (company: MockCompany) => {
    const text = `SkillBridge AI HR Account (${company.company_name})\nEmail: ${company.hr_email}\nTemporary Password: ${company.hr_temp_password}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    const fresh = resetB2BState();
    setCompanies(fresh.companies);
    setSelected(null);
    setNewlyApproved(null);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* Prototype Banner */}
      <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-amber-900">
          <strong>Interactive B2B Prototype (Mock Data):</strong> Changes save in browser
          localStorage—production Supabase is untouched.
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/register-company"
            className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            + Company Form
          </Link>
          <Link
            href="/hr/dashboard"
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            HR Portal <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Demo
          </button>
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Company Onboarding &amp; Approvals</h1>
        <p className="mt-1 text-sm text-slate-500">
          Verify registered companies by SSM number and provision their Company HR administrator account.
        </p>
      </div>

      {/* Newly Generated HR Credentials Callout */}
      {newlyApproved && newlyApproved.hr_email && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                <KeyRound className="h-4 w-4" />
                Company Approved — HR Credentials Generated for {newlyApproved.company_name}
              </p>
              <p className="text-xs text-emerald-800">
                HR Email:{" "}
                <code className="rounded bg-white px-2 py-0.5 font-semibold text-slate-900">
                  {newlyApproved.hr_email}
                </code>{" "}
                · Default Password:{" "}
                <code className="rounded bg-white px-2 py-0.5 font-semibold text-slate-900">
                  {newlyApproved.hr_temp_password}
                </code>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyCredentials(newlyApproved)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied!" : "Copy Credentials"}
              </button>
              <Link
                href={`/hr/dashboard?companyId=${newlyApproved.company_id}`}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                Preview HR Portal <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Table Section */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 pt-5">
          <div className="flex flex-wrap gap-6">
            {(
              [
                { key: "all", label: "All Companies", count: counts.all },
                { key: "pending", label: "Pending Verification", count: counts.pending },
                { key: "approved", label: "Approved", count: counts.approved },
                { key: "rejected", label: "Rejected", count: counts.rejected },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`border-b-2 pb-3 text-sm font-medium transition cursor-pointer ${
                  tab === t.key
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto px-5 py-3">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-3">Company</th>
                <th className="px-3 py-3">SSM Number</th>
                <th className="px-3 py-3">HR Representative</th>
                <th className="px-3 py-3">Provisioned HR Login</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((comp) => {
                const meta = statusStyles[comp.status];
                return (
                  <tr key={comp.company_id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-4">
                      <p className="text-sm font-semibold text-slate-900">{comp.company_name}</p>
                      <p className="text-xs text-slate-500">
                        {comp.company_id} · {comp.industry}
                      </p>
                    </td>
                    <td className="px-3 py-4 font-mono text-xs text-slate-700">
                      {comp.ssm_number}
                    </td>
                    <td className="px-3 py-4">
                      <p className="text-sm text-slate-800">{comp.contact_name}</p>
                      <p className="text-xs text-slate-500">{comp.contact_email}</p>
                    </td>
                    <td className="px-3 py-4 text-xs">
                      {comp.hr_email ? (
                        <span className="rounded bg-blue-50 px-2 py-1 font-mono font-medium text-blue-700">
                          {comp.hr_email}
                        </span>
                      ) : (
                        <span className="text-slate-400">Not provisioned yet</span>
                      )}
                    </td>
                    <td className="px-3 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.cls}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {comp.status === "pending" && (
                          <button
                            type="button"
                            onClick={() => handleApprove(comp.company_id)}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            Approve &amp; Issue HR
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelected(comp)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Inspect
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Inspect Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setSelected(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{selected.company_name}</h2>
                  <p className="text-xs text-slate-500">{selected.company_id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Verification Evidence
                </p>
                <p><strong>SSM Reg. No.:</strong> {selected.ssm_number}</p>
                <p><strong>Industry:</strong> {selected.industry}</p>
                <p className="flex items-center gap-1.5">
                  <strong>Website:</strong>
                  <a
                    href={selected.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                  >
                    {selected.website} <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </p>
                <p>
                  <strong>Email Domain Check:</strong>{" "}
                  {isFreeEmail(selected.contact_email) ? (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                      Personal Email Domain (Verify Carefully)
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      Corporate Domain Verified
                    </span>
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Representative Contact
                </p>
                <p><strong>Name:</strong> {selected.contact_name}</p>
                <p><strong>Email:</strong> {selected.contact_email}</p>
                <p><strong>Phone:</strong> {selected.contact_phone}</p>
              </div>

              {selected.hr_email && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    Provisioned HR Admin Account
                  </p>
                  <p className="font-mono text-xs"><strong>Email:</strong> {selected.hr_email}</p>
                  <p className="font-mono text-xs">
                    <strong>Default Password:</strong> {selected.hr_temp_password}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
              {selected.status === "pending" && (
                <>
                  <button
                    type="button"
                    onClick={() => handleReject(selected.company_id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <XCircle className="h-4 w-4" /> Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApprove(selected.company_id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Approve &amp; Generate HR
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
