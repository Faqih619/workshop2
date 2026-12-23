"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Code2,
  ExternalLink,
  FileCode2,
  FileText,
  GitBranch,
  Link2,
  Pencil,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { useVerification } from "./useVerification";

function getPreviewHost(url: string): string | null {
  try {
    return new URL(url.trim()).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: "bg-[#102B4E]",
  JavaScript: "bg-amber-400",
  CSS: "bg-violet-600",
  HTML: "bg-orange-500",
  Python: "bg-emerald-500",
  Java: "bg-rose-500",
  "C++": "bg-pink-600",
  SQL: "bg-cyan-600",
};

function getLangColor(lang: string, index: number): string {
  if (LANG_COLORS[lang]) return LANG_COLORS[lang];
  const fallback = [
    "bg-indigo-500",
    "bg-[#102B4E]",
    "bg-sky-500",
    "bg-fuchsia-500",
  ];
  return fallback[index % fallback.length];
}

function formatUpdatedDate(dateStr: string | null): string {
  if (!dateStr) return "Recently updated";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "Recently updated";
  return `Updated ${d.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  })}`;
}

export default function StudentVerification() {
  const {
    loading,
    githubProfileUrl,
    setGithubProfileUrl,
    editingGithubProfile,
    setEditingGithubProfile,
    saveGithubProfile,
    repoUrlInput,
    setRepoUrlInput,
    crawling,
    githubError,
    githubSuccess,
    githubProjects,
    getOwnershipRole,
    applications,
    activeApp,
    matchingMilestones,
    deliverables,
    selectedAppId,
    handleSelectApplication,
    selectedMilestoneId,
    setSelectedMilestoneId,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    outcomes,
    setOutcomes,
    evidenceItems,
    linkInput,
    setLinkInput,
    evidenceError,
    submittingRequest,
    employerMsg,
    employerError,
    handleCrawlGitHub,
    handleRemoveGitHubProject,
    handleAddFiles,
    handleAddLink,
    handleAttachGitHubEvidence,
    handleRemoveEvidence,
    handleSubmitDeliverable,
  } = useVerification();

  const [activeTab, setActiveTab] = useState<"employer" | "github">("employer");
  const [confirmed, setConfirmed] = useState(false);

  const pendingDeliverables = deliverables.filter((d) => {
    const status = (d.submission_status || "pending").toLowerCase();
    return (
      !d.verified_flag &&
      status !== "verified" &&
      status !== "approved" &&
      status !== "rejected"
    );
  });

  const hasSubmitted = pendingDeliverables.length > 0;
  const typingPreviewHost = getPreviewHost(linkInput);

  const isFormComplete = Boolean(
      selectedAppId &&
        selectedMilestoneId &&
        startDate &&
        endDate &&
        outcomes.trim().length > 0 &&
        evidenceItems.length > 0 &&
        confirmed
    );

  return (
    <div className="space-y-6">
      {/* Clean Aligned Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Verification Request
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Submit deliverables for employer review, or crawl a GitHub repo for
            instant tool verification.
          </p>
        </div>

        <Link
          href="/student/portfolio"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <ShieldCheck className="h-4 w-4 text-[#102B4E]" />
          View verified portfolio
        </Link>
      </div>

      {/* Sleek Segmented Pill Tabs */}
      <div className="inline-flex rounded-xl border border-slate-200/80 bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setActiveTab("employer")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "employer"
              ? "bg-white text-[#102B4E] shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Employer Verification
          {hasSubmitted && (
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#102B4E]">
              {pendingDeliverables.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("github")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === "github"
              ? "bg-white text-[#102B4E] shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Code2 className="h-4 w-4" />
          GitHub Project Scan
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              activeTab === "github"
                ? "bg-white text-[#102B4E]"
                : "bg-slate-200/80 text-slate-600"
            }`}
          >
            {githubProjects.length}
          </span>
        </button>
      </div>

      {/* =========================================================
          TAB 1: EMPLOYER VERIFICATION
         ========================================================= */}
      {activeTab === "employer" ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
          {/* LEFT COLUMN (2/3) */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Verification request
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Only accepted or ongoing opportunities are eligible for
                  employer verification.
                </p>
              </div>
              <span className="text-xs font-medium text-slate-500">
                {hasSubmitted ? "In employer review" : "Not submitted"}
              </span>
            </div>

            {/* Subtle Small Stepper */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-slate-100 py-2.5 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
                  hasSubmitted
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                <span
                  className={`flex h-3.5 w-3.5 items-center justify-center rounded-full text-[9px] font-bold ${
                    hasSubmitted
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-500 text-white"
                  }`}
                >
                  1
                </span>
                Upload evidence
              </span>
              <span className="text-slate-300">›</span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
                  hasSubmitted
                    ? "bg-white text-[#102B4E]"
                    : "bg-slate-50 text-slate-400"
                }`}
              >
                <span
                  className={`flex h-3.5 w-3.5 items-center justify-center rounded-full text-[9px] font-bold ${
                    hasSubmitted
                      ? "bg-[#102B4E] text-white"
                      : "bg-slate-300 text-white"
                  }`}
                >
                  2
                </span>
                Employer review
              </span>
              <span className="text-slate-300">›</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-0.5 font-medium text-slate-400">
                <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-slate-300 text-[9px] font-bold text-white">
                  3
                </span>
                Employer decision
              </span>
            </div>

            {applications.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
                <FileText className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm font-medium text-slate-700">
                  No accepted or ongoing opportunities yet
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Once an employer accepts your application, it will appear here
                  so you can submit deliverables for verification.
                </p>
                <Link
                  href="/student/applications"
                  className="mt-4 inline-block rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Check Application Tracker →
                </Link>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitDeliverable}
                className="mt-5 space-y-4"
              >
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Opportunity / contribution
                  </label>
                  <select
                    value={selectedAppId}
                    onChange={(e) => handleSelectApplication(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#102B4E]"
                  >
                    {applications.map((app) => (
                      <option
                        key={app.application_id}
                        value={app.application_id}
                      >
                        {app.opportunity_title}
                        {app.duration_hours ? ` (${app.duration_hours} hrs)` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Date Pickers + Locked Record Type */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Start date
                    </label>
                    <input
                      type="date"
                      required
                      value={startDate}
                      min={activeApp?.start_date || undefined}
                      max={activeApp?.end_date || undefined}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#102B4E]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      End date
                    </label>
                    <input
                      type="date"
                      required
                      value={endDate}
                      min={startDate || activeApp?.start_date || undefined}
                      max={activeApp?.end_date || undefined}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#102B4E]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700">
                      Record type
                    </label>
                    <div className="w-full cursor-not-allowed select-none truncate rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500">
                      {activeApp?.opportunity_type || "Opportunity deliverable"}
                    </div>
                  </div>
                </div>

                {activeApp?.duration_hours && (
                  <p className="text-[11px] text-slate-400">
                    Opportunity duration: {activeApp.duration_hours} hours
                    {activeApp.start_date && activeApp.end_date
                      ? ` (${activeApp.start_date} to ${activeApp.end_date})`
                      : ""}
                  </p>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Milestone *
                  </label>
                  {matchingMilestones.length > 0 ? (
                    <select
                      required
                      value={selectedMilestoneId}
                      onChange={(e) => setSelectedMilestoneId(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#102B4E]"
                    >
                      <option value="">Select a milestone to submit for</option>
                      {matchingMilestones.map((m) => (
                        <option key={m.milestone_id} value={m.milestone_id}>
                          {m.title}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      No milestones have been created for this opportunity yet.
                      Your employer supervisor needs to configure milestones in
                      Milestone Tracker first.
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Deliverables and outcomes
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={outcomes}
                    onChange={(e) => setOutcomes(e.target.value)}
                    placeholder="Describe your completed deliverables, features built, and outcomes..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#102B4E]"
                  />
                </div>

                {/* Evidence: File Picker + Link Adder + Quick-Attach GitHub Repo */}
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-700">
                    Evidence ({evidenceItems.length})
                  </label>

                  {evidenceItems.length > 0 && (
                    <div className="mb-3 space-y-2">
                      {evidenceItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-[#102B4E]">
                              {item.kind === "file" ? (
                                <FileText className="h-4 w-4" />
                              ) : (
                                <Link2 className="h-4 w-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-800">
                                {item.label}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {item.kind === "file"
                                  ? `File · ${item.sizeText}`
                                  : item.url}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            {item.kind === "link" && item.url && (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-[#102B4E] hover:underline"
                              >
                                Open
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveEvidence(item.id)}
                              className="text-slate-400 hover:text-rose-600"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/40 p-4">
                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs transition hover:bg-slate-50">
                      <span className="flex items-center gap-2 font-medium text-slate-700">
                        <Upload className="h-4 w-4 text-[#102B4E]" />
                        Click to choose file (PDF, ZIP, image, video)
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Browse laptop
                      </span>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,.zip,.png,.jpg,.jpeg,.mp4,.docx"
                        onChange={(e) => {
                          handleAddFiles(e.target.files);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                    </label>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="url"
                        value={linkInput}
                        onChange={(e) => setLinkInput(e.target.value)}
                        placeholder="Or paste evidence URL (https://github.com/..., Figma, Drive)"
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#102B4E]"
                      />
                      <button
                        type="button"
                        onClick={handleAddLink}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add link
                      </button>
                    </div>

                    {/* Quick-attach from scanned GitHub repos (Top 3 + Dropdown if many!) */}
                    {githubProjects.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-[11px] font-medium text-slate-500">
                          Attach from GitHub Scan:
                        </span>

                        {/* Top 3 most recent repos as quick chips */}
                        {githubProjects.slice(0, 3).map((project) => {
                          const alreadyAdded = evidenceItems.some(
                            (e) =>
                              e.url?.toLowerCase() ===
                              project.repo_url.toLowerCase()
                          );
                          return (
                            <button
                              key={project.project_id}
                              type="button"
                              disabled={alreadyAdded}
                              onClick={() =>
                                handleAttachGitHubEvidence(project)
                              }
                              className="inline-flex max-w-[200px] items-center gap-1 truncate rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-[#B8CADB] hover:bg-white/50 hover:text-[#102B4E] disabled:cursor-default disabled:border-emerald-200 disabled:bg-emerald-50 disabled:text-emerald-700"
                            >
                              <span className="truncate">
                                {alreadyAdded
                                  ? `✓ ${project.repo_name}`
                                  : `+ ${project.repo_name}`}
                              </span>
                            </button>
                          );
                        })}

                        {/* Dropdown if student has more than 3 scanned repos */}
                        {githubProjects.length > 3 && (
                          <select
                            defaultValue=""
                            onChange={(e) => {
                              const found = githubProjects.find(
                                (p) => p.project_id === e.target.value
                              );
                              if (found) handleAttachGitHubEvidence(found);
                              e.target.value = "";
                            }}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 outline-none hover:border-[#B8CADB] focus:border-[#102B4E]"
                          >
                            <option value="" disabled>
                              + More repos ({githubProjects.length - 3}) ▾
                            </option>
                            {githubProjects.slice(3).map((project) => {
                              const alreadyAdded = evidenceItems.some(
                                (e) =>
                                  e.url?.toLowerCase() ===
                                  project.repo_url.toLowerCase()
                              );
                              return (
                                <option
                                  key={project.project_id}
                                  value={project.project_id}
                                  disabled={alreadyAdded}
                                >
                                  {alreadyAdded ? "✓ " : ""}
                                  {project.repo_name}
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </div>
                    )}

                    {typingPreviewHost && (
                      <div className="flex items-center justify-between rounded-lg border border-[#E8EEF4] bg-white/60 px-3 py-2 text-[11px]">
                        <span className="truncate text-[#102B4E]">
                          Link preview: <strong>{typingPreviewHost}</strong> —{" "}
                          {linkInput.trim()}
                        </span>
                        <a
                          href={linkInput.trim()}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-2 shrink-0 font-semibold text-[#102B4E] hover:underline"
                        >
                          Test link ↗
                        </a>
                      </div>
                    )}

                    {evidenceError && (
                      <p className="text-xs text-rose-600">{evidenceError}</p>
                    )}
                  </div>
                </div>

                {/* Locked Verifying Organization */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Verifying organization
                  </label>
                  <div className="w-full cursor-not-allowed select-none rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500">
                    {activeApp?.department || "Partner Employer"}
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#102B4E]"
                  />
                  I confirm these deliverables are my work and the evidence is
                  accurate.
                </label>

                {employerError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {employerError}
                  </p>
                )}
                {employerMsg && (
                  <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                    {employerMsg}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={!isFormComplete || submittingRequest}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#102B4E] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#0B1F38] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    <Upload className="h-4 w-4" />
                    {submittingRequest
                      ? "Uploading & submitting..."
                      : "Submit verification request"}
                  </button>

                  {!isFormComplete && (
                    <span className="text-[11px] text-slate-400">
                      Fill all fields &amp; attach evidence to submit
                    </span>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* RIGHT COLUMN (1/3) */}
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                Verification status guide
              </h3>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <span className="w-16 shrink-0 rounded bg-emerald-50 px-2 py-0.5 text-center font-semibold text-emerald-700">
                    Verified
                  </span>
                  <p className="text-slate-500">
                    Employer confirmed the record and issued a verified badge.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-16 shrink-0 rounded bg-white px-2 py-0.5 text-center font-semibold text-[#102B4E]">
                    Pending
                  </span>
                  <p className="text-slate-500">
                    Request submitted; employer review, rating or decision
                    pending.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-16 shrink-0 rounded bg-rose-50 px-2 py-0.5 text-center font-semibold text-rose-700">
                    Rejected
                  </span>
                  <p className="text-slate-500">
                    Employer declined verification after final review.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                Current review timeline
              </h3>
              <span
                className={`mt-2 inline-block rounded px-2 py-0.5 text-[10px] font-semibold ${
                  hasSubmitted
                    ? "bg-amber-50 text-amber-700"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {hasSubmitted
                  ? `${pendingDeliverables.length} awaiting employer review`
                  : "Not yet submitted"}
              </span>

              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      hasSubmitted ? "text-emerald-600" : "text-slate-300"
                    }`}
                  />
                  <div>
                    <p
                      className={`font-medium ${
                        hasSubmitted ? "text-slate-800" : "text-slate-400"
                      }`}
                    >
                      Request submitted
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Evidence files &amp; links attached
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Clock
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      hasSubmitted ? "text-[#102B4E]" : "text-slate-300"
                    }`}
                  />
                  <div>
                    <p
                      className={`font-medium ${
                        hasSubmitted ? "text-slate-800" : "text-slate-400"
                      }`}
                    >
                      Employer reviews submission
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Supervisor verifies deliverables
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Star className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                  <div>
                    <p className="font-medium text-slate-400">
                      Employer rates &amp; decides
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Approved records move to Verified Portfolio
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                What counts as evidence?
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  Final files or source repository
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  Demo or product walkthrough
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  Acceptance criteria &amp; your role
                </li>
              </ul>
              <p className="mt-3 text-[11px] text-slate-400">
                Never upload confidential employer information without
                permission.
              </p>
            </div>
          </div>
        </div>
      ) : (

        /* =========================================================
           TAB 2: SIDE-BY-SIDE SCANNER + LATEST REPO, THEN 3-PER-ROW
           ========================================================= */
        <div className="space-y-5">
          {/* ROW 1: Left (Dark Navy Scanner) | Right (Latest Crawled Repo) */}
          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
            {/* LEFT (4 cols): Clean White Scanner Card */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <GitBranch className="h-3.5 w-3.5 text-[#102B4E]" />
                    My GitHub Profile
                  </span>
                  {!editingGithubProfile && (
                    <button
                      type="button"
                      onClick={() => setEditingGithubProfile(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#102B4E] hover:underline"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                  )}
                </div>

                {editingGithubProfile ? (
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="url"
                      value={githubProfileUrl}
                      onChange={(e) => setGithubProfileUrl(e.target.value)}
                      placeholder="https://github.com/your-username"
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#102B4E]"
                    />
                    <button
                      type="button"
                      onClick={saveGithubProfile}
                      className="rounded-lg bg-[#102B4E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38]"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <div className="mt-2.5 truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    {githubProfileUrl}
                  </div>
                )}

                <form onSubmit={handleCrawlGitHub} className="mt-5 space-y-3">
                  <label className="block text-xs font-semibold text-slate-800">
                    Verify a GitHub repository
                  </label>
                  <input
                    type="url"
                    value={repoUrlInput}
                    onChange={(e) => setRepoUrlInput(e.target.value)}
                    placeholder="https://github.com/owner/repository"
                    className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-xs text-slate-700 outline-none focus:border-[#102B4E]"
                  />
                  <button
                    type="submit"
                    disabled={crawling}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#102B4E] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0B1F38] disabled:opacity-50"
                  >
                    <Code2 className="h-4 w-4" />
                    {crawling ? "Crawling..." : "Crawl & Verify"}
                  </button>
                </form>
              </div>

              {(githubError || githubSuccess) && (
                <div className="mt-4">
                  {githubError && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                      {githubError}
                    </div>
                  )}
                  {githubSuccess && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-700">
                      {githubSuccess}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* RIGHT (8 cols): Latest Crawled Repo Card (Side by Side!) */}
            <div className="lg:col-span-8">
              {loading ? (
                <div className="flex h-full items-center justify-center rounded-xl border border-slate-200 bg-white p-10 text-sm text-slate-400">
                  Loading verified GitHub repositories...
                </div>
              ) : githubProjects.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <Code2 className="h-8 w-8 text-slate-300" />
                  <h3 className="mt-3 text-sm font-semibold text-slate-800">
                    No GitHub repositories scanned yet
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-slate-400">
                    Save your GitHub profile on the left and paste any project
                    repository you own or contributed to!
                  </p>
                </div>
              ) : (
                (() => {
                  const latest = githubProjects[0];
                  const roleLabel = getOwnershipRole(latest.repo_name);
                  const isOwner = roleLabel === "Verified Owner";

                  return (
                    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition duration-200 hover:border-[#B8CADB] hover:shadow-md">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                                Latest
                              </span>
                              <a
                                href={latest.repo_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 truncate text-base font-semibold text-slate-900 hover:text-[#102B4E]"
                              >
                                {latest.repo_name}
                                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              </a>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                  isOwner
                                    ? "bg-white text-[#102B4E]"
                                    : "bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                {roleLabel}
                              </span>
                            </div>

                            <p className="mt-2 text-xs leading-relaxed text-slate-500">
                              {latest.description || "Public GitHub repository"}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveGitHubProject(latest.project_id)
                            }
                            title="Remove repository"
                            className="shrink-0 rounded-lg border border-slate-200 p-1.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {latest.detected_tools.map((tool) => (
                            <span
                              key={tool}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                            >
                              {tool}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="mt-5 border-t border-slate-100 pt-3.5">
                        {latest.languages.length > 0 && (
                          <>
                            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                              {latest.languages.map((lang, langIdx) => (
                                <div
                                  key={lang.name}
                                  title={`${lang.name}: ${lang.percent}%`}
                                  className={`h-full ${getLangColor(
                                    lang.name,
                                    langIdx
                                  )}`}
                                  style={{ width: `${lang.percent}%` }}
                                />
                              ))}
                            </div>

                            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
                              {latest.languages.map((lang, langIdx) => (
                                <span
                                  key={lang.name}
                                  className="inline-flex items-center gap-1.5"
                                >
                                  <span
                                    className={`h-2 w-2 rounded-full ${getLangColor(
                                      lang.name,
                                      langIdx
                                    )}`}
                                  />
                                  <strong className="font-medium text-slate-800">
                                    {lang.name}
                                  </strong>{" "}
                                  {lang.percent}%
                                </span>
                              ))}
                            </div>
                          </>
                        )}

                        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <FileCode2 className="h-3.5 w-3.5" />
                            {latest.file_count} files crawled
                          </span>
                          <span>{formatUpdatedDate(latest.last_updated)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>

          {/* ROW 2+: Remaining Repos (3 cards per row) */}
          {githubProjects.length > 1 && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {githubProjects.slice(1).map((project) => {
                const roleLabel = getOwnershipRole(project.repo_name);
                const isOwner = roleLabel === "Verified Owner";

                return (
                  <div
                    key={project.project_id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition duration-200 hover:border-[#B8CADB] hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <a
                            href={project.repo_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex max-w-full items-center gap-1.5 truncate text-sm font-semibold text-slate-900 hover:text-[#102B4E]"
                          >
                            <span className="truncate">{project.repo_name}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          </a>

                          <div className="mt-1.5">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                isOwner
                                  ? "bg-white text-[#102B4E]"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {roleLabel}
                            </span>
                          </div>

                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">
                            {project.description || "Public GitHub repository"}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveGitHubProject(project.project_id)
                          }
                          title="Remove repository"
                          className="shrink-0 rounded-lg border border-slate-200 p-1.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {project.detected_tools.slice(0, 5).map((tool) => (
                          <span
                            key={tool}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {tool}
                          </span>
                        ))}
                        {project.detected_tools.length > 5 && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                            +{project.detected_tools.length - 5}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 border-t border-slate-100 pt-3.5">
                      {project.languages.length > 0 && (
                        <>
                          <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            {project.languages.map((lang, langIdx) => (
                              <div
                                key={lang.name}
                                title={`${lang.name}: ${lang.percent}%`}
                                className={`h-full ${getLangColor(
                                  lang.name,
                                  langIdx
                                )}`}
                                style={{ width: `${lang.percent}%` }}
                              />
                            ))}
                          </div>

                          <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600">
                            {project.languages.map((lang, langIdx) => (
                              <span
                                key={lang.name}
                                className="inline-flex items-center gap-1"
                              >
                                <span
                                  className={`h-2 w-2 rounded-full ${getLangColor(
                                    lang.name,
                                    langIdx
                                  )}`}
                                />
                                <strong className="font-medium text-slate-800">
                                  {lang.name}
                                </strong>{" "}
                                {lang.percent}%
                              </span>
                            ))}
                          </div>
                        </>
                      )}

                      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <FileCode2 className="h-3.5 w-3.5" />
                          {project.file_count} files crawled
                        </span>
                        <span>{formatUpdatedDate(project.last_updated)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
