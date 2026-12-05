"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  X,
  CheckCircle2,
  XCircle,
  Ban,
  RotateCcw,
  Mail,
  Building2,
  GraduationCap,
  UserRound,
  Calendar,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveAdminSession } from "@/lib/session";
import { loadB2BState, updateMockStaffStatus } from "@/lib/mock-b2b-store";

type AccountStatus = "active" | "pending" | "rejected" | "deactivated";
type UserTab = "all" | "pending_employers" | "student" | "hr" | "employer" | "deactivated";

type UserRecord = {
  user_id: string;
  email: string;
  role: string;
  account_status: AccountStatus;
  created_at: string;
  isMock?: boolean;
  profile: {
    full_name: string | null;
    university: string | null;
    faculty: string | null;
    academic_year: string | null;
    matric_no: string | null;
    company_name: string | null;
    staff_no: string | null;
    bio_summary: string | null;
  };
};

const PAGE_SIZE = 10;

const statusStyles: Record<AccountStatus, { label: string; badge: string }> = {
  active: { label: "Active", badge: "bg-emerald-50 text-emerald-700" },
  pending: { label: "Pending Approval", badge: "bg-amber-50 text-amber-700" },
  rejected: { label: "Rejected", badge: "bg-red-50 text-red-700" },
  deactivated: { label: "Deactivated", badge: "bg-slate-100 text-slate-600" },
};

const roleStyles: Record<string, { label: string; cls: string }> = {
  student: { label: "Student", cls: "bg-blue-50 text-blue-700" },
  hr: { label: "Company HR", cls: "bg-teal-50 text-teal-700" },
  employer: { label: "Employer", cls: "bg-indigo-50 text-indigo-700" },
  admin: { label: "Admin", cls: "bg-purple-50 text-purple-700" },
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

export default function AdminUsers() {
  const [adminUserId, setAdminUserId] = useState<string | null>(null);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const [tab, setTab] = useState<UserTab>("all");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadUsers = async () => {
      try {
        const admin = await resolveAdminSession();
        if (!admin) {
          if (!cancelled) {
            setErrorMessage("Please sign in with an administrator account to manage users.");
            setLoading(false);
          }
          return;
        }
        if (!cancelled) setAdminUserId(admin.user_id);

        const [usersRes, profilesRes] = await Promise.all([
          supabase
            .from("users")
            .select("user_id, email, role, account_status, created_at")
            .order("created_at", { ascending: false }),
          supabase
            .from("profile")
            .select(
              "user_id, full_name, university, faculty, academic_year, matric_no, company_name, staff_no, bio_summary"
            ),
        ]);

        if (cancelled) return;
        if (usersRes.error) throw usersRes.error;

        const profileMap = new Map(
          (profilesRes.data ?? []).map((p) => [p.user_id, p])
        );

        const merged: UserRecord[] = (usersRes.data ?? []).map((u) => {
          const prof = profileMap.get(u.user_id);
          return {
            user_id: u.user_id,
            email: u.email,
            role: u.role ?? "student",
            account_status: ((u as { account_status?: string | null }).account_status ??
              "active") as AccountStatus,
            created_at: u.created_at,
            profile: {
              full_name: prof?.full_name ?? null,
              university: prof?.university ?? null,
              faculty: prof?.faculty ?? null,
              academic_year: prof?.academic_year ?? null,
              matric_no: prof?.matric_no ?? null,
              company_name: prof?.company_name ?? null,
              staff_no: prof?.staff_no ?? null,
              bio_summary: prof?.bio_summary ?? null,
            },
          };
        });

        const b2b = loadB2BState();
        const companyNameMap = new Map(
          b2b.companies.map((c) => [c.company_id, c.company_name])
        );
        const existingEmails = new Set(merged.map((u) => u.email.toLowerCase()));
        const mockUsers: UserRecord[] = b2b.staff
          .filter((s) => !existingEmails.has(s.email.toLowerCase()))
          .map((s) => ({
            user_id: s.staff_member_id,
            email: s.email,
            role: s.role === "hr_admin" ? "hr" : "employer",
            account_status: s.status,
            created_at: s.created_at,
            isMock: true,
            profile: {
              full_name: s.full_name,
              university: null,
              faculty: null,
              academic_year: null,
              matric_no: null,
              company_name: companyNameMap.get(s.company_id) ?? "Partner Company",
              staff_no: s.staff_no,
              bio_summary: `${s.job_title} (B2B Prototype Account)`,
            },
          }));

        setUsers([...mockUsers, ...merged]);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load users."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadUsers();
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(
    () => ({
      all: users.length,
      pending_employers: users.filter(
        (u) => (u.role === "employer" || u.role === "hr") && u.account_status === "pending"
      ).length,
      student: users.filter((u) => u.role === "student").length,
      hr: users.filter((u) => u.role === "hr").length,
      employer: users.filter((u) => u.role === "employer").length,
      deactivated: users.filter(
        (u) => u.account_status === "deactivated" || u.account_status === "rejected"
      ).length,
    }),
    [users]
  );

  const filteredUsers = useMemo(() => {
    let list = [...users];

    if (tab === "pending_employers") {
      list = list.filter(
        (u) => (u.role === "employer" || u.role === "hr") && u.account_status === "pending"
      );
    } else if (tab === "student") {
      list = list.filter((u) => u.role === "student");
    } else if (tab === "hr") {
      list = list.filter((u) => u.role === "hr");
    } else if (tab === "employer") {
      list = list.filter((u) => u.role === "employer");
    } else if (tab === "deactivated") {
      list = list.filter(
        (u) => u.account_status === "deactivated" || u.account_status === "rejected"
      );
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((u) =>
        [
          u.email,
          u.user_id,
          u.profile.full_name ?? "",
          u.profile.company_name ?? "",
          u.profile.university ?? "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }

    return list;
  }, [users, tab, search]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = filteredUsers.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleStatusUpdate = async (target: UserRecord, nextStatus: AccountStatus) => {
    if (target.user_id === adminUserId && nextStatus === "deactivated") {
      setErrorMessage("You cannot deactivate your own administrator account.");
      return;
    }

    const actionLabels: Record<AccountStatus, string> = {
      active: target.account_status === "pending" ? "approve" : "reactivate",
      rejected: "reject",
      deactivated: "deactivate",
      pending: "set to pending",
    };

    const confirmed = window.confirm(
      `Are you sure you want to ${actionLabels[nextStatus]} "${
        target.profile.full_name || target.email
      }"?`
    );
    if (!confirmed) return;

    setUpdatingId(target.user_id);
    setErrorMessage("");
    setActionMessage("");

    if (target.isMock) {
      updateMockStaffStatus(target.user_id, nextStatus);
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === target.user_id ? { ...u, account_status: nextStatus } : u
        )
      );
      setSelectedUser((prev) =>
        prev && prev.user_id === target.user_id
          ? { ...prev, account_status: nextStatus }
          : prev
      );
      setActionMessage(
        `Prototype account for ${target.email} updated to ${statusStyles[nextStatus].label}.`
      );
      setUpdatingId(null);
      return;
    }

    const { error } = await supabase
      .from("users")
      .update({ account_status: nextStatus })
      .eq("user_id", target.user_id);

    if (error) {
      setErrorMessage(`Unable to update account status: ${error.message}`);
    } else {
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === target.user_id ? { ...u, account_status: nextStatus } : u
        )
      );
      setSelectedUser((prev) =>
        prev && prev.user_id === target.user_id
          ? { ...prev, account_status: nextStatus }
          : prev
      );
      setActionMessage(
        `Account for ${target.email} updated to ${statusStyles[nextStatus].label}.`
      );
    }

    setUpdatingId(null);
  };

  const tabs: { key: UserTab; label: string; count: number }[] = [
    { key: "all", label: "All Users", count: counts.all },
    { key: "pending_employers", label: "Pending Employers", count: counts.pending_employers },
    { key: "student", label: "Students", count: counts.student },
    { key: "hr", label: "Company HR", count: counts.hr },
    { key: "employer", label: "Employers", count: counts.employer },
    { key: "deactivated", label: "Deactivated / Rejected", count: counts.deactivated },
  ];

  const displayName = (u: UserRecord) =>
    u.profile.full_name || u.profile.company_name || u.email.split("@")[0];

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <p className="text-sm text-slate-500">Admin / User Management</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">User Management</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review accounts, approve or reject employer registrations, and manage user access.
        </p>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {actionMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {actionMessage}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* Tabs */}
        <div className="border-b border-slate-200 px-5 pt-5">
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {tabs.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setTab(t.key);
                    setCurrentPage(1);
                  }}
                  className={`border-b-2 pb-3 text-sm font-medium transition cursor-pointer ${
                    active
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {t.label} ({t.count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Search */}
        <div className="p-5">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by name, email, company, or user code..."
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto px-5">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-3">User</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Affiliation</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Joined</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center text-sm text-slate-500">
                    Loading users...
                  </td>
                </tr>
              ) : paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center text-sm text-slate-500">
                    No matching user accounts found.
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((u) => {
                  const statusMeta = statusStyles[u.account_status] ?? statusStyles.active;
                  return (
                    <tr key={u.user_id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-4">
                        <p className="text-sm font-semibold text-slate-900">{displayName(u)}</p>
                        <p className="text-xs text-slate-500">
                          {u.email} · {u.user_id}
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            roleStyles[u.role]?.cls ?? "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {roleStyles[u.role]?.label ?? u.role}
                        </span>
                      </td>
                      <td className="px-3 py-4 text-sm text-slate-600">
                        {u.role === "employer" || u.role === "hr"
                          ? u.profile.company_name || "—"
                          : u.role === "student"
                          ? u.profile.university || "—"
                          : "Platform Admin"}
                      </td>
                      <td className="px-3 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusMeta.badge}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-600">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {u.role === "employer" && u.account_status === "pending" && (
                            <>
                              <button
                                type="button"
                                disabled={updatingId === u.user_id}
                                onClick={() => handleStatusUpdate(u, "active")}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === u.user_id}
                                onClick={() => handleStatusUpdate(u, "rejected")}
                                className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedUser(u)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            View Details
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

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            {filteredUsers.length === 0
              ? "Showing 0 users"
              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(
                  safePage * PAGE_SIZE,
                  filteredUsers.length
                )} of ${filteredUsers.length} users`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="px-2 text-xs text-slate-600">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* View User Details Drawer */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setSelectedUser(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {displayName(selectedUser)}
                </h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                  <Mail className="h-3.5 w-3.5" />
                  {selectedUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Close user details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    roleStyles[selectedUser.role]?.cls ?? "bg-slate-100 text-slate-700"
                  }`}
                >
                  {roleStyles[selectedUser.role]?.label ?? selectedUser.role}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    statusStyles[selectedUser.account_status].badge
                  }`}
                >
                  {statusStyles[selectedUser.account_status].label}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  ID: {selectedUser.user_id}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Calendar className="h-3.5 w-3.5" /> Joined
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-800">
                    {formatDate(selectedUser.created_at)}
                  </p>
                </div>

                {selectedUser.role === "employer" || selectedUser.role === "hr" ? (
                  <>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="flex items-center gap-1.5 text-xs text-slate-400">
                        <Building2 className="h-3.5 w-3.5" /> Company
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {selectedUser.profile.company_name || "Not specified"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="flex items-center gap-1.5 text-xs text-slate-400">
                        <UserRound className="h-3.5 w-3.5" /> Staff No.
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {selectedUser.profile.staff_no || "Not specified"}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="flex items-center gap-1.5 text-xs text-slate-400">
                        <Building2 className="h-3.5 w-3.5" /> University
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {selectedUser.profile.university || "Not specified"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="flex items-center gap-1.5 text-xs text-slate-400">
                        <GraduationCap className="h-3.5 w-3.5" /> Faculty / Year
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {[selectedUser.profile.faculty, selectedUser.profile.academic_year]
                          .filter(Boolean)
                          .join(" · ") || "Not specified"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="flex items-center gap-1.5 text-xs text-slate-400">
                        <UserRound className="h-3.5 w-3.5" /> Matric No.
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {selectedUser.profile.matric_no || "Not specified"}
                      </p>
                    </div>
                  </>
                )}
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-400">Bio / Summary</p>
                <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">
                  {selectedUser.profile.bio_summary || "No bio provided."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
              {selectedUser.role === "employer" &&
                selectedUser.account_status === "pending" && (
                  <>
                    <button
                      type="button"
                      disabled={updatingId === selectedUser.user_id}
                      onClick={() => handleStatusUpdate(selectedUser, "rejected")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="h-4 w-4" /> Reject Employer
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === selectedUser.user_id}
                      onClick={() => handleStatusUpdate(selectedUser, "active")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Approve Employer
                    </button>
                  </>
                )}

              {selectedUser.account_status === "active" &&
                selectedUser.user_id !== adminUserId && (
                  <button
                    type="button"
                    disabled={updatingId === selectedUser.user_id}
                    onClick={() => handleStatusUpdate(selectedUser, "deactivated")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                  >
                    <Ban className="h-4 w-4" /> Deactivate User
                  </button>
                )}

              {(selectedUser.account_status === "deactivated" ||
                selectedUser.account_status === "rejected") && (
                <button
                  type="button"
                  disabled={updatingId === selectedUser.user_id}
                  onClick={() => handleStatusUpdate(selectedUser, "active")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" /> Reactivate User
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
