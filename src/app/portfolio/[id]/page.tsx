"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  ExternalLink,
  GraduationCap,
  Layers3,
  Mail,
  Printer,
  ShieldCheck,
  Star,
} from "lucide-react";
import {
  siCplusplus,
  siCss,
  siGooglegemini,
  siHtml5,
  siJavascript,
  siNextdotjs,
  siPhp,
  siReact,
  siSupabase,
  siTailwindcss,
  siTypescript,
  type SimpleIcon,
} from "simple-icons";
import { JavaOriginal } from "devicons-react";
import { supabase } from "@/lib/supabase/client";
import type {
  GitHubProject,
  VerifiedEmployerDeliverable,
} from "@/app/student/portfolio/types";

type SkillRecord = { skill_id: string; skill_name: string };
type UserSkillRecord = { skill_id: string; proficiency_level: string | null };
type OpportunityRecord = {
  opportunity_id?: string;
  id?: string;
  title?: string | null;
  department?: string | null;
  opportunity_type?: string | null;
};
type ApplicationRecord = {
  application_id?: string;
  id?: string;
  opportunity_id?: string | null;
};
type DeliverableRecord = {
  deliverable_id: string;
  application_id: string;
  submission_status?: string | null;
  verified_flag?: boolean | null;
  rating?: number | string | null;
  employer_feedback?: string | null;
  file_url?: string | null;
};

const languageColors: Record<string, string> = {
  c: "#555555",
  "c#": "#178600",
  "c++": "#f34b7d",
  css: "#663399",
  go: "#00ADD8",
  html: "#e34c26",
  java: "#b07219",
  javascript: "#f1e05a",
  php: "#4F5D95",
  python: "#3572A5",
  ruby: "#701516",
  rust: "#dea584",
  shell: "#89e051",
  sql: "#e38c00",
  typescript: "#3178c6",
};

function getLanguageColor(language: string): string {
  return languageColors[language.toLowerCase()] || "#64748B";
}

const technologyIcons: Record<string, SimpleIcon> = {
  cplusplus: siCplusplus,
  css: siCss,
  gemini: siGooglegemini,
  googlegemini: siGooglegemini,
  html: siHtml5,
  html5: siHtml5,
  javascript: siJavascript,
  js: siJavascript,
  next: siNextdotjs,
  nextjs: siNextdotjs,
  php: siPhp,
  react: siReact,
  supabase: siSupabase,
  tailwind: siTailwindcss,
  tailwindcss: siTailwindcss,
  typescript: siTypescript,
  ts: siTypescript,
};

function TechnologyBadge({
  name,
  verified = false,
}: {
  name: string;
  verified?: boolean;
}) {
  const normalizedName = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const iconKey =
    normalizedName === "c" && name.includes("+") ? "cplusplus" : normalizedName;
  const icon = technologyIcons[iconKey];
  const iconColor = "111827";

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold ${
        verified
              ? "border-slate-300 bg-white text-slate-800 shadow-sm shadow-slate-900/5"
              : "border-slate-200 bg-slate-50 text-slate-700"
      }`}
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center">
        {normalizedName === "java" ? (
          <JavaOriginal size={17} style={{ filter: "grayscale(1)" }} />
        ) : icon ? (
          <svg
            aria-hidden="true"
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill={`#${iconColor}`}
          >
            <path d={icon.path} />
          </svg>
        ) : (
          normalizedName === "sql" ? (
            <Database className="h-4 w-4 text-slate-700" aria-hidden="true" />
          ) : (
            <Code2 className="h-4 w-4 text-slate-700" aria-hidden="true" />
          )
        )}
      </span>
      <span>{name}</span>
      {verified && (
        <CheckCircle2
          className="h-4 w-4 shrink-0 text-blue-600"
          aria-label="Verified in code"
        />
      )}
    </span>
  );
}

function ProjectSnapshot({
  project,
  index,
}: {
  project: GitHubProject;
  index: number;
}) {
  const languages = project.languages || [];
  const leadLanguage = languages[0]?.name || project.detected_tools?.[0] || "Open source";
  const fileCount = Number.isFinite(project.file_count)
    ? project.file_count.toLocaleString("en-US")
    : "—";
  const detectedToolCount = project.detected_tools?.length || 0;

  return (
    <div
      className={`flex min-h-64 flex-col bg-[#F1F3F5] p-5 text-[#172554] sm:p-7 ${
        index === 0
          ? "border-b border-slate-200 lg:border-b-0 lg:border-r"
          : "border-b border-slate-200"
      }`}
    >
      <div className="flex items-center justify-between border-b border-blue-100 pb-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-600">
          Repository snapshot
        </span>
        <span className="font-mono text-[10px] text-slate-500">
          PROJECT {String(index + 1).padStart(2, "0")}
        </span>
      </div>

      <div className="mt-5 flex items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-600">
            Primary technology
          </p>
          <p className="mt-1 truncate text-3xl font-semibold tracking-tight sm:text-4xl">
            {leadLanguage}
          </p>
        </div>
        <div className="shrink-0 border-l border-blue-100 pl-5 text-right">
          <p className="text-2xl font-semibold">{fileCount}</p>
          <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-600">
            files scanned
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {languages.length ? (
          languages.slice(0, 3).map((language) => {
            const percentage = Number(language.percent);
            const safePercentage = Number.isFinite(percentage)
              ? Math.max(0, Math.min(100, percentage))
              : 0;

            return (
              <div key={language.name}>
                <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-slate-600">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: getLanguageColor(language.name) }}
                    />
                    {language.name}
                  </span>
                  <span>{Number.isFinite(percentage) ? `${Math.round(percentage)}%` : "—"}</span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-white ring-1 ring-inset ring-slate-200"
                  role="progressbar"
                  aria-label={`${language.name} repository share`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={safePercentage}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${safePercentage}%`,
                      backgroundColor: getLanguageColor(language.name),
                    }}
                  />
                </div>
              </div>
            );
          })
        ) : (
          <p className="rounded-md border border-dashed border-blue-200 bg-white/70 px-3 py-2 text-[10px] text-slate-600">
            Language distribution is not available for this repository.
          </p>
        )}
      </div>

      <div className="mt-5 border-t border-slate-200 pt-3">
        <div className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.12em] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
            Repository scanned
          </span>
          <span>{detectedToolCount} tools detected</span>
        </div>
        {!!project.detected_tools?.length && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {project.detected_tools.slice(0, 4).map((tool) => (
              <span
                key={tool}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[9px] font-semibold text-slate-700"
              >
                {tool}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function PublicStudentPortfolio() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#EEF0F2] text-sm font-medium text-slate-600">
          Loading verified profile...
        </div>
      }
    >
      <PublicProfileContent />
    </Suspense>
  );
}

function PublicProfileContent() {
  const params = useParams<{ id: string }>();
  const studentId = typeof params?.id === "string" ? params.id : "";

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [studentName, setStudentName] = useState("Student Profile");
  const [studentEmail, setStudentEmail] = useState("");
  const [university, setUniversity] = useState(
    "Universiti Teknikal Malaysia Melaka (UTeM)"
  );
  const [faculty, setFaculty] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [bio, setBio] = useState("");
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [profileImageError, setProfileImageError] = useState(false);
  const [profileSkills, setProfileSkills] = useState<string[]>([]);
  const [careerReadiness, setCareerReadiness] = useState<number | null>(null);
  const [verifiedDeliverables, setVerifiedDeliverables] = useState<
    VerifiedEmployerDeliverable[]
  >([]);
  const [githubProjects, setGithubProjects] = useState<GitHubProject[]>([]);
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    async function loadPublicPortfolio() {
      if (!studentId) {
        setLoading(false);
        return;
      }

      try {
        const [
          userRes,
          profileRes,
          delivRes,
          oppRes,
          ghRes,
          appRes,
          userSkillRes,
          skillRes,
        ] = await Promise.all([
          supabase
            .from("users")
            .select("email")
            .eq("user_id", studentId)
            .maybeSingle(),
          supabase
            .from("profile")
            .select(
              "full_name, university, faculty, academic_year, bio_summary, profile_image_url"
            )
            .eq("user_id", studentId)
            .maybeSingle(),
          supabase.from("deliverable").select("*"),
          supabase.from("opportunity").select("*"),
          supabase
            .from("github_project")
            .select("*")
            .eq("user_id", studentId)
            .order("created_at", { ascending: false }),
          supabase
            .from("application")
            .select("application_id, opportunity_id, student_id")
            .eq("student_id", studentId),
          supabase
            .from("user_skill")
            .select("skill_id, proficiency_level")
            .eq("user_id", studentId),
          supabase.from("skill").select("skill_id, skill_name"),
        ]);

        const queryError = [
          userRes.error,
          profileRes.error,
          delivRes.error,
          oppRes.error,
          ghRes.error,
          appRes.error,
          userSkillRes.error,
          skillRes.error,
        ].find(Boolean);
        if (queryError) throw queryError;

        if (userRes.data?.email) setStudentEmail(userRes.data.email);
        const skillScores = (userSkillRes.data || []).map((skill) => {
          const level = (skill.proficiency_level || "").toLowerCase();

          if (level.includes("expert")) return 5;
          if (level.includes("advanced")) return 4;
          if (level.includes("intermediate")) return 3;
          if (level.includes("beginner")) return 2;

          const number = Number(level);
          return Number.isFinite(number)
            ? Math.max(0, Math.min(5, number))
            : 0;
        });
        const readiness = skillScores.length
          ? Math.round(
              (skillScores.reduce((a, b) => a + b, 0) /
                (skillScores.length * 5)) *
                100
            )
          : 0;
        setCareerReadiness(readiness);

        if (profileRes.data) {
          if (profileRes.data.full_name) setStudentName(profileRes.data.full_name);
          if (profileRes.data.university) setUniversity(profileRes.data.university);
          if (profileRes.data.faculty) setFaculty(profileRes.data.faculty);
          if (profileRes.data.academic_year) {
            setAcademicYear(profileRes.data.academic_year);
          }
          if (profileRes.data.bio_summary) setBio(profileRes.data.bio_summary);
          if (profileRes.data.profile_image_url) {
            setProfileImageUrl(profileRes.data.profile_image_url);
            setProfileImageError(false);
          }
        }

        const skillMap = new Map<string, string>();
        (skillRes.data || []).forEach((skill: SkillRecord) => {
          skillMap.set(skill.skill_id, skill.skill_name);
        });
        setProfileSkills(
          (userSkillRes.data || []).map(
            (userSkill: UserSkillRecord) =>
              skillMap.get(userSkill.skill_id) || userSkill.skill_id
          )
        );

        const opportunityMap = new Map<string, OpportunityRecord>();
        (oppRes.data || []).forEach((opportunity: OpportunityRecord) => {
          const key = String(opportunity.opportunity_id || opportunity.id || "");
          if (key) opportunityMap.set(key, opportunity);
        });

        const studentApplications = new Set(
          (appRes.data || []).map((application: ApplicationRecord) =>
            String(application.application_id || application.id)
          )
        );
        const applicationToOpportunity = new Map<string, string>();
        (appRes.data || []).forEach((application: ApplicationRecord) => {
          applicationToOpportunity.set(
            String(application.application_id || application.id),
            String(application.opportunity_id)
          );
        });

        const verifiedList: VerifiedEmployerDeliverable[] = [];
        (delivRes.data || []).forEach((deliverable: DeliverableRecord) => {
          const applicationId = String(deliverable.application_id);
          if (!studentApplications.has(applicationId)) return;

          const status = (deliverable.submission_status || "").toLowerCase();
          const isVerified =
            deliverable.verified_flag === true ||
            status === "verified" ||
            status === "approved";
          if (!isVerified) return;

          const opportunityId = applicationToOpportunity.get(applicationId) || "";
          const opportunity = opportunityMap.get(opportunityId);
          verifiedList.push({
            deliverable_id: deliverable.deliverable_id,
            application_id: applicationId,
            opportunity_id: opportunityId,
            title: opportunity?.title || "Completed Project",
            organization: opportunity?.department || "Partner Organization",
            opportunity_type: opportunity?.opportunity_type || "Micro-Internship",
            rating: deliverable.rating !== null ? Number(deliverable.rating) : null,
            employer_feedback: deliverable.employer_feedback || null,
            verified_flag: true,
            file_url: deliverable.file_url || null,
          });
        });

        setVerifiedDeliverables(verifiedList);
        setGithubProjects((ghRes.data || []) as GitHubProject[]);
      } catch (error) {
        console.error("Public profile load error:", error);
        setLoadError("We couldn’t load this profile. Please try again later.");
      } finally {
        setLoading(false);
      }
    }

    loadPublicPortfolio();
  }, [studentId]);

  const { githubToolsSet, allTools } = useMemo(() => {
    const githubSet = new Set<string>();
    githubProjects.forEach((project) =>
      (project.detected_tools || []).forEach((tool) => githubSet.add(tool))
    );
    const merged = Array.from(
      new Set([...Array.from(githubSet), ...profileSkills])
    );
    return { githubToolsSet: githubSet, allTools: merged };
  }, [githubProjects, profileSkills]);

  const verifiedCodeTools = Array.from(githubToolsSet);
  const additionalSkills = profileSkills.filter(
    (skill) => !githubToolsSet.has(skill)
  );
  const initials = studentName
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const totalRecords = verifiedDeliverables.length + githubProjects.length;
  const ratedItems = verifiedDeliverables.filter(
    (deliverable) => deliverable.rating && deliverable.rating > 0
  );
  const avgRating =
    ratedItems.length > 0
      ? (
          ratedItems.reduce(
            (sum, deliverable) => sum + (deliverable.rating || 0),
            0
          ) / ratedItems.length
        ).toFixed(1)
      : "—";
  const visibleProjects = showAllProjects
    ? githubProjects
    : githubProjects.slice(0, 6);
  const testimonials = verifiedDeliverables.filter(
    (deliverable) =>
      deliverable.employer_feedback ||
      (deliverable.rating !== null && deliverable.rating > 0)
  );

  async function handleCopyEmail() {
    if (!studentEmail) return;
    await navigator.clipboard?.writeText(studentEmail);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  }

  return (
    <div className="min-h-screen bg-[#EEF0F2] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white text-slate-900 print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-600 text-white">
              <Layers3 className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-xs font-extrabold tracking-[0.16em]">
                SKILLBRIDGE AI
              </span>
              <span className="block text-[9px] font-semibold tracking-[0.16em] text-blue-700">
                VERIFIED STUDENT PROFILE
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-semibold text-slate-600 md:flex">
            <a href="#projects" className="transition hover:text-slate-900">Projects</a>
            <a href="#skills" className="transition hover:text-slate-900">Skills</a>
            <a href="#proof" className="transition hover:text-slate-900">Proof</a>
          </nav>

          <div className="flex items-center gap-2">
            {studentEmail && (
              <a
                href="#contact"
                className="rounded-md bg-blue-600 px-4 py-2.5 text-[11px] font-bold text-white transition hover:bg-blue-700"
              >
                Connect
              </a>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Print verified student profile"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-700 transition hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="bg-[#E8EBEF]">
          <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
            <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(16rem,0.46fr)]">
                <div className="py-2 sm:py-5 md:pr-10">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-blue-700">
                      <BadgeCheck className="h-4 w-4" />
                      SkillBridge AI · Verified Profile
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-500">
                      Student profile · skills · experience
                    </span>
                  </div>

                  <h1 className="mt-7 break-words text-5xl font-semibold leading-[0.98] tracking-[-0.05em] text-[#172554] sm:text-6xl lg:text-7xl">
                    {studentName}
                  </h1>

                  <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <GraduationCap className="h-4 w-4 text-blue-600" />
                      {faculty || "Emerging professional"}
                    </span>
                    {academicYear && (
                      <>
                        <span className="hidden text-slate-300 sm:block">/</span>
                        <span>{academicYear}</span>
                      </>
                    )}
                  </div>

                  <p className="mt-6 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
                    {bio ||
                      "A student builder turning ideas into practical work. Explore the skills, projects, and experience verified through SkillBridge AI."}
                  </p>

                  <div className="mt-8 flex flex-wrap gap-3">
                    {studentEmail && (
                      <a
                        href={`mailto:${studentEmail}`}
                        className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-5 py-3 text-xs font-bold text-white transition hover:bg-blue-700"
                      >
                        <Mail className="h-4 w-4" />
                        Contact student
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <a
                      href="#projects"
                      className="inline-flex items-center gap-2 rounded-md border border-slate-200 px-5 py-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      Explore verified work
                      <ArrowDown className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>

                <aside className="flex items-center justify-center border-t border-slate-300 py-8 md:border-l-2 md:border-t-0 md:pl-10">
                  <div className="flex w-full max-w-sm flex-col items-center text-center">
                    <div className="relative">
                      <div className="flex h-48 w-48 items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-[#DDE1E5] text-5xl font-bold tracking-tight text-[#172554]">
                        {profileImageUrl && !profileImageError ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={profileImageUrl}
                            alt={`${studentName} profile`}
                            className="h-full w-full object-cover"
                            onError={() => setProfileImageError(true)}
                          />
                        ) : (
                          initials || "SB"
                        )}
                      </div>
                      <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#EEF0F2] bg-blue-600 text-white">
                        <Check className="h-4 w-4 stroke-[3]" />
                      </span>
                    </div>
                    <div className="mt-6 max-w-xs">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                        Student at
                      </p>
                      <p className="mt-2 text-sm font-semibold leading-6 text-[#172554]">
                        {university}
                      </p>
                    </div>
                  </div>
                </aside>
            </div>

            <div className="grid grid-cols-2 gap-x-5 gap-y-5 border-t-2 border-slate-300 bg-[#E3E6EA] px-5 py-6 sm:grid-cols-4 sm:px-8 sm:py-7">
                {[
                  { label: "Verified work", value: totalRecords },
                  { label: "Skill signals", value: allTools.length },
                  { label: "Employer rating", value: avgRating !== "—" ? `${avgRating} / 5` : "No reviews yet" },
                  { label: "Career readiness", value: careerReadiness !== null ? `${careerReadiness}%` : "Not analyzed" },
                ].map((stat, index) => (
                  <div
                    key={stat.label}
                    className={`min-w-0 ${index > 0 ? "sm:border-l sm:border-slate-200 sm:pl-5" : ""}`}
                  >
                    <p className={`font-semibold tracking-tight ${
                      (stat.label === "Employer rating" && avgRating === "—") ||
                      (stat.label === "Career readiness" && careerReadiness === null)
                        ? "text-sm text-slate-600 sm:text-base"
                        : `text-3xl sm:text-4xl ${stat.label === "Career readiness" ? "text-blue-700" : "text-[#172554]"}`
                    }`}>
                      {stat.value}
                    </p>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500">
                      {stat.label}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        </section>

        <section id="skills" className="scroll-mt-20 border-t border-slate-300 bg-[#F5F6F7] px-5 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.7fr_1.3fr]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">
                Skills
              </p>
              <h2 className="mt-3 max-w-sm text-4xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl">
                Skills with a source, not just a label.
              </h2>
              <p className="mt-4 max-w-md text-sm leading-6 text-slate-600">
                Browse tools found in verified repositories alongside the student&apos;s
                self-assessed skills.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <article className="rounded-xl border border-slate-300 border-t-2 border-t-blue-600 bg-white p-6 shadow-sm shadow-slate-900/10">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-blue-50 text-blue-700">
                      <ShieldCheck className="h-5 w-5" />
                    </span>
                    <h3 className="mt-5 text-lg font-bold">Verified in code</h3>
                  </div>
                  <span className="rounded-md bg-blue-50 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-blue-700">
                    GitHub
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  {verifiedCodeTools.length ? (
                    verifiedCodeTools.map((tool) => (
                      <TechnologyBadge key={tool} name={tool} verified />
                    ))
                  ) : (
                    <p className="text-xs leading-5 text-slate-400">
                      Verified tool signals will appear as projects are added.
                    </p>
                  )}
                </div>
              </article>

              <article className="rounded-xl border border-slate-300 border-t-2 border-t-slate-300 bg-white p-6 shadow-sm shadow-slate-900/10">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-700">
                      <Layers3 className="h-5 w-5" />
                    </span>
                    <h3 className="mt-5 text-lg font-bold">Growing toolkit</h3>
                  </div>
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-slate-700">
                    Self-assessed
                  </span>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  {additionalSkills.length ? (
                    additionalSkills.map((skill) => (
                      <TechnologyBadge key={skill} name={skill} />
                    ))
                  ) : (
                    <p className="text-xs leading-5 text-slate-500">
                      Additional skills appear here as the student updates their profile.
                    </p>
                  )}
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="projects" className="scroll-mt-20 border-t border-slate-300 bg-[#ECEFF2] px-5 py-12 text-[#172554] sm:px-8 sm:py-16">
          <div className="mx-auto max-w-7xl">
            <div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">
                  Projects
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
                  A closer look at the work.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-6 text-slate-600">
                Selected repositories, with the technologies and codebase details
                that support each project.
              </p>
            </div>

            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-600 shadow-sm shadow-slate-900/5">
                Loading project evidence...
              </div>
            ) : loadError ? (
              <div className="rounded-xl border border-rose-200 bg-white px-6 py-10 text-center text-sm text-rose-700 shadow-sm shadow-slate-900/5">
                {loadError}
              </div>
            ) : visibleProjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-sm shadow-slate-900/5">
                <Code2 className="mx-auto h-8 w-8 text-blue-600" />
                <p className="mt-4 text-base font-semibold">Project evidence is on its way.</p>
                <p className="mt-2 text-xs text-slate-500">
                  Verified repositories will appear here when they are added.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                {visibleProjects.map((project, index) => {
                  const repoName =
                    project.repo_name.split("/")[1] || project.repo_name;
                  const repoOwner = project.repo_name.split("/")[0] || "";
                  return (
                    <article
                      key={project.project_id}
                      className="group overflow-hidden rounded-xl border border-slate-300 bg-white text-slate-950 shadow-sm shadow-slate-900/10 transition-colors hover:border-blue-300 lg:first:col-span-2 lg:first:grid lg:first:grid-cols-[1.1fr_0.9fr]"
                    >
                      <ProjectSnapshot project={project} index={index} />
                      <div className="flex flex-col justify-between p-5 sm:p-7">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-blue-700">
                              <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                              GitHub verified
                            </span>
                            {project.stars > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-[9px] font-bold text-slate-700">
                                <Star className="h-3 w-3" />
                                {project.stars}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-4 text-2xl font-semibold tracking-tight">
                            {repoName}
                          </h3>
                          {repoOwner && (
                            <p className="mt-1 text-[11px] font-medium text-slate-500">
                              github.com/{repoOwner}
                            </p>
                          )}
                          <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-600">
                            {project.description ||
                              "A student-built repository scanned for languages and development tools."}
                          </p>
                        </div>

                        <div className="mt-6">
                          {project.languages?.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {project.languages.slice(0, 4).map((language) => (
                                <span
                                  key={language.name}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-slate-700"
                                >
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: getLanguageColor(language.name) }}
                                  />
                                  {language.name}
                                  <span className="text-slate-500">{language.percent}%</span>
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                              <Code2 className="h-3.5 w-3.5" />
                              {project.file_count || "—"} files scanned
                            </span>
                            <a
                              href={project.repo_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2.5 text-[10px] font-bold text-white transition hover:bg-blue-700"
                            >
                              <Code2 className="h-3.5 w-3.5" />
                              Explore repo
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {githubProjects.length > 6 && (
              <div className="mt-7 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllProjects(!showAllProjects)}
                  className="rounded-md border border-slate-300 px-5 py-3 text-xs font-bold text-slate-700 transition hover:bg-white"
                >
                  {showAllProjects
                    ? "Show fewer projects"
                    : `See all ${githubProjects.length} projects`}
                </button>
              </div>
            )}
          </div>
        </section>

        <section id="proof" className="scroll-mt-20 border-t border-slate-300 bg-[#F5F6F7] px-5 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto max-w-7xl">
            <div className="mb-9 max-w-2xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">
                Trusted outcomes
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
                Work reviewed by people, too.
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Completed deliverables and feedback confirmed through employer review.
              </p>
            </div>

            {verifiedDeliverables.length === 0 ? (
              <div className="grid gap-8 rounded-xl border border-slate-300 bg-white p-6 shadow-sm shadow-slate-900/10 md:grid-cols-[0.85fr_1.15fr] lg:p-8">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-md bg-slate-100 px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-slate-700">
                    <ShieldCheck className="h-4 w-4 text-blue-600" />
                    Employer review process
                  </span>
                  <h3 className="mt-5 text-2xl font-semibold tracking-tight text-[#172554]">
                    Feedback grounded in real work.
                  </h3>
                  <p className="mt-3 max-w-md text-sm leading-6 text-slate-600">
                    Reviews are linked to completed deliverables and appear here only after an employer verifies the work.
                  </p>
                  <ol className="mt-6 grid gap-3 sm:grid-cols-3 md:grid-cols-1">
                    {[
                      "Student submits a completed deliverable",
                      "Employer reviews the submitted work",
                      "Verified outcome is added to the profile",
                    ].map((step, index) => (
                      <li key={step} className="flex items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-[#F5F6F7] text-[9px] font-bold text-slate-700">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="text-xs font-medium leading-5 text-slate-700">
                          {step}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-lg border border-slate-200 bg-[#F5F6F7] p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-600">
                      Review dimensions
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-[9px] font-semibold text-slate-500">
                      <BadgeCheck className="h-3.5 w-3.5 text-blue-600" />
                      Employer-verified criteria
                    </span>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {[
                      ["Delivery quality", "How well the work meets its brief."],
                      ["Problem solving", "How the student approaches challenges."],
                      ["Communication", "How progress and decisions are shared."],
                      ["Reliability", "How consistently commitments are met."],
                    ].map(([category, description], index) => (
                      <div
                        key={category}
                        className="rounded-md border border-slate-300 bg-white p-4 shadow-sm shadow-slate-900/5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">
                            Focus {String(index + 1).padStart(2, "0")}
                          </p>
                          <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                        </div>
                        <p className="mt-2 text-sm font-bold text-slate-800">{category}</p>
                        <p className="mt-1 text-[10px] leading-5 text-slate-500">
                          {description}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-[10px] leading-5 text-slate-500">
                    No reviews have been published yet. Verified feedback will appear here when available.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {verifiedDeliverables.map((item) => (
                  <article
                    key={item.deliverable_id}
                    className="rounded-xl border border-slate-300 bg-white p-6 shadow-sm shadow-slate-900/10 transition-colors hover:border-blue-300"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-700">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-blue-700">
                        Employer verified
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-bold tracking-tight">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {item.organization} · {item.opportunity_type}
                    </p>
                    {item.employer_feedback && (
                      <p className="mt-4 text-sm leading-6 text-slate-600">
                        “{item.employer_feedback}”
                      </p>
                    )}
                    <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4">
                      {item.rating !== null ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                          <Star className="h-4 w-4" />
                          {item.rating} / 5
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Verified completion
                        </span>
                      )}
                      {item.file_url && (
                        <a
                          href={item.file_url.split("\n")[0]}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-700 hover:text-blue-900"
                        >
                          View evidence
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {testimonials.length > 0 && (
              <div className="mt-12">
                <div className="mb-5 flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4 text-blue-600" />
                  <h3 className="text-sm font-bold">Employer feedback</h3>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {testimonials.map((item) => (
                    <blockquote
                      key={`feedback-${item.deliverable_id}`}
                      className="rounded-xl border-l-2 border-blue-600 bg-white p-6 shadow-sm shadow-slate-900/5"
                    >
                      <p className="text-sm leading-7 text-slate-700">
                        “{item.employer_feedback ||
                          `Completed ${item.title} to supervisor standards.`}”
                      </p>
                      <footer className="mt-5 flex items-center justify-between gap-4 text-[10px] font-semibold text-slate-500">
                        <span>{item.organization} · {item.title}</span>
                        {item.rating !== null && (
                          <span className="inline-flex shrink-0 items-center gap-1 text-slate-700">
                            <Star className="h-3.5 w-3.5" />
                            {item.rating}/5
                          </span>
                        )}
                      </footer>
                    </blockquote>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section id="contact" className="scroll-mt-20 border-t border-slate-300 bg-[#ECEFF2] px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">
                SkillBridge AI
              </p>
              <h2 className="mt-3 text-5xl font-semibold tracking-[-0.05em] text-[#172554] sm:text-6xl">
                Start a conversation.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
                Connect about an opportunity, a project, or what comes next.
              </p>
            </div>
            {studentEmail ? (
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`mailto:${studentEmail}`}
                  className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-6 py-3.5 text-xs font-bold text-white shadow-sm shadow-blue-900/10 transition hover:bg-blue-700"
                >
                  <Mail className="h-4 w-4" />
                  Email student
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="h-4 w-4" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy email
                    </>
                  )}
                </button>
              </div>
            ) : (
              <span className="text-xs font-semibold text-slate-600">
                Contact details are not public.
              </span>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-5 py-6 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-2 text-[10px] font-medium text-slate-500 sm:flex-row">
          <span>{studentName} · {university}</span>
          <span>Verified Student Profile · SkillBridge AI</span>
        </div>
      </footer>
    </div>
  );
}
