"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  ExternalLink,
  KeyRound,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveAdminSession } from "@/lib/session";

type CompanyStatus = "pending" | "approved" | "rejected";
type TabKey = "all" | CompanyStatus;

type CompanyRecord = {
  company_id: string;
  company_name: string;
  ssm_number: string;
  industry: string | null;
  website: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  verification_status: CompanyStatus;
  hr_email: string | null;
  created_at: string;
};

type IssuedCredentials = {
  company_name: string;
  hr_email: string;
  temp_password: string;
};

const statusStyles: Record<CompanyStatus, { label: string; cls: string }> = {
  pending: { label: "Pending Verification", cls: "bg-amber-50 text-amber-700" },
  approved: { label: "Approved", cls: "bg-emerald-50 text-emerald-700" },
  rejected: { label: "Rejected", cls: "bg-red-50 text-red-700" },
};

const isFreeEmail = (email: string | null) =>
  email ? /@(gmail|yahoo|hotmail|outlook|icloud)\./i.test(email) : false;

export default function AdminCompaniesPage() {
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [tab, setTab] = useState<TabKey>("all");
  const [selected, setSelected] = useState<CompanyRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedCredentials | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadCompanies = async () => {
      try {
        const admin = await resolveAdminSession();
        if (!admin) {
          if (!cancelled) {
            setErrorMessage("Please sign in with an administrator account to manage companies.");
            setLoading(false);
          }
          return;
        }

        const { data, error } = await supabase
          .from("company")
          .select("*")
          .order("created_at", { ascending: false });

        if (cancelled) return;
        if (error) throw error;
        setCompanies((data ?? []) as CompanyRecord[]);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load companies."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadCompanies();
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(
    () => ({
      all: companies.length,
      pending: companies.filter((c) => c.verification_status === "pending").length,
      approved: companies.filter((c) => c.verification_status === "approved").length,
      rejected: companies.filter((c) => c.verification_status === "rejected").length,
    }),
    [companies]
  );

  const filtered = useMemo(
    () =>
      tab === "all"
        ? companies
        : companies.filter((c) => c.verification_status === tab),
    [companies, tab]
  );

  const handleApprove = async (comp: CompanyRecord) => {
    const confirmed = window.confirm(
      `Approve "${comp.company_name}" and generate their Company HR admin account?`
    );
    if (!confirmed) return;

    setBusyId(comp.company_id);
    setErrorMessage("");
    setIssued(null);

    try {
      const res = await fetch("/api/admin/approve-company", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: comp.company_id }),
      });

      const payload = (await res.json()) as {
        company?: CompanyRecord;
        hr_email?: string;
        temp_password?: string;
        error?: string;
      };

      if (!res.ok || !payload.company) {
        throw new Error(payload.error || "Failed to approve company.");
      }

      setCompanies((prev) =>
        prev.map((c) => (c.company_id === comp.company_id ? payload.company! : c))
      );
      setSelected(payload.company);

      if (payload.hr_email && payload.temp_password) {
        setIssued({
          company_name: payload.company.company_name,
          hr_email: payload.hr_email,
          temp_password: payload.temp_password,
        });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (comp: CompanyRecord) => {
    const confirmed = window.confirm(`Reject "${comp.company_name}"?`);
    if (!confirmed) return;

    setBusyId(comp.company_id);
    setErrorMessage("");

    const { error } = await supabase
      .from("company")
      .update({ verification_status: "rejected" })
      .eq("company_id", comp.company_id);

    if (error) {
      setErrorMessage(`Unable to reject company: ${error.message}`);
    } else {
      setCompanies((prev) =>
        prev.map((c) =>
          c.company_id === comp.company_id
            ? { ...c, verification_status: "rejected" }
            : c
        )
      );
      setSelected((prev) =>
        prev && prev.company_id === comp.company_id
          ? { ...prev, verification_status: "rejected" }
          : prev
      );
    }

    setBusyId(null);
  };

  const handleCopyCredentials = (creds: IssuedCredentials) => {
    const text = `SkillBridge AI Company HR Account (${creds.company_name})\nEmail: ${creds.hr_email}\nTemporary Password: ${creds.temp_password}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Company Onboarding &amp; Approvals</h1>
        <p className="mt-1 text-sm text-slate-500">
          Verify registered companies by SSM number and provision their Company HR administrator account.
        </p>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {issued && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                <KeyRound className="h-4 w-4" />
                Company Approved — HR Credentials Created for {issued.company_name}
              </p>
              <p className="text-xs text-emerald-800">
                HR Email:{" "}
                <code className="rounded bg-white px-2 py-0.5 font-semibold text-slate-900">
                  {issued.hr_email}
                </code>{" "}
                · Temporary Password:{" "}
                <code className="rounded bg-white px-2 py-0.5 font-semibold text-slate-900">
                  {issued.temp_password}
                </code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopyCredentials(issued)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Copy Credentials"}
            </button>
          </div>
        </div>
      )}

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
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center text-sm text-slate-500">
                    Loading companies...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center text-sm text-slate-500">
                    No companies found in this view.
                  </td>
                </tr>
              ) : (
                filtered.map((comp) => {
                  const meta = statusStyles[comp.verification_status] ?? statusStyles.pending;
                  const isBusy = busyId === comp.company_id;
                  return (
                    <tr key={comp.company_id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-4">
                        <p className="text-sm font-semibold text-slate-900">
                          {comp.company_name}
                        </p>
                        <p className="text-xs text-slate-500">{comp.industry || "General"}</p>
                      </td>
                      <td className="px-3 py-4 font-mono text-xs text-slate-700">
                        {comp.ssm_number}
                      </td>
                      <td className="px-3 py-4">
                        <p className="text-sm text-slate-800">{comp.contact_name || "—"}</p>
                        <p className="text-xs text-slate-500">{comp.contact_email || "—"}</p>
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
                          {comp.verification_status === "pending" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleApprove(comp)}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? "Provisioning..." : "Approve & Issue HR"}
                            </button>
                          )}
                          {comp.verification_status === "approved" && !comp.hr_email && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleApprove(comp)}
                              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? "Provisioning..." : "Provision HR"}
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
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          onClick={() => setSelected(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{selected.company_name}</h2>
                  <p className="text-xs text-slate-500">{selected.industry || "General"}</p>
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
              <div className="space-y-2 rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Verification Evidence
                </p>
                <p><strong>SSM Reg. No.:</strong> {selected.ssm_number}</p>
                <p><strong>Industry:</strong> {selected.industry || "Not specified"}</p>
                <p className="flex items-center gap-1.5">
                  <strong>Website:</strong>
                  {selected.website ? (
                    <a
                      href={selected.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                    >
                      {selected.website} <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="text-slate-400">Not specified</span>
                  )}
                </p>
                <p>
                  <strong>Email Domain Check:</strong>{" "}
                  {isFreeEmail(selected.contact_email) ? (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                      Personal Email Domain (Verify Carefully)
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      Corporate Domain
                    </span>
                  )}
                </p>
              </div>

              <div className="space-y-1.5 rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Representative Contact
                </p>
                <p><strong>Name:</strong> {selected.contact_name || "—"}</p>
                <p><strong>Email:</strong> {selected.contact_email || "—"}</p>
                <p><strong>Phone:</strong> {selected.contact_phone || "—"}</p>
              </div>

              {selected.hr_email && (
                <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    Provisioned HR Admin Account
                  </p>
                  <p className="font-mono text-xs"><strong>Email:</strong> {selected.hr_email}</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
              {selected.verification_status === "approved" && !selected.hr_email && (
                <button
                  type="button"
                  disabled={busyId === selected.company_id}
                  onClick={() => handleApprove(selected)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  <KeyRound className="h-4 w-4" /> Provision HR Account
                </button>
              )}
              {selected.verification_status === "pending" && (
                <>
                  <button
                    type="button"
                    disabled={busyId === selected.company_id}
                    onClick={() => handleReject(selected)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                  >
                    <XCircle className="h-4 w-4" /> Reject
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selected.company_id}
                    onClick={() => handleApprove(selected)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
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
