"use client";

import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Clock,
  Code2,
  Download,
  ExternalLink,
  FileCheck,
  FileCode2,
  FileText,
  FolderGit2,
  Layers,
  Share2,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import { usePortfolio } from "./usePortfolio";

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

export default function StudentPortfolio() {
  const {
    loading,
    activeTab,
    setActiveTab,
    verifiedDeliverables,
    pendingDeliverables,
    githubProjects,
    getOwnershipRole,
    stats,
    userFullName,
    copiedToast,
    handleSharePortfolio,
    selectedEvidence,
    setSelectedEvidence,
    studentId,
  } = usePortfolio();

  const showEmployerRecords = activeTab !== "GitHub Repos";
  const showGithubRecords =
    activeTab === "All records" ||
    activeTab === "Projects" ||
    activeTab === "GitHub Repos";

  const filteredEmployer = verifiedDeliverables.filter((item) => {
    const type = item.opportunity_type.toLowerCase();
    if (activeTab === "All records") return true;
    if (activeTab === "Internships") return type.includes("intern");
    if (activeTab === "Hackathons") return type.includes("hackathon");
    if (activeTab === "Projects")
      return !type.includes("intern") && !type.includes("hackathon");
    return false;
  });

  const latestRatedDeliverable = verifiedDeliverables.find(
    (d) => d.rating !== null && d.rating >= 4
  );

  const visibleCount =
    (showEmployerRecords ? filteredEmployer.length : 0) +
    (showGithubRecords ? githubProjects.length : 0);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Verified Portfolio
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {userFullName}&apos;s work, backed by employer verification and
            scanned GitHub repositories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {studentId && (
            <Link
              href={`/portfolio/${studentId}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              Preview public profile
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}

          <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:flex-nowrap">
          <button
            type="button"
            onClick={handleSharePortfolio}
            className="inline-flex w-[136px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#102B4E] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0B1F38]"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" />
            <span>{copiedToast ? "Link copied!" : "Share portfolio"}</span>
          </button>
          </div>
          
          <Link
            href="/student/resume"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export to Resume
          </Link>
        </div>
      </div>

      {/* Top 4 Metric Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Verified records
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#102B4E]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {stats.totalVerifiedRecords}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {verifiedDeliverables.length} employer · {githubProjects.length}{" "}
            GitHub
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Portfolio score
            </span>
            <Layers className="h-4 w-4 text-[#102B4E]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {stats.portfolioScore} / 100
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Based on verified evidence &amp; code
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Employer rating
            </span>
            <Star className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {stats.averageRating}{" "}
            <span className="text-sm font-normal text-slate-400">/ 5</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Average deliverable rating
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Verification badges
            </span>
            <ShieldCheck className="h-4 w-4 text-[#102B4E]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {stats.totalBadges}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Authentic proofs of competence
          </p>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (8 cols): Verified Achievements */}
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Verified achievements
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Approved employer records and GitHub-scanned projects with
                  tool proof.
                </p>
              </div>

              <Link
                href="/student/verification"
                className="text-xs font-semibold text-[#102B4E] hover:underline"
              >
                Manage records →
              </Link>
            </div>

            {/* Filter Tabs */}
            <div className="mt-4 flex flex-wrap gap-2 border-b border-slate-100 pb-3">
              {[
                { label: "All records", count: stats.totalVerifiedRecords },
                {
                  label: "Internships",
                  count: verifiedDeliverables.filter((i) =>
                    i.opportunity_type.toLowerCase().includes("intern")
                  ).length,
                },
                {
                  label: "Projects",
                  count:
                    verifiedDeliverables.filter((i) => {
                      const t = i.opportunity_type.toLowerCase();
                      return !t.includes("intern") && !t.includes("hackathon");
                    }).length + githubProjects.length,
                },
                {
                  label: "Hackathons",
                  count: verifiedDeliverables.filter((i) =>
                    i.opportunity_type.toLowerCase().includes("hackathon")
                  ).length,
                },
                { label: "GitHub Repos", count: githubProjects.length },
              ].map((tab) => (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => setActiveTab(tab.label)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activeTab === tab.label
                      ? "bg-white font-semibold text-[#102B4E]"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>

            {/* Records List */}
            <div className="mt-5 space-y-4">
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Loading verified achievements...
                </div>
              ) : visibleCount === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center">
                  <Award className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No verified records in this category yet
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-slate-400">
                    Submit deliverables for employer sign-off or scan a GitHub
                    project in Verification Request!
                  </p>
                  <Link
                    href="/student/verification"
                    className="mt-4 inline-block rounded-lg bg-[#102B4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38]"
                  >
                    Go to Verification Request →
                  </Link>
                </div>
              ) : (
                <>
                  {/* Employer Verified Records */}
                  {showEmployerRecords &&
                    filteredEmployer.map((item) => (
                      <div
                        key={item.deliverable_id}
                        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-[#B8CADB] hover:shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-3.5">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[#102B4E]">
                              <FileCheck className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-sm font-semibold text-slate-900">
                                {item.title}
                              </h3>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {item.organization}
                              </p>
                            </div>
                          </div>

                          <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-600">
                            {item.opportunity_type}
                          </span>
                        </div>

                        {item.employer_feedback && (
                          <p className="mt-3 text-xs leading-relaxed text-slate-600">
                            &quot;{item.employer_feedback}&quot;
                          </p>
                        )}

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Employer Verified
                            </span>
                            {item.rating !== null && (
                              <span className="flex items-center gap-1 font-semibold text-amber-600">
                                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                                {item.rating} / 5
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedEvidence(item)}
                            className="inline-flex items-center gap-1 font-semibold text-[#102B4E] hover:underline"
                          >
                            View evidence &amp; issuer →
                          </button>
                        </div>
                      </div>
                    ))}

                  {/* GitHub Verified Projects */}
                  {showGithubRecords &&
                    githubProjects.map((gh) => {
                      const roleLabel = getOwnershipRole(gh.repo_name);
                      const isOwner = roleLabel === "Verified Owner";

                      return (
                        <div
                          key={gh.project_id}
                          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-[#B8CADB] hover:shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-start gap-3.5">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                                <FolderGit2 className="h-5 w-5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <a
                                    href={gh.repo_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-sm font-semibold text-slate-900 hover:text-[#102B4E]"
                                  >
                                    {gh.repo_name}
                                    <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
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
                                <p className="mt-1 text-xs text-slate-500">
                                  {gh.description ||
                                    "Public GitHub repository with verified code tree"}
                                </p>
                              </div>
                            </div>

                            <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-600">
                              GitHub Project
                            </span>
                          </div>

                          {/* Detected Tools Pills */}
                          <div className="mt-3.5 flex flex-wrap gap-1.5">
                            {gh.detected_tools.map((tool) => (
                              <span
                                key={tool}
                                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                              >
                                {tool}
                              </span>
                            ))}
                          </div>

                          {/* Multi-color Language Bar */}
                          {gh.languages.length > 0 && (
                            <div className="mt-4">
                              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                {gh.languages.map((lang, idx) => (
                                  <div
                                    key={lang.name}
                                    title={`${lang.name}: ${lang.percent}%`}
                                    className={`h-full ${getLangColor(
                                      lang.name,
                                      idx
                                    )}`}
                                    style={{ width: `${lang.percent}%` }}
                                  />
                                ))}
                              </div>
                              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
                                {gh.languages.map((lang, idx) => (
                                  <span
                                    key={lang.name}
                                    className="inline-flex items-center gap-1.5"
                                  >
                                    <span
                                      className={`h-2 w-2 rounded-full ${getLangColor(
                                        lang.name,
                                        idx
                                      )}`}
                                    />
                                    <strong className="font-medium text-slate-800">
                                      {lang.name}
                                    </strong>{" "}
                                    {lang.percent}%
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                              <FileCode2 className="h-3.5 w-3.5" />
                              {gh.file_count} files ·{" "}
                              {formatUpdatedDate(gh.last_updated)}
                            </span>
                            <a
                              href={gh.repo_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#102B4E] hover:underline"
                            >
                              Inspect repository
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                </>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): Prototype Sidebar Cards */}
        <div className="space-y-6 lg:col-span-4">
          {/* Portfolio Strength */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Portfolio strength
              </h3>
              <span className="text-xs font-bold text-[#102B4E]">
                {stats.portfolioScore} / 100
              </span>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#102B4E] transition-all duration-500"
                style={{ width: `${stats.portfolioScore}%` }}
              />
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              {stats.totalVerifiedRecords > 0
                ? `${stats.totalVerifiedRecords} verified records backed by employer sign-offs and crawled GitHub code.`
                : "Submit deliverables or scan GitHub repos to build verified evidence for employers."}
            </p>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <span className="text-slate-500">Latest AI career readiness</span>
              <span className="font-semibold text-slate-900">
                {stats.careerReadiness !== null
                  ? `${stats.careerReadiness}%`
                  : "Not analyzed"}
              </span>
            </div>
          </div>

          {/* Employer Feedback Highlight */}
          {latestRatedDeliverable && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900">
                Employer feedback
              </h3>

              <div className="mt-3 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3F7FA] text-xs font-bold text-[#102B4E]">
                  {latestRatedDeliverable.organization
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-800">
                    {latestRatedDeliverable.organization}
                  </p>
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3 w-3 ${
                          i < (latestRatedDeliverable.rating || 5)
                            ? "fill-amber-500 text-amber-500"
                            : "text-slate-200"
                        }`}
                      />
                    ))}
                    <span className="ml-1 text-[11px] font-semibold text-slate-600">
                      {latestRatedDeliverable.rating} / 5
                    </span>
                  </div>
                </div>
              </div>

              {latestRatedDeliverable.employer_feedback && (
                <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs italic leading-relaxed text-slate-600">
                  &quot;{latestRatedDeliverable.employer_feedback}&quot;
                </p>
              )}

              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified employer review
              </div>
            </div>
          )}

          {/* In Review Section */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">In review</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Pending employer records stay out of your verified portfolio.
            </p>

            {pendingDeliverables.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No deliverables currently awaiting review.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {pendingDeliverables.map((item) => (
                  <div
                    key={item.deliverable_id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-slate-800">{item.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.organization}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-[#102B4E]">
                      <Clock className="h-3 w-3" />
                      Pending
                    </span>
                  </div>
                ))}
              </div>
            )}

            <Link
              href="/student/verification"
              className="mt-4 block text-center text-xs font-semibold text-[#102B4E] hover:underline"
            >
              Track verification requests →
            </Link>
          </div>

          {/* Trusted, Shareable Records */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Trusted, shareable records
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Each badge links to its issuer, deliverables, or verified code
              repository. Pending claims stay private.
            </p>

            <Link
              href="/student/resume"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
            >
              <FileText className="h-3.5 w-3.5 text-[#102B4E]" />
              Open Resume Generator
            </Link>
          </div>
        </div>
      </div>

      {/* Modal: View Evidence & Issuer */}
      {selectedEvidence && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {selectedEvidence.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Verified by {selectedEvidence.organization}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvidence(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedEvidence.rating !== null && (
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                Employer Rating: {selectedEvidence.rating} / 5
              </div>
            )}

            {selectedEvidence.employer_feedback && (
              <div className="mt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Employer Feedback
                </p>
                <p className="mt-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                  {selectedEvidence.employer_feedback}
                </p>
              </div>
            )}

            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Submitted Evidence
              </p>
              <div className="mt-2 space-y-2">
                {(selectedEvidence.file_url || "")
                  .split("\n")
                  .map((u) => u.trim())
                  .filter(Boolean)
                  .map((url, idx) => (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-[#102B4E] hover:bg-white/40"
                    >
                      <span className="truncate">{url}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
