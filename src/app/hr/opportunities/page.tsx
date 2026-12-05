"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, Lock, Building2, X, Users, MapPin, Calendar } from "lucide-react";
import {
  loadB2BState,
  closeMockCompanyOpportunity,
  type MockB2BState,
  type MockCompanyOpportunity,
} from "@/lib/mock-b2b-store";

export default function HrOpportunitiesOversightPage() {
  const [state, setState] = useState<MockB2BState>({
    companies: [],
    staff: [],
    opportunities: [],
  });
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [selectedOpp, setSelectedOpp] = useState<MockCompanyOpportunity | null>(null);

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

  const companyOpps = useMemo(
    () => state.opportunities.filter((o) => o.company_id === selectedCompanyId),
    [state.opportunities, selectedCompanyId]
  );

  const handleClose = (opp: MockCompanyOpportunity) => {
    const confirmed = window.confirm(
      `Close "${opp.title}" posted by ${opp.posted_by_name}? Students will no longer be able to apply.`
    );
    if (!confirmed) return;

    const next = closeMockCompanyOpportunity(opp.opportunity_id);
    setState(next);
    setSelectedOpp((prev) =>
      prev && prev.opportunity_id === opp.opportunity_id ? { ...prev, status: "closed" } : prev
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Company Opportunities (Oversight)</h1>
          <p className="mt-1 text-sm text-slate-500">
            Review listings published by your company&apos;s recruiters and close inactive posts if needed.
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
              {companyOpps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center text-sm text-slate-500">
                    No opportunities posted by this company&apos;s recruiters yet.
                  </td>
                </tr>
              ) : (
                companyOpps.map((opp) => (
                  <tr key={opp.opportunity_id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-4">
                      <p className="text-sm font-semibold text-slate-900">{opp.title}</p>
                      <p className="text-xs text-slate-500">
                        {opp.category} · {opp.location} ({opp.arrangement})
                      </p>
                    </td>
                    <td className="px-3 py-4">
                      <p className="text-sm text-slate-800">{opp.posted_by_name}</p>
                      <p className="font-mono text-xs text-slate-500">{opp.posted_by_staff_no}</p>
                    </td>
                    <td className="px-3 py-4 text-sm text-slate-700">{opp.applicants_count}</td>
                    <td className="px-3 py-4 text-sm text-slate-600">{opp.deadline}</td>
                    <td className="px-3 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          opp.status === "open"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {opp.status === "open" ? "Published" : "Closed"}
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
                            onClick={() => handleClose(opp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 cursor-pointer"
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

      {selectedOpp && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setSelectedOpp(null)}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{selectedOpp.title}</h2>
                <p className="text-xs text-slate-500">
                  Posted by {selectedOpp.posted_by_name} ({selectedOpp.posted_by_staff_no})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOpp(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm">
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-blue-50 px-2.5 py-1 font-medium text-blue-700">
                  {selectedOpp.category}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                  <MapPin className="h-3.5 w-3.5" /> {selectedOpp.location} · {selectedOpp.arrangement}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                  <Users className="h-3.5 w-3.5" /> {selectedOpp.applicants_count} applicants
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                  <Calendar className="h-3.5 w-3.5" /> Due {selectedOpp.deadline}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Description
                </p>
                <p className="mt-2 leading-relaxed text-slate-700">{selectedOpp.description}</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
              {selectedOpp.status === "open" && (
                <button
                  type="button"
                  onClick={() => handleClose(selectedOpp)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 cursor-pointer"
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
