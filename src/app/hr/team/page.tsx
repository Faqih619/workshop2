"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  UserPlus,
  CheckCircle2,
  XCircle,
  Ban,
  RotateCcw,
  KeyRound,
  Building2,
} from "lucide-react";
import {
  loadB2BState,
  addMockStaff,
  updateMockStaffStatus,
  resetB2BState,
  type MockB2BState,
  type MockStaffMember,
  type StaffStatus,
} from "@/lib/mock-b2b-store";

const statusMeta: Record<StaffStatus, { label: string; cls: string }> = {
  active: { label: "Active", cls: "bg-emerald-50 text-emerald-700" },
  pending: { label: "Pending Staff ID Check", cls: "bg-amber-50 text-amber-700" },
  rejected: { label: "Rejected", cls: "bg-red-50 text-red-700" },
  deactivated: { label: "Deactivated", cls: "bg-slate-100 text-slate-600" },
};

export default function HrTeamPage() {
  const [state, setState] = useState<MockB2BState>({
    companies: [],
    staff: [],
    opportunities: [],
  });
  const [selectedCompanyId, setSelectedCompanyId] = useState("");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [staffNo, setStaffNo] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [newlyAdded, setNewlyAdded] = useState<MockStaffMember | null>(null);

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

  const companyStaff = useMemo(
    () => state.staff.filter((s) => s.company_id === selectedCompanyId),
    [state.staff, selectedCompanyId]
  );

  const handleAddStaff = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCompanyId || !fullName.trim() || !email.trim() || !staffNo.trim()) return;

    const { state: nextState, member } = addMockStaff(selectedCompanyId, {
      full_name: fullName,
      email,
      staff_no: staffNo,
      job_title: jobTitle,
    });
    setState(nextState);
    setNewlyAdded(member);
    setFullName("");
    setEmail("");
    setStaffNo("");
    setJobTitle("");
  };

  const handleStatusChange = (staffMemberId: string, status: StaffStatus) => {
    setState(updateMockStaffStatus(staffMemberId, status));
  };

  const handleReset = () => {
    const fresh = resetB2BState();
    setState(fresh);
    setNewlyAdded(null);
    const first = fresh.companies.find((c) => c.status === "approved");
    setSelectedCompanyId(first?.company_id ?? "");
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-amber-900">
          <strong>Company HR Prototype (Mock Data):</strong> Provision and verify your company&apos;s
          recruiters by Staff ID.
        </p>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/companies"
            className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            ← Admin Companies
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

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Team Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Add company recruiters directly, verify pending Staff IDs, or deactivate accounts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-slate-500" />
          <select
            value={selectedCompanyId}
            onChange={(e) => {
              setSelectedCompanyId(e.target.value);
              setNewlyAdded(null);
            }}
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

      {newlyAdded && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="flex items-center gap-2 font-semibold">
            <KeyRound className="h-4 w-4" />
            Recruiter Provisioned: {newlyAdded.full_name} ({newlyAdded.staff_no})
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            Email: <code className="rounded bg-white px-1.5 py-0.5">{newlyAdded.email}</code> ·
            Default Password:{" "}
            <code className="rounded bg-white px-1.5 py-0.5">{newlyAdded.temp_password}</code>
          </p>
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
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Work Email"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
          <input
            required
            type="text"
            value={staffNo}
            onChange={(e) => setStaffNo(e.target.value)}
            placeholder="Staff ID (e.g. PET-ENG-402)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
          <input
            type="text"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="Job Title"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" /> Add Staff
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
              {companyStaff.map((member) => {
                const badge = statusMeta[member.status];
                return (
                  <tr key={member.staff_member_id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-4">
                      <p className="text-sm font-semibold text-slate-900">{member.full_name}</p>
                      <p className="text-xs text-slate-500">{member.email}</p>
                    </td>
                    <td className="px-3 py-4 font-mono text-xs font-semibold text-slate-700">
                      {member.staff_no}
                    </td>
                    <td className="px-3 py-4">
                      <p className="text-sm text-slate-800">{member.job_title}</p>
                      <span className="text-xs text-slate-400">
                        {member.role === "hr_admin" ? "Company HR Admin" : "Recruiter"}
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
                      {member.role === "hr_admin" ? (
                        <span className="text-xs font-medium text-slate-400">Primary HR</span>
                      ) : member.status === "pending" ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleStatusChange(member.staff_member_id, "active")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(member.staff_member_id, "rejected")}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </div>
                      ) : member.status === "active" ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleStatusChange(member.staff_member_id, "deactivated")
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <Ban className="h-3.5 w-3.5" /> Deactivate
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(member.staff_member_id, "active")}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Reactivate
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
