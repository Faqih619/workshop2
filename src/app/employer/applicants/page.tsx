"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  X,
  GraduationCap,
  Mail,
  Building2,
  Calendar,
  CheckCircle2,
  XCircle,
  Sparkles,
  BookOpen,
  UserRound,
  BriefcaseBusiness,
  Eye,
  ArrowRight,
  Flag,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveEmployerSession } from "@/lib/session";

type RequiredSkill = {
  skill_id: string;
  skill_name: string;
  required_level: number;
};

type EmployerOpportunity = {
  opportunity_id: string;
  title: string;
  opportunity_type: string | null;
  location: string | null;
  arrangement: string | null;
  status: string | null;
  end_date: string | null;
  required_skills: RequiredSkill[];
};

type StudentSkill = {
  skill_id: string;
  skill_name: string;
  category: string | null;
  proficiency_level: string | null;
  numeric_level: number;
};

type StudentProfile = {
  full_name: string | null;
  university: string | null;
  faculty: string | null;
  academic_year: string | null;
  matric_no: string | null;
  bio_summary: string | null;
};

type ApplicantRecord = {
  application_id: string;
  status: string;
  applied_at: string;
  updated_at: string | null;
  employer_remarks: string | null;
  opportunity_id: string;
  student_id: string;
  student_email: string;
  profile: StudentProfile;
  skills: StudentSkill[];
  ai_score: number | null;
  opportunity: EmployerOpportunity;
};

type StatusTab =
  | "all"
  | "submitted"
  | "under review"
  | "accepted"
  | "rejected"
  | "withdrawn"
  | "completed";

type DecisionStatus = "under review" | "accepted" | "rejected";

const PAGE_SIZE = 8;

function normalizeStatus(status?: string | null): string {
  return (status ?? "submitted").trim().toLowerCase();
}

function mapLevelToNumber(level: string | number | null | undefined): number {
  if (typeof level === "number") return level;
  if (!level) return 1;
  const parsed = Number(level);
  if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 5) return parsed;
  const lower = level.toLowerCase();
  if (lower.includes("expert")) return 5;
  if (lower.includes("advanced")) return 4;
  if (lower.includes("intermediate")) return 3;
  if (lower.includes("elementary") || lower.includes("basic")) return 2;
  return 1;
}

function levelLabel(num: number): string {
  switch (num) {
    case 5:
      return "Expert";
    case 4:
      return "Advanced";
    case 3:
      return "Intermediate";
    case 2:
      return "Elementary";
    default:
      return "Beginner";
  }
}

const statusConfig: Record<string, { label: string; badge: string }> = {
  submitted: { label: "Pending Review", badge: "bg-amber-50 text-amber-700" },
  "under review": { label: "Under Review", badge: "bg-blue-50 text-blue-700" },
  accepted: { label: "Accepted", badge: "bg-emerald-50 text-emerald-700" },
  rejected: { label: "Rejected", badge: "bg-red-50 text-red-700" },
  withdrawn: { label: "Withdrawn", badge: "bg-slate-100 text-slate-600" },
  completed: { label: "Completed", badge: "bg-indigo-50 text-indigo-700" },
};

const defaultRemarksByStatus: Record<DecisionStatus, string> = {
  "under review": "Your application is currently under review by our team.",
  accepted:
    "Application accepted! Your opportunity track is now unlocked in the Milestone Tracker.",
  rejected:
    "Thank you for applying. We have selected another candidate for this cohort.",
};

const formatDate = (date?: string | null) => {
  if (!date) return "—";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export default function EmployerApplicantsPage() {
  const [opportunities, setOpportunities] = useState<EmployerOpportunity[]>([]);
  const [applicants, setApplicants] = useState<ApplicantRecord[]>([]);
  const [employerCompanyName, setEmployerCompanyName] = useState(
    "Partner Organization"
  );
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [selectedOpportunityId, setSelectedOpportunityId] =
    useState<string>("all");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedApplicant, setSelectedApplicant] =
    useState<ApplicantRecord | null>(null);
  const [remarksDraft, setRemarksDraft] = useState("");
  const [updatingAction, setUpdatingAction] = useState<
    DecisionStatus | "remarks" | null
  >(null);

  useEffect(() => {
    let cancelled = false;

    const loadApplicants = async () => {
      try {
        const employer = await resolveEmployerSession();
        if (!employer) {
          if (!cancelled) {
            setErrorMessage(
              "Please log in with an employer account to view applicants."
            );
            setLoading(false);
          }
          return;
        }

        const oppIdParam = new URLSearchParams(window.location.search).get(
          "opportunityId"
        );
        if (oppIdParam && !cancelled) {
          setSelectedOpportunityId(oppIdParam);
        }

        const [oppRes, employerProfileRes] = await Promise.all([
          supabase
            .from("opportunity")
            .select(
              "opportunity_id, title, opportunity_type, location, arrangement, status, end_date, opportunity_skill(required_level, skill(skill_id, skill_name))"
            )
            .eq("organizer_id", employer.user_id)
            .order("created_at", { ascending: false }),
          supabase
            .from("profile")
            .select("company_name, full_name")
            .eq("user_id", employer.user_id)
            .maybeSingle(),
        ]);

        if (cancelled) return;

        if (employerProfileRes.data) {
          setEmployerCompanyName(
            employerProfileRes.data.company_name?.trim() ||
            employerProfileRes.data.full_name?.trim() ||
            "Partner Organization"
          );
        }

        if (oppRes.error) {
          setErrorMessage(oppRes.error.message);
          setLoading(false);
          return;
        }

        const formattedOpps: EmployerOpportunity[] = (oppRes.data ?? []).map(
          (item) => {
            const reqSkills: RequiredSkill[] = (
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
              opportunity_type: item.opportunity_type,
              location: item.location,
              arrangement: item.arrangement,
              status: item.status,
              end_date: item.end_date ?? null,
              required_skills: reqSkills,
            };
          }
        );

        setOpportunities(formattedOpps);

        if (formattedOpps.length === 0) {
          setApplicants([]);
          setLoading(false);
          return;
        }

        const oppMap = new Map(formattedOpps.map((o) => [o.opportunity_id, o]));
        const oppIds = formattedOpps.map((o) => o.opportunity_id);

        const { data: appData, error: appError } = await supabase
          .from("application")
          .select(
            "application_id, status, applied_at, updated_at, employer_remarks, opportunity_id, student_id"
          )
          .in("opportunity_id", oppIds)
          .order("applied_at", { ascending: false });

        if (cancelled) return;
        if (appError) {
          setErrorMessage(appError.message);
          setLoading(false);
          return;
        }

        const rawApps = appData ?? [];
        if (rawApps.length === 0) {
          setApplicants([]);
          setLoading(false);
          return;
        }

        const studentIds = [...new Set(rawApps.map((a) => a.student_id))];

        const [profilesRes, usersRes, userSkillsRes, aiRes] = await Promise.all([
          supabase
            .from("profile")
            .select(
              "user_id, full_name, university, faculty, academic_year, matric_no, bio_summary"
            )
            .in("user_id", studentIds),
          supabase
            .from("users")
            .select("user_id, email")
            .in("user_id", studentIds),
          supabase
            .from("user_skill")
            .select(
              "user_id, proficiency_level, skill(skill_id, skill_name, category)"
            )
            .in("user_id", studentIds),
          supabase
            .from("ai_analysis")
            .select("student_id, opportunity_id, compatibility_score")
            .in("student_id", studentIds)
            .in("opportunity_id", oppIds)
            .order("generated_at", { ascending: true }),
        ]);

        if (cancelled) return;

        const profileMap = new Map(
          (profilesRes.data ?? []).map((p) => [p.user_id, p])
        );
        const emailMap = new Map(
          (usersRes.data ?? []).map((u) => [u.user_id, u.email])
        );

        const skillsByStudent = new Map<string, StudentSkill[]>();
        for (const row of (userSkillsRes.data ?? []) as unknown as Array<{
          user_id: string;
          proficiency_level: string | null;
          skill: {
            skill_id: string;
            skill_name: string;
            category: string | null;
          } | null;
        }>) {
          if (!row.skill) continue;
          const existing = skillsByStudent.get(row.user_id) ?? [];
          existing.push({
            skill_id: row.skill.skill_id,
            skill_name: row.skill.skill_name,
            category: row.skill.category,
            proficiency_level: row.proficiency_level,
            numeric_level: mapLevelToNumber(row.proficiency_level),
          });
          skillsByStudent.set(row.user_id, existing);
        }

        const aiScoreMap = new Map<string, number>();
        for (const row of aiRes.data ?? []) {
          if (row.compatibility_score != null) {
            aiScoreMap.set(
              `${row.student_id}:${row.opportunity_id}`,
              Math.round(Number(row.compatibility_score))
            );
          }
        }

        const formattedApplicants: ApplicantRecord[] = rawApps
          .map((app) => {
            const opp = oppMap.get(app.opportunity_id);
            if (!opp) return null;
            const prof = profileMap.get(app.student_id);
            const email = emailMap.get(app.student_id) ?? "";

            return {
              application_id: app.application_id,
              status: normalizeStatus(app.status),
              applied_at: app.applied_at,
              updated_at: app.updated_at ?? null,
              employer_remarks: app.employer_remarks ?? null,
              opportunity_id: app.opportunity_id,
              student_id: app.student_id,
              student_email: email,
              profile: {
                full_name: prof?.full_name ?? null,
                university: prof?.university ?? null,
                faculty: prof?.faculty ?? null,
                academic_year: prof?.academic_year ?? null,
                matric_no: prof?.matric_no ?? null,
                bio_summary: prof?.bio_summary ?? null,
              },
              skills: skillsByStudent.get(app.student_id) ?? [],
              ai_score:
                aiScoreMap.get(`${app.student_id}:${app.opportunity_id}`) ?? null,
              opportunity: opp,
            };
          })
          .filter((item): item is ApplicantRecord => item !== null);

        setApplicants(formattedApplicants);
      } catch {
        if (!cancelled) {
          setErrorMessage("Unable to load applicants. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadApplicants();
    return () => {
      cancelled = true;
    };
  }, []);

  const opportunityCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const app of applicants) {
      map.set(app.opportunity_id, (map.get(app.opportunity_id) ?? 0) + 1);
    }
    return map;
  }, [applicants]);

  const statusCounts = useMemo(() => {
    const base =
      selectedOpportunityId === "all"
        ? applicants
        : applicants.filter((a) => a.opportunity_id === selectedOpportunityId);

    return {
      all: base.length,
      submitted: base.filter((a) => a.status === "submitted").length,
      underReview: base.filter((a) => a.status === "under review").length,
      accepted: base.filter((a) => a.status === "accepted").length,
      rejected: base.filter((a) => a.status === "rejected").length,
      withdrawn: base.filter((a) => a.status === "withdrawn").length,
      completed: base.filter((a) => a.status === "completed").length,
    };
  }, [applicants, selectedOpportunityId]);

  const filteredApplicants = useMemo(() => {
    let result = [...applicants];

    if (selectedOpportunityId !== "all") {
      result = result.filter((a) => a.opportunity_id === selectedOpportunityId);
    }

    if (statusTab !== "all") {
      result = result.filter((a) => a.status === statusTab);
    }

    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter((a) => {
        const hay = [
          a.profile.full_name ?? "",
          a.student_email,
          a.profile.university ?? "",
          a.profile.faculty ?? "",
          a.opportunity.title,
          ...a.skills.map((s) => s.skill_name),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
    }

    result.sort((a, b) => {
      const timeA = new Date(a.applied_at).getTime();
      const timeB = new Date(b.applied_at).getTime();
      return sortOrder === "oldest" ? timeA - timeB : timeB - timeA;
    });

    return result;
  }, [applicants, selectedOpportunityId, statusTab, search, sortOrder]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredApplicants.length / PAGE_SIZE)
  );
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedApplicants = useMemo(() => {
    const start = (safeCurrentPage - 1) * PAGE_SIZE;
    return filteredApplicants.slice(start, start + PAGE_SIZE);
  }, [filteredApplicants, safeCurrentPage]);

  const getDisplayName = (record: ApplicantRecord) =>
    record.profile.full_name?.trim() ||
    record.student_email.split("@")[0] ||
    "Student";

  const getSkillMatchSummary = (record: ApplicantRecord) => {
    const required = record.opportunity.required_skills;
    if (required.length === 0) return null;
    const studentSkillIds = new Set(record.skills.map((s) => s.skill_id));
    let matched = 0;
    for (const req of required) {
      if (studentSkillIds.has(req.skill_id)) matched++;
    }
    return { matched, total: required.length };
  };

  const openApplicantDrawer = (record: ApplicantRecord) => {
    setSelectedApplicant(record);
    setRemarksDraft(record.employer_remarks ?? "");
    setErrorMessage("");
  };

  const closeApplicantDrawer = () => {
    setSelectedApplicant(null);
    setRemarksDraft("");
  };

  const ensureCareerGoalExists = async (
    record: ApplicantRecord
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    const { data: existingGoal, error: existingErr } = await supabase
      .from("career_goal")
      .select("goal_id")
      .eq("application_id", record.application_id)
      .maybeSingle();

    if (existingErr) {
      return { ok: false, error: existingErr.message };
    }

    if (existingGoal?.goal_id) {
      return { ok: true };
    }

    const payload = {
      user_id: record.student_id,
      application_id: record.application_id,
      opportunity_id: record.opportunity_id,
      parent_goal_id: null,
      title: `${record.opportunity.title} (${employerCompanyName})`,
      target_role: record.opportunity.title,
      target_date: record.opportunity.end_date || null,
      status: "active",
    };

    for (let attempt = 0; attempt < 2; attempt++) {
      const newGoalId = `CG${Math.floor(100000 + Math.random() * 900000)}`;
      const { error: insertErr } = await supabase
        .from("career_goal")
        .insert([{ goal_id: newGoalId, ...payload }]);

      if (!insertErr) {
        return { ok: true };
      }

      if (insertErr.code !== "23505" || attempt === 1) {
        return { ok: false, error: insertErr.message };
      }
    }

    return { ok: false, error: "Unable to generate a unique goal ID." };
  };

  const syncApplicantState = (
    applicationId: string,
    patch: Partial<Pick<ApplicantRecord, "status" | "employer_remarks" | "updated_at">>
  ) => {
    setApplicants((prev) =>
      prev.map((item) =>
        item.application_id === applicationId ? { ...item, ...patch } : item
      )
    );
    setSelectedApplicant((prev) =>
      prev && prev.application_id === applicationId
        ? { ...prev, ...patch }
        : prev
    );
  };

  const handleSaveRemarks = async (record: ApplicantRecord) => {
    const cleanedRemarks = remarksDraft.trim() || null;
    const updatedAt = new Date().toISOString();

    setUpdatingAction("remarks");
    setErrorMessage("");
    setActionMessage("");

    const { error } = await supabase
      .from("application")
      .update({
        employer_remarks: cleanedRemarks,
        updated_at: updatedAt,
      })
      .eq("application_id", record.application_id);

    if (error) {
      setErrorMessage(`Failed to save remarks: ${error.message}`);
    } else {
      syncApplicantState(record.application_id, {
        employer_remarks: cleanedRemarks,
        updated_at: updatedAt,
      });
      setRemarksDraft(cleanedRemarks ?? "");
      setActionMessage(`Remarks saved for ${getDisplayName(record)}.`);
    }

    setUpdatingAction(null);
  };

  const handleDecision = async (
    record: ApplicantRecord,
    newStatus: DecisionStatus
  ) => {
    const currentStatus = normalizeStatus(record.status);
    if (currentStatus === "withdrawn" || currentStatus === "completed") {
      return;
    }

    const finalRemarks =
      remarksDraft.trim() || defaultRemarksByStatus[newStatus];
    const updatedAt = new Date().toISOString();

    setUpdatingAction(newStatus);
    setErrorMessage("");
    setActionMessage("");

    const { error } = await supabase
      .from("application")
      .update({
        status: newStatus,
        employer_remarks: finalRemarks,
        updated_at: updatedAt,
      })
      .eq("application_id", record.application_id);

    if (error) {
      setErrorMessage(`Failed to update applicant status: ${error.message}`);
      setUpdatingAction(null);
      return;
    }

    syncApplicantState(record.application_id, {
      status: newStatus,
      employer_remarks: finalRemarks,
      updated_at: updatedAt,
    });
    setRemarksDraft(finalRemarks);

    if (newStatus === "accepted") {
      const goalResult = await ensureCareerGoalExists(record);
      if (!goalResult.ok) {
        setErrorMessage(
          `${getDisplayName(record)} was marked accepted, but creating the Milestone Tracker row failed: ${goalResult.error}`
        );
        setUpdatingAction(null);
        return;
      }

      setActionMessage(
        `${getDisplayName(record)} has been accepted for "${record.opportunity.title}" and unlocked in the Milestone Tracker.`
      );
    } else if (newStatus === "under review") {
      setActionMessage(
        `${getDisplayName(record)} is now marked Under Review for "${record.opportunity.title}".`
      );
    } else {
      setActionMessage(
        `${getDisplayName(record)} has been rejected for "${record.opportunity.title}".`
      );
    }

    setUpdatingAction(null);
  };

  const tabs: { label: string; value: StatusTab; count: number }[] = [
    { label: "All Applicants", value: "all", count: statusCounts.all },
    {
      label: "Pending Review",
      value: "submitted",
      count: statusCounts.submitted,
    },
    {
      label: "Under Review",
      value: "under review",
      count: statusCounts.underReview,
    },
    { label: "Accepted", value: "accepted", count: statusCounts.accepted },
    { label: "Rejected", value: "rejected", count: statusCounts.rejected },
    { label: "Withdrawn", value: "withdrawn", count: statusCounts.withdrawn },
    { label: "Completed", value: "completed", count: statusCounts.completed },
  ];

  const selectedStatus = selectedApplicant
    ? normalizeStatus(selectedApplicant.status)
    : "";
  const isSelectedLocked =
    selectedStatus === "withdrawn" || selectedStatus === "completed";
  const remarksChanged = selectedApplicant
    ? remarksDraft.trim() !== (selectedApplicant.employer_remarks ?? "").trim()
    : false;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">View Applicants</h1>
          <p className="mt-1 text-sm text-slate-500">
            Review student applications across your opportunities, inspect
            candidate profiles, post remarks, and make hiring decisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/employer/milestones"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Flag className="h-4 w-4" />
            Manage Milestones
          </Link>
          <Link
            href="/employer/opportunities"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <BriefcaseBusiness className="h-4 w-4" />
            Manage Opportunities
          </Link>
        </div>
      </div>

      {actionMessage && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage("")}
            className="cursor-pointer text-emerald-700 hover:text-emerald-900"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Card */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* Status Tabs */}
        <div className="border-b border-slate-200 px-5 pt-5">
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {tabs.map((tab) => {
              const active = statusTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => {
                    setStatusTab(tab.value);
                    setCurrentPage(1);
                  }}
                  className={`cursor-pointer border-b-2 pb-3 text-sm font-medium transition ${active
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col gap-3 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search student, university, skill, or role..."
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              value={selectedOpportunityId}
              onChange={(e) => {
                setSelectedOpportunityId(e.target.value);
                setCurrentPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
              aria-label="Filter by opportunity"
            >
              <option value="all">
                All Opportunities ({applicants.length})
              </option>
              {opportunities.map((opp) => (
                <option key={opp.opportunity_id} value={opp.opportunity_id}>
                  {opp.title} ({opportunityCounts.get(opp.opportunity_id) ?? 0})
                </option>
              ))}
            </select>

            <select
              value={sortOrder}
              onChange={(e) =>
                setSortOrder(e.target.value as "newest" | "oldest")
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
              aria-label="Sort applicants"
            >
              <option value="newest">Newest applied</option>
              <option value="oldest">Oldest applied</option>
            </select>
          </div>
        </div>

        {errorMessage && (
          <div className="mx-5 mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto px-5">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-3">Applicant</th>
                <th className="px-3 py-3">Opportunity Applied</th>
                <th className="px-3 py-3">Skills / Match</th>
                <th className="px-3 py-3">Applied Date</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-12 text-center text-sm text-slate-500"
                  >
                    Loading applicants...
                  </td>
                </tr>
              ) : paginatedApplicants.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-12 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      No applicants found.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {applicants.length === 0
                        ? "Students who apply to your published opportunities will appear here."
                        : "Try adjusting your opportunity filter, status tab, or search query."}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedApplicants.map((record) => {
                  const name = getDisplayName(record);
                  const matchSummary = getSkillMatchSummary(record);
                  const statusMeta = statusConfig[record.status] ?? {
                    label: record.status,
                    badge: "bg-slate-100 text-slate-600",
                  };

                  return (
                    <tr
                      key={record.application_id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-3 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-700">
                            {name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {record.student_email || "No email"}
                            </p>
                            {(record.profile.university ||
                              record.profile.faculty) && (
                                <p className="mt-0.5 truncate text-xs text-slate-400">
                                  {[
                                    record.profile.university,
                                    record.profile.faculty,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </p>
                              )}
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-4">
                        <p className="text-sm font-medium text-slate-900">
                          {record.opportunity.title}
                        </p>
                        <p className="mt-0.5 text-xs capitalize text-slate-500">
                          {record.opportunity.opportunity_type?.replaceAll(
                            "_",
                            " "
                          ) || "General"}
                          {record.opportunity.arrangement
                            ? ` · ${record.opportunity.arrangement}`
                            : ""}
                        </p>
                      </td>

                      <td className="px-3 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {record.ai_score !== null && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                              <Sparkles className="h-3 w-3" />
                              {record.ai_score}% AI Match
                            </span>
                          )}
                          {matchSummary ? (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                              {matchSummary.matched}/{matchSummary.total}{" "}
                              required skills
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500">
                              {record.skills.length} listed{" "}
                              {record.skills.length === 1 ? "skill" : "skills"}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-3 py-4 text-sm text-slate-600">
                        {formatDate(record.applied_at)}
                      </td>

                      <td className="px-3 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusMeta.badge}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-3 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openApplicantDrawer(record)}
                          className="cursor-pointer rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          View Details
                        </button>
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
            {filteredApplicants.length === 0
              ? "Showing 0 applicants"
              : `Showing ${(safeCurrentPage - 1) * PAGE_SIZE + 1}–${Math.min(
                safeCurrentPage * PAGE_SIZE,
                filteredApplicants.length
              )} of ${filteredApplicants.length} applicants`}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeCurrentPage === 1}
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              className="cursor-pointer rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <span className="px-2 text-xs text-slate-600">
              Page {safeCurrentPage} of {totalPages}
            </span>

            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() =>
                setCurrentPage((prev) => Math.min(totalPages, prev + 1))
              }
              className="cursor-pointer rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Applicant Details Drawer */}
      {selectedApplicant && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={closeApplicantDrawer}
        >
          <div
            className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-600 text-base font-bold text-white">
                  {getDisplayName(selectedApplicant).charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {getDisplayName(selectedApplicant)}
                  </h2>
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Mail className="h-3.5 w-3.5" />
                    {selectedApplicant.student_email || "No email provided"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeApplicantDrawer}
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close applicant details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-blue-600">
                      Applied Opportunity
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {selectedApplicant.opportunity.title}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Applied on {formatDate(selectedApplicant.applied_at)}
                    </p>
                    {selectedApplicant.updated_at && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        Last updated: {formatDate(selectedApplicant.updated_at)}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusConfig[selectedStatus]?.badge ??
                      "bg-slate-100 text-slate-600"
                      }`}
                  >
                    {statusConfig[selectedStatus]?.label ??
                      selectedApplicant.status}
                  </span>
                </div>

                {selectedApplicant.ai_score !== null && (
                  <div className="mt-3 flex items-center gap-2 border-t border-blue-100 pt-3 text-xs font-medium text-blue-700">
                    <Sparkles className="h-4 w-4" />
                    AI Compatibility Score: {selectedApplicant.ai_score}%
                  </div>
                )}

                {(selectedStatus === "accepted" ||
                  selectedStatus === "completed") && (
                    <div className="mt-3 border-t border-blue-100 pt-3">
                      <Link
                        href={`/employer/milestones?opportunityId=${selectedApplicant.opportunity_id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
                      >
                        {selectedStatus === "completed"
                          ? "View completed milestones & deliverables"
                          : "Manage milestones & review deliverables"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Student Summary
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="flex items-center gap-1.5 text-xs text-slate-400">
                      <Building2 className="h-3.5 w-3.5" />
                      University
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-800">
                      {selectedApplicant.profile.university || "Not specified"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="flex items-center gap-1.5 text-xs text-slate-400">
                      <BookOpen className="h-3.5 w-3.5" />
                      Faculty / Field
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-800">
                      {selectedApplicant.profile.faculty || "Not specified"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="flex items-center gap-1.5 text-xs text-slate-400">
                      <GraduationCap className="h-3.5 w-3.5" />
                      Academic Year
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-800">
                      {selectedApplicant.profile.academic_year ||
                        "Not specified"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="flex items-center gap-1.5 text-xs text-slate-400">
                      <UserRound className="h-3.5 w-3.5" />
                      Matric No.
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-800">
                      {selectedApplicant.profile.matric_no || "Not specified"}
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-lg border border-slate-200 p-4">
                  <p className="text-xs font-medium text-slate-400">
                    Bio &amp; Background
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {selectedApplicant.profile.bio_summary ||
                      "This student has not added a bio summary yet."}
                  </p>
                </div>
              </div>

              {selectedApplicant.opportunity.required_skills.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Required Skills Match
                  </h3>
                  <div className="mt-3 space-y-2">
                    {selectedApplicant.opportunity.required_skills.map((req) => {
                      const studentSkill = selectedApplicant.skills.find(
                        (s) => s.skill_id === req.skill_id
                      );
                      const studentLevel = studentSkill?.numeric_level ?? 0;
                      const isMet = studentLevel >= req.required_level;
                      const isPartial =
                        studentLevel > 0 && studentLevel < req.required_level;

                      return (
                        <div
                          key={req.skill_id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                        >
                          <div>
                            <p className="font-medium text-slate-800">
                              {req.skill_name}
                            </p>
                            <p className="text-xs text-slate-500">
                              Required: L{req.required_level} (
                              {levelLabel(req.required_level)})
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${isMet
                                ? "bg-emerald-50 text-emerald-700"
                                : isPartial
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                          >
                            {studentSkill
                              ? `Student: L${studentLevel} (${levelLabel(studentLevel)})`
                              : "Not listed"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Student Skills ({selectedApplicant.skills.length})
                </h3>
                {selectedApplicant.skills.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    No skills listed on this student&apos;s profile yet.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedApplicant.skills.map((skill) => (
                      <span
                        key={skill.skill_id}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
                      >
                        {skill.skill_name} · L{skill.numeric_level}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Employer Remarks Section */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="employer-remarks"
                    className="text-sm font-semibold text-slate-900"
                  >
                    Employer Remarks
                  </label>
                  {!isSelectedLocked && remarksChanged && (
                    <button
                      type="button"
                      disabled={updatingAction !== null}
                      onClick={() => handleSaveRemarks(selectedApplicant)}
                      className="cursor-pointer text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                    >
                      {updatingAction === "remarks"
                        ? "Saving..."
                        : "Save remarks"}
                    </button>
                  )}
                </div>

                {isSelectedLocked ? (
                  <p className="mt-2 whitespace-pre-line text-sm text-slate-600">
                    {selectedApplicant.employer_remarks ||
                      "No employer remarks recorded."}
                  </p>
                ) : (
                  <>
                    <textarea
                      id="employer-remarks"
                      rows={3}
                      value={remarksDraft}
                      onChange={(e) => setRemarksDraft(e.target.value)}
                      placeholder="Optional note visible to the student (leave blank to use default message on decision)..."
                      className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                    <p className="mt-1.5 text-xs text-slate-500">
                      Visible on the student&apos;s Application Tracker timeline.
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="border-t border-slate-200 bg-slate-50 px-6 py-4">
              {isSelectedLocked ? (
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-medium text-slate-600">
                    {selectedStatus === "withdrawn"
                      ? "This student withdrew their application. No further actions are available."
                      : "This opportunity track is completed and locked."}
                  </p>
                  {selectedStatus === "completed" && (
                    <Link
                      href={`/employer/milestones?opportunityId=${selectedApplicant.opportunity_id}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      View Track
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-500">
                    {selectedStatus === "accepted"
                      ? "Accepted applicants are managed inside Milestones. You can still update remarks above."
                      : "Update application decision for this candidate:"}
                  </p>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {selectedStatus !== "accepted" && (
                      <button
                        type="button"
                        disabled={
                          updatingAction !== null ||
                          selectedStatus === "under review"
                        }
                        onClick={() =>
                          handleDecision(selectedApplicant, "under review")
                        }
                        className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Eye className="h-4 w-4" />
                        {updatingAction === "under review"
                          ? "Updating..."
                          : selectedStatus === "under review"
                            ? "Under Review"
                            : "Mark Under Review"}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={
                        updatingAction !== null ||
                        selectedStatus === "rejected" ||
                        selectedStatus === "accepted"
                      }
                      onClick={() =>
                        handleDecision(selectedApplicant, "rejected")
                      }
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      {updatingAction === "rejected"
                        ? "Rejecting..."
                        : selectedStatus === "rejected"
                          ? "Rejected"
                          : "Reject"}
                    </button>

                    <button
                      type="button"
                      disabled={
                        updatingAction !== null ||
                        selectedStatus === "accepted"
                      }
                      onClick={() =>
                        handleDecision(selectedApplicant, "accepted")
                      }
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {updatingAction === "accepted"
                        ? "Accepting..."
                        : selectedStatus === "accepted"
                          ? "Accepted"
                          : "Accept"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}