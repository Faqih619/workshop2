"use client";

import {
  Download,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useResume } from "./useResume";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function ResumeGeneratorPage() {
  const {
    loading,
    profile,
    verifiedItems,
    opportunities,
    selectedOppId,
    setSelectedOppId,
    tone,
    setTone,
    template,
    setTemplate,
    aiSummary,
    setAiSummary,
    generatingAi,
    aiError,
    careerReadiness,
    includeBadges,
    setIncludeBadges,
    includeReadiness,
    setIncludeReadiness,
    handleGenerateAi,
    toggleItemSelection,
  } = useResume();

  const selectedItems = verifiedItems.filter((i) => i.selected);
  const selectedCount = selectedItems.length;

  // Opens a clean, multi-page A4 print/PDF view with ZERO sidebar or workspace clutter
  function handleDownloadPdf() {
    const printWindow = window.open("", "_blank", "width=900,height=1100");
    if (!printWindow) {
      alert("Please allow pop-ups in your browser to export your PDF resume.");
      return;
    }

    const githubShort = profile.github_profile
      ? ` · ${escapeHtml(profile.github_profile.replace(/^https?:\/\//, ""))}`
      : "";

    const experienceHtml =
      selectedItems.length === 0
        ? `<p style="color:#94a3b8;font-style:italic;">No verified records selected.</p>`
        : selectedItems
            .map((item) => {
              const bullets =
                item.bulletPoints && item.bulletPoints.length > 0
                  ? `<ul>${item.bulletPoints
                      .map((bp) => `<li>${escapeHtml(bp)}</li>`)
                      .join("")}</ul>`
                  : "";
              const badge = includeBadges
                ? `<span class="item-badge">✓ Verified Source</span>`
                : "";
              return `
                <div class="item">
                  <div class="item-head">
                    <div>
                      <div class="item-title">${escapeHtml(item.title)}</div>
                      <div class="item-sub">${escapeHtml(item.organization)} · ${escapeHtml(item.toolsOrRating)}</div>
                    </div>
                    ${badge}
                  </div>
                  ${bullets}
                </div>
              `;
            })
            .join("");

    const readinessHtml =
      includeReadiness && careerReadiness !== null
        ? `
          <div class="readiness-box">
            <div class="readiness-top">
              <span>SkillBridge AI Career Readiness Score</span>
              <span class="readiness-score">${careerReadiness}% Match</span>
            </div>
            <p class="readiness-note">
              Computed via comparative skill-gap diagnostics against verified work records.
            </p>
          </div>
        `
        : "";

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(profile.full_name)} - Resume</title>
          <style>
            @page { size: A4; margin: 16mm; }
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
              color: #0f172a;
              background: #ffffff;
              font-size: 11.5px;
              line-height: 1.5;
            }
            .resume-header {
              border-bottom: 1.5px solid #e2e8f0;
              padding-bottom: 12px;
              margin-bottom: 16px;
            }
            .resume-name {
              font-size: 22px;
              font-weight: 700;
              color: #0f172a;
              letter-spacing: -0.02em;
            }
            .resume-meta {
              font-size: 11px;
              color: #475569;
              margin-top: 4px;
            }
            .verified-pill {
              display: inline-block;
              margin-top: 8px;
              padding: 3px 8px;
              background: #ecfdf5;
              color: #047857;
              border-radius: 4px;
              font-size: 10px;
              font-weight: 600;
            }
            .section { margin-bottom: 16px; }
            .section-title {
              font-size: 10.5px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.08em;
              color: #64748b;
              margin-bottom: 8px;
              break-after: avoid;
              page-break-after: avoid;
            }
            .edu-row {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              gap: 12px;
            }
            .item {
              margin-bottom: 12px;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .item-head {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              gap: 8px;
            }
            .item-title { font-weight: 700; font-size: 12px; color: #0f172a; }
            .item-sub { font-size: 11px; color: #475569; font-weight: 500; margin-top: 1px; }
            .item-badge { font-size: 10px; color: #047857; font-weight: 600; white-space: nowrap; }
            ul { margin-top: 5px; padding-left: 18px; }
            li { margin-bottom: 3px; color: #334155; }
            .readiness-box {
              margin-top: 14px;
              padding: 10px 12px;
              background: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 6px;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .readiness-top { display: flex; justify-content: space-between; font-weight: 600; }
            .readiness-score { color: #059669; font-weight: 700; }
            .readiness-note { font-size: 10px; color: #64748b; margin-top: 3px; }
          </style>
        </head>
        <body>
          <div class="resume-header">
            <div class="resume-name">${escapeHtml(profile.full_name)}</div>
            <div class="resume-meta">${escapeHtml(profile.faculty)} · ${escapeHtml(profile.email)}${githubShort}</div>
            ${
              includeBadges
                ? `<div class="verified-pill">✓ Verified records only · ${selectedCount} approved achievements included</div>`
                : ""
            }
          </div>

          ${
            aiSummary
              ? `<div class="section">
                  <div class="section-title">Professional Summary</div>
                  <p>${escapeHtml(aiSummary)}</p>
                </div>`
              : ""
          }

          <div class="section">
            <div class="section-title">Education</div>
            <div class="edu-row">
              <div>
                <div class="item-title">${escapeHtml(profile.university)}</div>
                <div class="item-sub">Bachelor of Computer Science (${escapeHtml(profile.faculty)})</div>
              </div>
              <div style="font-weight:500;color:#475569;">Expected May 2027</div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Professional Experience &amp; Projects</div>
            ${experienceHtml}
          </div>

          ${readinessHtml}
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Enhanced Resume Generator
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Turn verified achievements, projects, internships, and readiness into
            a focused, ATS-friendly resume.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
        >
          <Download className="h-4 w-4" />
          Download PDF
        </button>
      </div>

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (6 cols): TAILOR CONTROLS */}
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Tailor your resume
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              AI generates strictly from approved records. No self-claimed facts
              are included.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Target opportunity (optional)
              </label>
              <select
                value={selectedOppId}
                onChange={(e) => setSelectedOppId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="">General Professional Resume</option>
                {opportunities.map((opp) => (
                  <option key={opp.opportunity_id} value={opp.opportunity_id}>
                    {opp.title}
                    {opp.department ? ` · ${opp.department}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Tone
                </label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
                >
                  <option>Professional</option>
                  <option>Technical &amp; Direct</option>
                  <option>Executive</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Template
                </label>
                <select
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
                >
                  <option>Classic ATS</option>
                  <option>Modern Clean</option>
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">
                  Career summary (AI draft)
                </label>
                <span className="inline-flex items-center gap-1 text-[10px] text-blue-600">
                  <Sparkles className="h-3 w-3" /> AI Assisted
                </span>
              </div>
              <textarea
                rows={3}
                value={aiSummary}
                onChange={(e) => setAiSummary(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-3 pt-2">
              <p className="text-xs font-semibold text-slate-800">
                Verified experience to highlight ({selectedCount}/
                {verifiedItems.length})
              </p>

              {loading ? (
                <p className="text-xs text-slate-400">
                  Loading verified achievements...
                </p>
              ) : verifiedItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  No verified achievements found. Complete a verification or
                  scan a GitHub repo first!
                </div>
              ) : (
                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {verifiedItems.map((item) => (
                    <label
                      key={item.id}
                      className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50/60 p-3 text-xs transition hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={() => toggleItemSelection(item.id)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.organization} · {item.toolsOrRating}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              <label className="flex items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={includeBadges}
                  onChange={(e) => setIncludeBadges(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Include verification badges and issuer sources
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={includeReadiness}
                  onChange={(e) => setIncludeReadiness(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Include career readiness score ({careerReadiness ?? 82}%)
              </label>
            </div>

            {aiError && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {aiError}
              </p>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleGenerateAi}
                disabled={generatingAi}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                {generatingAi ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Transforming with Gemini AI...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate verified resume
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (6 cols): LIVE ATS-FRIENDLY RESUME PREVIEW */}
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs lg:col-span-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 text-xs text-slate-400">
            <span>Resume Preview · {template}</span>
            <span className="font-medium text-emerald-600">
              ✓ Verified records only
            </span>
          </div>

          <div className="space-y-6 text-slate-900">
            {/* Header */}
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {profile.full_name}
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                {profile.faculty} · {profile.email}
                {profile.github_profile
                  ? ` · ${profile.github_profile.replace(/^https?:\/\//, "")}`
                  : ""}
              </p>

              {includeBadges && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 rounded bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified records only · {selectedCount} approved achievements
                  included
                </div>
              )}
            </div>

            {/* Professional Summary */}
            {aiSummary && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  PROFESSIONAL SUMMARY
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  {aiSummary}
                </p>
              </div>
            )}

            {/* Education */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                EDUCATION
              </h3>
              <div className="mt-2 flex items-start justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-slate-900">
                    {profile.university}
                  </p>
                  <p className="text-slate-600">
                    Bachelor of Computer Science ({profile.faculty})
                  </p>
                </div>
                <span className="shrink-0 font-medium text-slate-500">
                  Expected May 2027
                </span>
              </div>
            </div>

            {/* Professional Experience & Projects */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                PROFESSIONAL EXPERIENCE &amp; PROJECTS
              </h3>

              {selectedItems.length === 0 ? (
                <p className="mt-2 text-xs italic text-slate-400">
                  No verified records selected.
                </p>
              ) : (
                <div className="mt-3 space-y-4">
                  {selectedItems.map((item) => (
                    <div key={item.id} className="space-y-1.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">
                            {item.title}
                          </p>
                          <p className="font-medium text-slate-500">
                            {item.organization} · {item.toolsOrRating}
                          </p>
                        </div>
                        {includeBadges && (
                          <span className="shrink-0 text-[10px] font-medium text-emerald-700">
                            ✓ Verified Source
                          </span>
                        )}
                      </div>

                      {item.bulletPoints && item.bulletPoints.length > 0 && (
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                          {item.bulletPoints.map((bp, bIdx) => (
                            <li key={bIdx} className="leading-relaxed">
                              {bp}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Career Readiness Footer */}
            {includeReadiness && careerReadiness !== null && (
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">
                    SkillBridge AI Career Readiness Score
                  </span>
                  <span className="font-bold text-emerald-600">
                    {careerReadiness}% Match
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Computed via comparative skill-gap diagnostics against
                  verified work records.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}