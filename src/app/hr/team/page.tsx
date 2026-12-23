"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  UserPlus,
  CheckCircle2,
  XCircle,
  Ban,
  RotateCcw,
  KeyRound,
  Copy,
  Check,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveHrSession } from "@/lib/session";

type StaffStatus = "active" | "pending" | "rejected" | "deactivated";

type TeamMember = {
  user_id: string;
  email: string;
  role: string;
  account_status: StaffStatus;
  full_name: string | null;
  staff_no: string | null;
  job_title: string | null;
};

const statusMeta: Record<StaffStatus, { label: string; cls: string }> = {
  active: { label: "Active", cls: "bg-emerald-50 text-emerald-700" },
  pending: { label: "Pending Verification", cls: "bg-amber-50 text-amber-700" },
  rejected: { label: "Rejected", cls: "bg-red-50 text-red-700" },
  deactivated: { label: "Deactivated", cls: "bg-slate-100 text-slate-600" },
};

export default function HrTeamPage() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [staffNo, setStaffNo] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [newlyAdded, setNewlyAdded] = useState<{
    full_name: string;
    email: string;
    staff_no: string;
    temp_password: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadTeam = async () => {
      try {
        const hr = await resolveHrSession();
        if (!hr) {
          if (!cancelled) {
            setErrorMessage("Please sign in with a Company HR account to manage your team.");
            setLoading(false);
          }
          return;
        }

        const { data: hrProfile, error: profErr } = await supabase
          .from("profile")
          .select("company_id, company_name")
          .eq("user_id", hr.user_id)
          .maybeSingle();

        if (profErr || !hrProfile?.company_id) {
          throw new Error("No company is linked to your HR account.");
        }

        if (!cancelled) {
          setCompanyId(hrProfile.company_id);
          setCompanyName(hrProfile.company_name || "Your Company");
        }

        const { data: teamProfiles, error: teamErr } = await supabase
          .from("profile")
          .select("user_id, full_name, staff_no, job_title")
          .eq("company_id", hrProfile.company_id);

        if (cancelled) return;
        if (teamErr) throw teamErr;

        const userIds = (teamProfiles ?? []).map((p) => p.user_id);
        if (userIds.length === 0) {
          setMembers([]);
          setLoading(false);
          return;
        }

        const { data: userRows, error: userErr } = await supabase
          .from("users")
          .select("user_id, email, role, account_status")
          .in("user_id", userIds);

        if (cancelled) return;
        if (userErr) throw userErr;

        const userMap = new Map((userRows ?? []).map((u) => [u.user_id, u]));
        const formatted: TeamMember[] = (teamProfiles ?? [])
          .map((p) => {
            const u = userMap.get(p.user_id);
            if (!u) return null;
            return {
              user_id: p.user_id,
              email: u.email,
              role: u.role ?? "employer",
              account_status: (u.account_status ?? "active") as StaffStatus,
              full_name: p.full_name,
              staff_no: p.staff_no,
              job_title: p.job_title,
            };
          })
          .filter((item): item is TeamMember => item !== null);

        setMembers(formatted);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load company team."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadTeam();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!companyId || !fullName.trim() || !email.trim() || !staffNo.trim()) return;

    setAdding(true);
    setErrorMessage("");
    setNewlyAdded(null);

    try {
      const res = await fetch("/api/hr/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          fullName,
          email,
          staffNo,
          jobTitle,
        }),
      });

      const payload = (await res.json()) as {
        member?: TeamMember;
        temp_password?: string;
        error?: string;
      };

      if (!res.ok || !payload.member) {
        throw new Error(payload.error || "Unable to add recruiter.");
      }

      setMembers((prev) => [payload.member!, ...prev]);
      if (payload.temp_password) {
        setNewlyAdded({
          full_name: payload.member.full_name || fullName,
          email: payload.member.email,
          staff_no: payload.member.staff_no || staffNo,
          temp_password: payload.temp_password,
        });
      }
      setFullName("");
      setEmail("");
      setStaffNo("");
      setJobTitle("");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Unable to add recruiter.");
    } finally {
      setAdding(false);
    }
  };

  const handleStatusChange = async (member: TeamMember, nextStatus: StaffStatus) => {
    setBusyId(member.user_id);
    setErrorMessage("");

    const { error } = await supabase
      .from("users")
      .update({ account_status: nextStatus })
      .eq("user_id", member.user_id);

    if (error) {
      setErrorMessage(`Unable to update status: ${error.message}`);
    } else {
      setMembers((prev) =>
        prev.map((m) =>
          m.user_id === member.user_id ? { ...m, account_status: nextStatus } : m
        )
      );
    }

    setBusyId(null);
  };

  const handleCopy = () => {
    if (!newlyAdded) return;
    navigator.clipboard.writeText(
      `MINTskill Recruiter Account (${companyName})\nEmail: ${newlyAdded.email}\nTemporary Password: ${newlyAdded.temp_password}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Team Management</h1>
        <p className="mt-1 text-sm text-slate-500">
          Add recruiters under {companyName}, verify Staff IDs, or deactivate accounts.
        </p>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {newlyAdded && (
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-emerald-900">
            <p className="flex items-center gap-2 font-semibold">
              <KeyRound className="h-4 w-4" />
              Recruiter Provisioned: {newlyAdded.full_name} ({newlyAdded.staff_no})
            </p>
            <p className="mt-1 text-xs text-emerald-800">
              Email:{" "}
              <code className="rounded bg-white px-1.5 py-0.5">{newlyAdded.email}</code> ·
              Temporary Password:{" "}
              <code className="rounded bg-white px-1.5 py-0.5">{newlyAdded.temp_password}</code>
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied!" : "Copy Credentials"}
          </button>
        </div>
      )}

      <form
        onSubmit={handleAddStaff}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-sm font-semibold text-slate-900">Add Staff / Recruiter</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            required
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#102B4E]"
          />
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Work Email"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#102B4E]"
          />
          <input
            required
            type="text"
            value={staffNo}
            onChange={(e) => setStaffNo(e.target.value)}
            placeholder="Staff ID (e.g. NX-ENG-204)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#102B4E]"
          />
          <input
            type="text"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="Job Title"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#102B4E]"
          />
          <button
            type="submit"
            disabled={adding || !companyId}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#102B4E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B1F38] disabled:opacity-50 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            {adding ? "Creating..." : "Add Staff"}
          </button>
        </div>
      </form>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto px-5 py-3">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-3">Staff Member</th>
                <th className="px-3 py-3">Staff ID</th>
                <th className="px-3 py-3">Role / Title</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-3 py-12 text-center text-sm text-slate-500">
                    Loading team members...
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-12 text-center text-sm text-slate-500">
                    No staff members linked to this company yet.
                  </td>
                </tr>
              ) : (
                members.map((member) => {
                  const badge = statusMeta[member.account_status] ?? statusMeta.active;
                  const isBusy = busyId === member.user_id;
                  return (
                    <tr key={member.user_id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-4">
                        <p className="text-sm font-semibold text-slate-900">
                          {member.full_name || member.email}
                        </p>
                        <p className="text-xs text-slate-500">{member.email}</p>
                      </td>
                      <td className="px-3 py-4 font-mono text-xs font-semibold text-slate-700">
                        {member.staff_no || "—"}
                      </td>
                      <td className="px-3 py-4">
                        <p className="text-sm text-slate-800">
                          {member.job_title || (member.role === "hr" ? "HR Admin" : "Recruiter")}
                        </p>
                        <span className="text-xs text-slate-400">
                          {member.role === "hr" ? "Company HR Admin" : "Recruiter"}
                        </span>
                      </td>
                      <td className="px-3 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-right">
                        {member.role === "hr" ? (
                          <span className="text-xs font-medium text-slate-400">Primary HR</span>
                        ) : member.account_status === "pending" ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(member, "active")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(member, "rejected")}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </div>
                        ) : member.account_status === "active" ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(member, "deactivated")}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                          >
                            <Ban className="h-3.5 w-3.5" /> Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(member, "active")}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5EE] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#102B4E] hover:bg-[#F3F7FA] disabled:opacity-50 cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Reactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
