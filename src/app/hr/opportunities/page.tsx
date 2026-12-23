"use client";

import { useEffect, useState } from "react";
import { Eye, Lock, X, Users, Calendar, UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveHrSession } from "@/lib/session";

type OpportunitySkill = {
  skill_id: string;
  skill_name: string;
  required_level: number;
};

type CompanyOpportunity = {
  opportunity_id: string;
  title: string;
  company_name: string;
  opportunity_type: string | null;
  department: string | null;
  status: string | null;
  location: string | null;
  arrangement: string | null;
  application_deadline: string | null;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  description: string | null;
  responsibilities: string | null;
  qualifications: string | null;
  open_positions: number | null;
  compensation_min: number | null;
  compensation_max: number | null;
  compensation_type: string | null;
  poster_name: string;
  poster_staff_no: string | null;
  applicant_count: number;
  accepted_count: number;
  pending_count: number;
  rejected_count: number;
  skills: OpportunitySkill[];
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

export default function HrOpportunitiesOversightPage() {
  const [opportunities, setOpportunities] = useState<CompanyOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedOpp, setSelectedOpp] = useState<CompanyOpportunity | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadOpportunities = async () => {
      try {
        const hr = await resolveHrSession();
        if (!hr) {
          if (!cancelled) {
            setErrorMessage("Please sign in with a Company HR account to view opportunities.");
            setLoading(false);
          }
          return;
        }

        const { data: hrProfile } = await supabase
          .from("profile")
          .select("company_id, company_name")
          .eq("user_id", hr.user_id)
          .maybeSingle();

        if (!hrProfile?.company_id) {
          throw new Error("No company is linked to your HR account.");
        }

        const [compRes, teamRes] = await Promise.all([
          supabase
            .from("company")
            .select("company_name")
            .eq("company_id", hrProfile.company_id)
            .maybeSingle(),
          supabase
            .from("profile")
            .select("user_id, full_name, staff_no")
            .eq("company_id", hrProfile.company_id),
        ]);

        const companyName =
          compRes.data?.company_name || hrProfile.company_name || "Your Company";
        const teamProfiles = teamRes.data ?? [];
        const userIds = teamProfiles.map((p) => p.user_id);

        if (userIds.length === 0) {
          if (!cancelled) {
            setOpportunities([]);
            setLoading(false);
          }
          return;
        }

        const posterMap = new Map(
          teamProfiles.map((p) => [
            p.user_id,
            { name: p.full_name || "Recruiter", staff_no: p.staff_no },
          ])
        );

        const { data: oppRows, error: oppErr } = await supabase
          .from("opportunity")
          .select("*, opportunity_skill(required_level, skill(skill_id, skill_name))")
          .in("organizer_id", userIds)
          .order("created_at", { ascending: false });

        if (cancelled) return;
        if (oppErr) throw oppErr;

        const oppIds = (oppRows ?? []).map((o) => o.opportunity_id);
        const appStats = new Map<
          string,
          { total: number; accepted: number; pending: number; rejected: number }
        >();

        if (oppIds.length > 0) {
          const { data: apps } = await supabase
            .from("application")
            .select("opportunity_id, status")
            .in("opportunity_id", oppIds);

          for (const a of apps ?? []) {
            const cur = appStats.get(a.opportunity_id) ?? {
              total: 0,
              accepted: 0,
              pending: 0,
              rejected: 0,
            };
            cur.total += 1;
            if (a.status === "accepted") cur.accepted += 1;
            else if (a.status === "rejected") cur.rejected += 1;
            else cur.pending += 1;
            appStats.set(a.opportunity_id, cur);
          }
        }

        if (cancelled) return;

        setOpportunities(
          (oppRows ?? []).map((o) => {
            const poster = posterMap.get(o.organizer_id);
            const stats = appStats.get(o.opportunity_id) ?? {
              total: 0,
              accepted: 0,
              pending: 0,
              rejected: 0,
            };
            const skills: OpportunitySkill[] = (
              (o.opportunity_skill as unknown as Array<{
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
              opportunity_id: o.opportunity_id,
              title: o.title,
              company_name: companyName,
              opportunity_type: o.opportunity_type ?? null,
              department: o.department ?? null,
              status: o.status ?? null,
              location: o.location ?? null,
              arrangement: o.arrangement ?? null,
              application_deadline: o.application_deadline ?? null,
              start_date: o.start_date ?? null,
              end_date: o.end_date ?? null,
              created_at: o.created_at,
              description: o.description ?? null,
              responsibilities: o.responsibilities ?? null,
              qualifications: o.qualifications ?? null,
              open_positions: o.open_positions ?? null,
              compensation_min: o.compensation_min ?? null,
              compensation_max: o.compensation_max ?? null,
              compensation_type: o.compensation_type ?? null,
              poster_name: poster?.name ?? "Recruiter",
              poster_staff_no: poster?.staff_no ?? null,
              applicant_count: stats.total,
              accepted_count: stats.accepted,
              pending_count: stats.pending,
              rejected_count: stats.rejected,
              skills,
            };
          })
        );
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load company opportunities."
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

  const handleClose = async (opp: CompanyOpportunity) => {
    const confirmed = window.confirm(
      `Close "${opp.title}" posted by ${opp.poster_name}? Students will no longer be able to apply.`
    );
    if (!confirmed) return;

    setBusyId(opp.opportunity_id);
    setErrorMessage("");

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
    }

    setBusyId(null);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Company Opportunities (Oversight)</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review listings published by your company&apos;s recruiters as students see them, and close inactive posts if needed.
        </p>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto px-5 py-3">
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-3">Opportunity</th>
                <th className="px-3 py-3">Posted By (Recruiter)</th>
                <th className="px-3 py-3">Applicants</th>
                <th className="px-3 py-3">Deadline</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Oversight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center text-sm text-slate-500">
                    Loading opportunities...
                  </td>
                </tr>
              ) : opportunities.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center text-sm text-slate-500">
                    No opportunities posted by your company&apos;s recruiters yet.
                  </td>
                </tr>
              ) : (
                opportunities.map((opp) => (
                  <tr key={opp.opportunity_id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-4">
                      <p className="text-sm font-semibold text-slate-900">{opp.title}</p>
                      <p className="text-xs capitalize text-slate-500">
                        {opp.opportunity_type?.replaceAll("_", " ") || "General"}
                        {opp.location ? ` · ${opp.location}` : ""}
                      </p>
                    </td>
                    <td className="px-3 py-4">
                      <p className="text-sm text-slate-800">{opp.poster_name}</p>
                      <p className="font-mono text-xs text-slate-500">
                        {opp.poster_staff_no || "—"}
                      </p>
                    </td>
                    <td className="px-3 py-4 text-sm text-slate-700">{opp.applicant_count}</td>
                    <td className="px-3 py-4 text-sm text-slate-600">
                      {formatDate(opp.application_deadline, "—")}
                    </td>
                    <td className="px-3 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          opp.status === "open"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {opp.status === "open" ? "Published" : opp.status ?? "Closed"}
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
                            disabled={busyId === opp.opportunity_id}
                            onClick={() => handleClose(opp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
                          >
                            <Lock className="h-3.5 w-3.5" /> Close
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Centered Student-View Modal + HR Oversight Report */}
      {selectedOpp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          onClick={() => setSelectedOpp(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-slate-50 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Bar + Simple HR Report */}
            <div className="border-b border-slate-200 bg-white px-6 py-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#102B4E]">
                    Student Preview
                  </span>
                  <span className="text-xs text-slate-500">
                    Live view of how students see this listing
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOpp(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Close preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Compact HR Oversight Report */}
              <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-4">
                <div>
                  <p className="flex items-center gap-1 text-slate-400">
                    <UserRound className="h-3.5 w-3.5" /> Posted By
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-800">{selectedOpp.poster_name}</p>
                  {selectedOpp.poster_staff_no && (
                    <p className="font-mono text-[11px] text-slate-500">
                      {selectedOpp.poster_staff_no}
                    </p>
                  )}
                </div>
                <div>
                  <p className="flex items-center gap-1 text-slate-400">
                    <Users className="h-3.5 w-3.5" /> Applicants
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-800">
                    {selectedOpp.applicant_count} total
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selectedOpp.accepted_count} accepted · {selectedOpp.pending_count} pending
                  </p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-slate-400">
                    <Calendar className="h-3.5 w-3.5" /> Created
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-800">
                    {formatDate(selectedOpp.created_at)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Listing Status</p>
                  <span
                    className={`mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      selectedOpp.status === "open"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {selectedOpp.status === "open" ? "Published" : selectedOpp.status ?? "Closed"}
                  </span>
                </div>
              </div>
            </div>

            {/* Scrollable Student-View Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* Student Header Card */}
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
                    {selectedOpp.status === "open" ? "Apply Now (Preview)" : "Closed"}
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

              {/* Student 2-Column Content Grid */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <div className="space-y-5 lg:col-span-2">
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="text-base font-semibold text-slate-900">
                      About the Opportunity
                    </h3>
                    <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {selectedOpp.description || "No description provided."}
                    </p>
                  </section>

                  {selectedOpp.responsibilities && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <h3 className="text-base font-semibold text-slate-900">
                        Key Responsibilities
                      </h3>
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
                        {selectedOpp.compensation_min !== null &&
                        selectedOpp.compensation_max !== null
                          ? `MYR ${selectedOpp.compensation_min} - ${selectedOpp.compensation_max} (${
                              selectedOpp.compensation_type ?? "Unpaid"
                            })`
                          : "Unspecified"}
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
                        {selectedOpp.skills.map((skill) => (
                          <div key={skill.skill_id} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-800">
                                {skill.skill_name}
                              </span>
                              <span className="font-medium text-[#102B4E]">
                                L{skill.required_level} / 5
                              </span>
                            </div>
                            <div className="grid grid-cols-5 gap-1">
                              {[1, 2, 3, 4, 5].map((lvl) => (
                                <div
                                  key={lvl}
                                  className={`h-2 rounded-full ${
                                    lvl <= skill.required_level ? "bg-[#102B4E]" : "bg-slate-200"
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

            {/* Footer Actions */}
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                >
                  <Lock className="h-4 w-4" /> Close Opportunity
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
