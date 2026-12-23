"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  X,
  Trash2,
  Lock,
  Eye,
  Building2,
  Calendar,
  Users,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveAdminSession } from "@/lib/session";

type StatusFilter = "all" | "open" | "draft" | "closed";

type OpportunitySkill = {
  skill_id: string;
  skill_name: string;
  required_level: number;
};

type AdminOpportunity = {
  opportunity_id: string;
  title: string;
  opportunity_type: string | null;
  status: string | null;
  description: string | null;
  responsibilities: string | null;
  qualifications: string | null;
  department: string | null;
  location: string | null;
  arrangement: string | null;
  open_positions: number | null;
  compensation_min: number | null;
  compensation_max: number | null;
  compensation_type: string | null;
  application_deadline: string | null;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  organizer_id: string;
  company_name: string;
  applicant_count: number;
  skills: OpportunitySkill[];
};

const PAGE_SIZE = 8;

const statusMeta = (status: string | null) => {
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

const formatDate = (date: string | null, fallback = "Not specified") => {
  if (!date) return fallback;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export default function AdminOpportunities() {
  const [opportunities, setOpportunities] = useState<AdminOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedOpp, setSelectedOpp] = useState<AdminOpportunity | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadOpportunities = async () => {
      try {
        const admin = await resolveAdminSession();
        if (!admin) {
          if (!cancelled) {
            setErrorMessage("Please sign in with an administrator account to moderate opportunities.");
            setLoading(false);
          }
          return;
        }

        const [oppsRes, appsRes] = await Promise.all([
          supabase
            .from("opportunity")
            .select("*, opportunity_skill(required_level, skill(skill_id, skill_name))")
            .order("created_at", { ascending: false }),
          supabase.from("application").select("opportunity_id"),
        ]);

        if (cancelled) return;
        if (oppsRes.error) throw oppsRes.error;

        const rawOpps = oppsRes.data ?? [];
        const organizerIds = [...new Set(rawOpps.map((o) => o.organizer_id))];

        const profilesRes =
          organizerIds.length > 0
            ? await supabase
                .from("profile")
                .select("user_id, company_name, full_name")
                .in("user_id", organizerIds)
            : { data: [], error: null };

        if (cancelled) return;

        const companyMap = new Map(
          (profilesRes.data ?? []).map((p) => [
            p.user_id,
            p.company_name || p.full_name || "Unknown Company",
          ])
        );

        const appCounts = new Map<string, number>();
        for (const a of appsRes.data ?? []) {
          appCounts.set(a.opportunity_id, (appCounts.get(a.opportunity_id) ?? 0) + 1);
        }

        const formatted: AdminOpportunity[] = rawOpps.map((item) => {
          const skills: OpportunitySkill[] = (
            (item.opportunity_skill as unknown as Array<{
              required_level: number;
              skill: { skill_id: string; skill_name: string } | null;
            }>) ?? []
          )
            .filter((os) => os.skill)
            .map((os) => ({
              skill_id: os.skill!.skill_id,
              skill_name: os.skill!.skill_name,
              required_level: os.required_level,
            }));

          return {
            opportunity_id: item.opportunity_id,
            title: item.title,
            opportunity_type: item.opportunity_type ?? null,
            status: item.status ?? null,
            description: item.description ?? null,
            responsibilities: item.responsibilities ?? null,
            qualifications: item.qualifications ?? null,
            department: item.department ?? null,
            location: item.location ?? null,
            arrangement: item.arrangement ?? null,
            open_positions: item.open_positions ?? null,
            compensation_min: item.compensation_min ?? null,
            compensation_max: item.compensation_max ?? null,
            compensation_type: item.compensation_type ?? null,
            application_deadline: item.application_deadline ?? null,
            start_date: item.start_date ?? null,
            end_date: item.end_date ?? null,
            created_at: item.created_at,
            organizer_id: item.organizer_id,
            company_name: companyMap.get(item.organizer_id) ?? "Unknown Company",
            applicant_count: appCounts.get(item.opportunity_id) ?? 0,
            skills,
          };
        });

        setOpportunities(formatted);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load opportunities."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadOpportunities();
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(
    () => ({
      all: opportunities.length,
      open: opportunities.filter((o) => o.status === "open").length,
      draft: opportunities.filter((o) => o.status === "draft").length,
      closed: opportunities.filter((o) => o.status === "closed").length,
    }),
    [opportunities]
  );

  const filteredOpportunities = useMemo(() => {
    let list = [...opportunities];

    if (statusFilter !== "all") {
      list = list.filter((o) => o.status === statusFilter);
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((o) =>
        [o.title, o.company_name, o.opportunity_type ?? "", o.location ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }

    return list;
  }, [opportunities, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredOpportunities.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = filteredOpportunities.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleClose = async (opp: AdminOpportunity) => {
    const confirmed = window.confirm(
      `Close "${opp.title}" by ${opp.company_name}? Students will no longer be able to apply.`
    );
    if (!confirmed) return;

    setBusyId(opp.opportunity_id);
    setErrorMessage("");
    setActionMessage("");

    const { error } = await supabase
      .from("opportunity")
      .update({ status: "closed", updated_at: new Date().toISOString() })
      .eq("opportunity_id", opp.opportunity_id);

    if (error) {
      setErrorMessage(`Unable to close opportunity: ${error.message}`);
    } else {
      setOpportunities((prev) =>
        prev.map((item) =>
          item.opportunity_id === opp.opportunity_id ? { ...item, status: "closed" } : item
        )
      );
      setSelectedOpp((prev) =>
        prev && prev.opportunity_id === opp.opportunity_id
          ? { ...prev, status: "closed" }
          : prev
      );
      setActionMessage(`Closed "${opp.title}".`);
    }

    setBusyId(null);
  };

  const handleRemove = async (opp: AdminOpportunity) => {
    const confirmed = window.confirm(
      `Permanently remove "${opp.title}" by ${opp.company_name}?\n\nThis will also remove linked applications and cannot be undone.`
    );
    if (!confirmed) return;

    setBusyId(opp.opportunity_id);
    setErrorMessage("");
    setActionMessage("");

    const { error } = await supabase
      .from("opportunity")
      .delete()
      .eq("opportunity_id", opp.opportunity_id);

    if (error) {
      setErrorMessage(`Unable to remove opportunity: ${error.message}`);
    } else {
      setOpportunities((prev) =>
        prev.filter((item) => item.opportunity_id !== opp.opportunity_id)
      );
      if (selectedOpp?.opportunity_id === opp.opportunity_id) {
        setSelectedOpp(null);
      }
      setActionMessage(`Removed "${opp.title}".`);
    }

    setBusyId(null);
  };

  const tabs: { value: StatusFilter; label: string; count: number }[] = [
    { value: "all", label: "All Opportunities", count: counts.all },
    { value: "open", label: "Published", count: counts.open },
    { value: "draft", label: "Drafts", count: counts.draft },
    { value: "closed", label: "Closed", count: counts.closed },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <p className="text-sm text-slate-500">Admin / Opportunities</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Opportunity Moderation</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review listings across all employers, close inactive posts, or remove policy-violating opportunities.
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
            {tabs.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.value);
                    setCurrentPage(1);
                  }}
                  className={`border-b-2 pb-3 text-sm font-medium transition cursor-pointer ${
                    active
                      ? "border-[#102B4E] text-[#102B4E]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tab.label} ({tab.count})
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
              placeholder="Search by title, company, category, or location..."
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#102B4E] focus:ring-2 focus:ring-[#DCE5EE]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto px-5">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-3">Opportunity</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3">Applicants</th>
                <th className="px-3 py-3">Deadline</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center text-sm text-slate-500">
                    Loading opportunities...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center text-sm text-slate-500">
                    No matching opportunities found.
                  </td>
                </tr>
              ) : (
                paginated.map((opp) => {
                  const badge = statusMeta(opp.status);
                  const isBusy = busyId === opp.opportunity_id;
                  return (
                    <tr key={opp.opportunity_id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-4">
                        <p className="text-sm font-semibold text-slate-900">{opp.title}</p>
                        <p className="text-xs text-slate-500">
                          {opp.company_name}
                          {opp.location ? ` · ${opp.location}` : ""}
                        </p>
                      </td>
                      <td className="px-3 py-4 text-sm capitalize text-slate-600">
                        {opp.opportunity_type?.replaceAll("_", " ") || "General"}
                      </td>
                      <td className="px-3 py-4 text-sm text-slate-600">{opp.applicant_count}</td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-600">
                        {formatDate(opp.application_deadline, "—")}
                      </td>
                      <td className="px-3 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOpp(opp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" /> Inspect
                          </button>
                          {opp.status === "open" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleClose(opp)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                            >
                              <Lock className="h-3.5 w-3.5" /> Close
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRemove(opp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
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
            {filteredOpportunities.length === 0
              ? "Showing 0 opportunities"
              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(
                  safePage * PAGE_SIZE,
                  filteredOpportunities.length
                )} of ${filteredOpportunities.length} opportunities`}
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

      {/* Centered Student-View Modal + Platform Moderation Report */}
      {selectedOpp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          onClick={() => setSelectedOpp(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar + Moderation Report */}
            <div className="border-b border-slate-200 bg-white px-6 py-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#102B4E]">
                    Student Preview
                  </span>
                  <span className="text-xs text-slate-500">
                    Moderation inspection view
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOpp(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Close opportunity inspection"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-4">
                <div>
                  <p className="flex items-center gap-1 text-slate-400">
                    <Building2 className="h-3.5 w-3.5" /> Organization
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-800">{selectedOpp.company_name}</p>
                  <p className="font-mono text-[11px] text-slate-500">{selectedOpp.organizer_id}</p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-slate-400">
                    <Users className="h-3.5 w-3.5" /> Applicants
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-800">
                    {selectedOpp.applicant_count} total
                  </p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-slate-400">
                    <Calendar className="h-3.5 w-3.5" /> Posted
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-800">
                    {formatDate(selectedOpp.created_at)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Moderation Status</p>
                  <span
                    className={`mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      statusMeta(selectedOpp.status).cls
                    }`}
                  >
                    {statusMeta(selectedOpp.status).label}
                  </span>
                </div>
              </div>
            </div>

            {/* Scrollable Student-View Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-lg font-bold text-[#102B4E]">
                      {selectedOpp.company_name.charAt(0)}
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{selectedOpp.title}</h2>
                      <p className="text-sm text-slate-500">{selectedOpp.company_name}</p>
                    </div>
                  </div>
                  <span className="inline-flex self-start rounded-lg bg-[#102B4E]/90 px-5 py-2.5 text-xs font-semibold text-white sm:self-center">
                    {selectedOpp.status === "open" ? "Apply Now (Preview)" : statusMeta(selectedOpp.status).label}
                  </span>
                </div>

                <div className="mt-5 flex flex-wrap gap-2.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <span className="rounded-md bg-slate-100 px-3 py-1 font-medium">
                    📍 {selectedOpp.location ?? "Remote"}
                  </span>
                  <span className="rounded-md bg-slate-100 px-3 py-1 font-medium capitalize">
                    💼 {selectedOpp.arrangement ?? "Unspecified"}
                  </span>
                  <span className="rounded-md bg-slate-100 px-3 py-1 font-medium capitalize">
                    🏷️ {selectedOpp.opportunity_type?.replaceAll("_", " ") ?? "General"}
                  </span>
                  {selectedOpp.department && (
                    <span className="rounded-md bg-slate-100 px-3 py-1 font-medium">
                      🏢 {selectedOpp.department}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <div className="space-y-5 lg:col-span-2">
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="text-base font-semibold text-slate-900">About the Opportunity</h3>
                    <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {selectedOpp.description || "No description provided."}
                    </p>
                  </section>

                  {selectedOpp.responsibilities && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <h3 className="text-base font-semibold text-slate-900">Key Responsibilities</h3>
                      <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                        {selectedOpp.responsibilities}
                      </p>
                    </section>
                  )}

                  {selectedOpp.qualifications && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <h3 className="text-base font-semibold text-slate-900">
                        Qualifications &amp; Requirements
                      </h3>
                      <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                        {selectedOpp.qualifications}
                      </p>
                    </section>
                  )}
                </div>

                <aside className="space-y-5">
                  <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="border-b border-slate-100 pb-3 text-sm font-semibold text-slate-900">
                      Key Details
                    </h3>
                    <div>
                      <p className="text-xs text-slate-400">Application Deadline</p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {formatDate(selectedOpp.application_deadline)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Timeline</p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {formatDate(selectedOpp.start_date)} → {formatDate(selectedOpp.end_date)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Compensation</p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {selectedOpp.compensation_min !== null && selectedOpp.compensation_max !== null
                          ? `MYR ${selectedOpp.compensation_min} – ${selectedOpp.compensation_max} (${
                              selectedOpp.compensation_type ?? "Unpaid"
                            })`
                          : "Not specified"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Open Positions</p>
                      <p className="mt-1 text-sm font-medium text-slate-800">
                        {selectedOpp.open_positions ?? 1} slot(s)
                      </p>
                    </div>
                  </div>

                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="text-sm font-semibold text-slate-900">Required Skills</h3>
                      <span className="text-[11px] text-slate-400">Level 1–5</span>
                    </div>
                    {selectedOpp.skills.length === 0 ? (
                      <p className="mt-3 text-xs text-slate-500">
                        No specific skill levels listed.
                      </p>
                    ) : (
                      <div className="mt-3.5 space-y-3">
                        {selectedOpp.skills.map((s) => (
                          <div key={s.skill_id} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-800">{s.skill_name}</span>
                              <span className="font-medium text-[#102B4E]">
                                L{s.required_level} / 5
                              </span>
                            </div>
                            <div className="grid grid-cols-5 gap-1">
                              {[1, 2, 3, 4, 5].map((lvl) => (
                                <div
                                  key={lvl}
                                  className={`h-2 rounded-full ${
                                    lvl <= s.required_level ? "bg-[#102B4E]" : "bg-slate-200"
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </aside>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedOpp(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close Preview
              </button>
              {selectedOpp.status === "open" && (
                <button
                  type="button"
                  disabled={busyId === selectedOpp.opportunity_id}
                  onClick={() => handleClose(selectedOpp)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                >
                  <Lock className="h-4 w-4" /> Close Opportunity
                </button>
              )}
              <button
                type="button"
                disabled={busyId === selectedOpp.opportunity_id}
                onClick={() => handleRemove(selectedOpp)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" /> Remove Opportunity
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
