"use client";

import Link from "next/link";
import { useSkillGapAnalysis } from "./useSkillGapAnalysis";

export default function StudentAIAnalysis() {
  const {
    view,
    selectedOpp,
    opportunities,
    filteredModalOpps,
    savedOppIds,
    analyzedMap,
    studentSkills,
    isPageLoading,
    showRoleModal,
    setShowRoleModal,
    modalSearch,
    setModalSearch,
    modalTab,
    setModalTab,
    isAnalyzing,
    skillsOutdated,
    errorMsg,
    statusNote,
    handleSelectRole,
  } = useSkillGapAnalysis();

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            AI Skill Gap Analysis
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Understand where you stand and focus on the skills that matter most.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {selectedOpp && (
            <button
              type="button"
              onClick={() => handleSelectRole(selectedOpp, true)}
              disabled={isAnalyzing}
              className="rounded-lg border border-[#DCE5EE] bg-white px-4 py-2 text-sm font-medium text-[#102B4E] hover:bg-[#F3F7FA] disabled:opacity-50"
            >
              {isAnalyzing ? "Analyzing..." : "Re-analyze"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowRoleModal(true)}
            disabled={isAnalyzing}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
          >
            {isAnalyzing
              ? "Analyzing with AI..."
              : view
              ? "Change target role"
              : "Choose target role"}
          </button>
        </div>
      </div>

      {/* Banners */}
      {!isPageLoading && skillsOutdated && selectedOpp && (
        <div className="flex flex-col justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 sm:flex-row sm:items-center">
          <span>
            Your skills in Profile &amp; Skill Matrix have changed since this
            analysis was saved.
          </span>
          <button
            type="button"
            onClick={() => handleSelectRole(selectedOpp, true)}
            disabled={isAnalyzing}
            className="font-semibold underline hover:text-amber-900"
          >
            Re-analyze now →
          </button>
        </div>
      )}

      {!isPageLoading && studentSkills.length === 0 && (
        <div className="flex flex-col justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 sm:flex-row sm:items-center">
          <span>
            No skills found in your profile yet. Add your skills in Profile &amp;
            Skill Matrix for more accurate AI match scores.
          </span>
          <Link
            href="/student/profile"
            className="font-semibold underline hover:text-amber-900"
          >
            Go to Profile &amp; Skill Matrix →
          </Link>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}
      {statusNote && (
        <div className="rounded-lg border border-[#DCE5EE] bg-white px-4 py-2.5 text-xs text-[#102B4E]">
          {statusNote}
        </div>
      )}

      {/* Main Content */}
      {isPageLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading your AI skill gap analysis...
        </div>
      ) : !view ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            No AI skill gap analysis yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Select an opportunity from the database to compare your skills
            against employer requirements and get a personalized action plan.
          </p>
          <button
            type="button"
            onClick={() => setShowRoleModal(true)}
            className="mt-5 rounded-lg bg-[#102B4E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B1F38]"
          >
            Choose target role
          </button>
        </div>
      ) : (
        <>
          {/* Target Role Summary Card */}
          <div className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs md:flex-row md:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-base font-semibold text-[#102B4E]">
                {view.roleTitle.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {view.roleTitle}
                </h2>
                <p className="text-sm text-slate-500">{view.companyAndType}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-8">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Current Match
                </p>
                <p className="mt-0.5 text-2xl font-bold text-[#102B4E]">
                  {isAnalyzing ? "..." : `${view.currentMatch}%`}
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Potential Match
                </p>
                <p className="mt-0.5 text-2xl font-bold text-emerald-600">
                  {isAnalyzing ? "..." : `${view.potentialMatch}%`}
                </p>
              </div>

              <span
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  view.skillGapsCount === 0
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {view.skillGapsCount === 0
                  ? "Good to go!"
                  : `${view.skillGapsCount} skill gaps`}
              </span>
            </div>
          </div>

          {/* Middle 2-Column Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Your skills vs. role requirements */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Your skills vs. role requirements
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Proficiency level · 1 Beginner to 5 Expert
                </p>
              </div>

              <div className="mt-4 flex items-center gap-5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#102B4E]" />
                  <span>Your level</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
                  <span>Required level</span>
                </div>
              </div>

              <div className="mt-6 space-y-5">
                {view.skillsComparison.map((item) => {
                  const isMet = item.userLevel >= item.requiredLevel;
                  const yourBarWidth = `${(item.userLevel / 5) * 100}%`;
                  const requiredBarWidth = `${(item.requiredLevel / 5) * 100}%`;

                  return (
                    <div
                      key={item.skill}
                      className="grid grid-cols-12 items-center gap-4"
                    >
                      <span className="col-span-3 text-sm font-medium text-slate-700">
                        {item.skill}
                      </span>

                      <div className="col-span-7 space-y-1.5">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#102B4E] transition-all duration-300"
                            style={{ width: yourBarWidth }}
                          />
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-rose-500 transition-all duration-300"
                            style={{ width: requiredBarWidth }}
                          />
                        </div>
                      </div>

                      <span
                        className={`col-span-2 text-right text-xs font-semibold ${
                          isMet ? "text-emerald-600" : "text-amber-600"
                        }`}
                      >
                        {item.userLevel} / {item.requiredLevel}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <p className="text-xs text-slate-400">
                  Based on your skill profile and published role requirements.
                  Updated {view.updatedAt}.
                </p>
              </div>
            </div>

            {/* Your focused action plan */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Your focused action plan
                </h3>

                <span
                  className={`mt-3 inline-block rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${
                    view.skillGapsCount === 0
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {view.actionPlan.priorityLabel}
                </span>

                <div className="mt-4 divide-y divide-slate-100">
                  {view.actionPlan.steps.map((step, index) => (
                    <div key={index} className="py-3.5 first:pt-0">
                      <h4 className="text-sm font-semibold text-slate-900">
                        {step.title}
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        {step.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Estimated learning time</span>
                  <span className="font-semibold text-slate-900">
                    {view.actionPlan.estimatedHours} hours
                  </span>
                </div>

                {view.skillGapsCount === 0 ? (
                  <Link
                    href={`/student/opportunities/${view.opportunityId}`}
                    className="mt-4 block w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-emerald-700"
                  >
                    Good to go — Apply now →
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="mt-4 w-full rounded-lg bg-[#102B4E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B1F38]"
                  >
                    + Add plan to milestones
                  </button>
                )}

                <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
                  AI recommendations guide your learning. They do not guarantee
                  interview or hiring outcomes.
                </p>
              </div>
            </div>
          </div>

          {/* Recommended learning resources */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Recommended learning resources
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Practical, prioritized steps to close your skill gaps
                </p>
              </div>

              <a
                href="#"
                className="text-xs font-medium text-[#102B4E] hover:text-[#102B4E]"
              >
                View learning plan →
              </a>
            </div>

          {view.recommendedResources.length === 0 ? (
            <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              You&apos;re all set! You already meet all skill requirements for
              this role — no extra learning resources needed.
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Learning Resource</th>
                    <th className="px-4 py-3">Skill</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Next Step</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {view.recommendedResources.map((res, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="px-4 py-4">
                        <p className="font-medium text-slate-900">{res.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {res.meta}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        {res.skill}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        {res.time}
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
                          {res.priority}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <a
                          href={res.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {res.actionLabel} ↗
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          </div>
        </>
      )}

      {/* Modal to choose Target Role */}
      {showRoleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Choose Target Role to Analyze
              </h3>
              <button
                type="button"
                onClick={() => setShowRoleModal(false)}
                className="text-sm text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Search open roles or jump straight to your saved or analyzed ones.
            </p>

            <input
              type="text"
              value={modalSearch}
              onChange={(e) => setModalSearch(e.target.value)}
              placeholder="Search by role title, department, or skill..."
              className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#102B4E]"
            />

            <div className="mt-3 flex gap-2">
              {[
                { key: "all", label: `All Open (${opportunities.length})` },
                { key: "saved", label: `Saved (${savedOppIds.length})` },
                {
                  key: "analyzed",
                  label: `Analyzed (${Object.keys(analyzedMap).length})`,
                },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() =>
                    setModalTab(tab.key as "all" | "saved" | "analyzed")
                  }
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    modalTab === tab.key
                      ? "bg-[#102B4E] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto">
              {filteredModalOpps.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No matching opportunities found.
                </p>
              ) : (
                filteredModalOpps.map((opp) => {
                  const isSaved = savedOppIds.includes(opp.opportunity_id);
                  const savedScore = analyzedMap[opp.opportunity_id];

                  return (
                    <button
                      key={opp.opportunity_id}
                      type="button"
                      onClick={() => handleSelectRole(opp)}
                      className="w-full rounded-lg border border-slate-200 p-3.5 text-left transition hover:border-[#102B4E] hover:bg-white/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {opp.title}
                        </p>
                        <div className="flex shrink-0 gap-1.5">
                          {isSaved && (
                            <span className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-[#102B4E]">
                              Saved
                            </span>
                          )}
                          {savedScore !== undefined && (
                            <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                              {savedScore}% match
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="mt-0.5 text-xs text-slate-500">
                        {opp.department || "Partner Organization"} ·{" "}
                        {opp.opportunity_type || "Opportunity"}
                      </p>

                      {opp.required_skills.length > 0 && (
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          Skills:{" "}
                          {opp.required_skills
                            .map((s) => `${s.skill} (Lv ${s.required_level})`)
                            .join(", ")}
                        </p>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
