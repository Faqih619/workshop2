"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import {
  Plus,
  Calendar,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Pencil,
  X,
  Filter,
  Briefcase,
  FolderKanban,
  FolderOpen,
  Link2,
  Building2,
  Lock,
  RefreshCw,
  ExternalLink,
  FileText,
  Star,
  AlertCircle,
  Clock,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

type DeliverableStatusKey =
  | "pending"
  | "submitted"
  | "revision_requested"
  | "verified";

interface CareerGoal {
  goal_id: string;
  user_id: string;
  application_id: string | null;
  opportunity_id?: string | null;
  parent_goal_id?: string | null;
  title: string;
  target_role: string | null;
  target_date: string | null;
  status: string;
  created_at?: string;
}

interface Milestone {
  milestone_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  opportunity_id: string | null;
  goal_id?: string | null;
  user_id: string | null;
  category: string | null;
  status: string | null;
  action_label: string | null;
  completed_at: string | null;
}

interface ApplicationMeta {
  application_id: string;
  student_id: string;
  opportunity_id: string;
  status: string | null;
  employer_remarks: string | null;
  updated_at: string | null;
}

interface OpportunityMeta {
  opportunity_id: string;
  title: string;
  organizer_id: string | null;
  end_date: string | null;
}

interface DeliverableRow {
  deliverable_id: string;
  file_url: string | null;
  submission_status: string | null;
  rating: number | null;
  employer_feedback: string | null;
  verified_flag: boolean | null;
  milestone_id: string;
  application_id: string;
}

interface EmployerRatingRow {
  rating_id: string;
  application_id: string;
  opportunity_id: string;
  student_id: string;
  employer_id: string;
  rating: number;
  feedback: string | null;
  created_at: string;
}

const EMPLOYER_CATEGORIES = [
  "All",
  "Onboarding",
  "Learning",
  "Project",
  "Deliverable",
  "Review",
];

const CATEGORY_BADGE_STYLES: Record<string, string> = {
  Onboarding: "bg-sky-50 text-sky-700 border-sky-200",
  Learning: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Project: "bg-violet-50 text-violet-700 border-violet-200",
  Deliverable: "bg-purple-50 text-purple-700 border-purple-200",
  Review: "bg-amber-50 text-amber-700 border-amber-200",
  Portfolio: "bg-purple-50 text-purple-700 border-purple-200",
  Interview: "bg-amber-50 text-amber-700 border-amber-200",
  Application: "bg-sky-50 text-sky-700 border-sky-200",
};

const DELIVERABLE_BADGE_STYLES: Record<
  DeliverableStatusKey,
  { label: string; style: string }
> = {
  pending: {
    label: "Pending Submission",
    style: "border-slate-200 bg-slate-100 text-slate-600",
  },
  submitted: {
    label: "Awaiting Review",
    style: "border-amber-200 bg-amber-50 text-amber-700",
  },
  revision_requested: {
    label: "Revision Requested",
    style: "border-rose-200 bg-rose-50 text-rose-700",
  },
  verified: {
    label: "Verified",
    style: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
};

function normalizeStatus(status?: string | null): string {
  return (status ?? "").trim().toLowerCase();
}

function formatDisplayDate(dateStr?: string | null): string {
  if (!dateStr) return "No target date";
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const d = dateOnlyMatch
    ? new Date(
      Number(dateOnlyMatch[1]),
      Number(dateOnlyMatch[2]) - 1,
      Number(dateOnlyMatch[3])
    )
    : new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function parseEvidenceLinks(fileUrl?: string | null): string[] {
  if (!fileUrl) return [];
  return fileUrl
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function isSafeHref(value: string): boolean {
  if (value.startsWith("/")) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function getDeliverableStatus(
  deliverable: DeliverableRow | null
): DeliverableStatusKey {
  if (!deliverable) return "pending";
  if (deliverable.verified_flag === true) return "verified";

  const status = normalizeStatus(deliverable.submission_status);
  if (status === "verified" || status === "approved") return "verified";
  if (
    status.includes("revision") ||
    status.includes("reject") ||
    status.includes("resubmit")
  ) {
    return "revision_requested";
  }
  if (
    status === "submitted" ||
    parseEvidenceLinks(deliverable.file_url).length > 0
  ) {
    return "submitted";
  }
  return "pending";
}

async function resolveStudentIdentity(): Promise<{
  primaryId: string | null;
  candidateIds: string[];
}> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { primaryId: null, candidateIds: [] };

  const ids = new Set<string>([user.id]);
  let primaryId = user.id;

  if (user.email) {
    const { data: userRow } = await supabase
      .from("users")
      .select("user_id")
      .eq("email", user.email)
      .maybeSingle();

    if (userRow?.user_id) {
      ids.add(userRow.user_id);
      primaryId = userRow.user_id;
    }
  }

  return { primaryId, candidateIds: Array.from(ids) };
}

function StudentMilestonesContent() {
  const searchParams = useSearchParams();
  const preselectedGoalId = searchParams.get("goalId");
  const didApplyPreselectRef = useRef(false);

  const [careerGoals, setCareerGoals] = useState<CareerGoal[]>([]);
  const [activeGoal, setActiveGoal] = useState<CareerGoal | null>(null);
  const [returnGoalId, setReturnGoalId] = useState<string | null>(null);
  const [activeMilestoneId, setActiveMilestoneId] = useState<string | null>(
    null
  );

  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [applicationsMap, setApplicationsMap] = useState<
    Record<string, ApplicationMeta>
  >({});
  const [opportunitiesMap, setOpportunitiesMap] = useState<
    Record<string, OpportunityMeta>
  >({});
  const [deliverables, setDeliverables] = useState<DeliverableRow[]>([]);
  const [employerRatingsMap, setEmployerRatingsMap] = useState<
    Record<string, EmployerRatingRow>
  >({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [primaryUserId, setPrimaryUserId] = useState<string | null>(null);

  // Career Goal Folder Modal (no target completion date)
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<CareerGoal | null>(null);
  const [goalTitleDraft, setGoalTitleDraft] = useState("");
  const [goalRoleDraft, setGoalRoleDraft] = useState("");

  // Link Accepted Opportunity to Career Goal Folder Modal
  const [assigningOppTrack, setAssigningOppTrack] = useState<CareerGoal | null>(
    null
  );
  const [selectedParentGoalId, setSelectedParentGoalId] = useState<string>("");

  // Filters inside Accepted / Completed Opportunity Track View
  const [oppCategoryFilter, setOppCategoryFilter] = useState<string>("All");
  const [oppDeliverableFilter, setOppDeliverableFilter] = useState<
    "all" | DeliverableStatusKey
  >("all");

  // Post-Completion Company Rating Form (employer_rating)
  const [companyRatingDraft, setCompanyRatingDraft] = useState<number>(0);
  const [companyFeedbackDraft, setCompanyFeedbackDraft] = useState("");
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingSuccessMsg, setRatingSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadAll = async () => {
      if (refreshTick === 0) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setErrorMsg(null);

      try {
        const { primaryId, candidateIds } = await resolveStudentIdentity();
        if (cancelled) return;
        setPrimaryUserId(primaryId);

        let goalQuery = supabase
          .from("career_goal")
          .select("*")
          .order("created_at", { ascending: false });

        if (candidateIds.length > 0) {
          goalQuery = goalQuery.in("user_id", candidateIds);
        }

        const { data: goalsData, error: goalsErr } = await goalQuery;
        if (cancelled) return;
        if (goalsErr) throw goalsErr;

        const loadedGoals = (goalsData as CareerGoal[]) || [];
        setCareerGoals(loadedGoals);

        if (!didApplyPreselectRef.current && preselectedGoalId) {
          const found = loadedGoals.find(
            (g) => g.goal_id === preselectedGoalId
          );
          if (found) {
            setActiveGoal(found);
            didApplyPreselectRef.current = true;
          }
        } else {
          setActiveGoal((prev) =>
            prev
              ? loadedGoals.find((g) => g.goal_id === prev.goal_id) || prev
              : null
          );
        }

        const appIds = Array.from(
          new Set(
            loadedGoals
              .map((g) => g.application_id)
              .filter(Boolean) as string[]
          )
        );

        const oppIds = Array.from(
          new Set(
            loadedGoals
              .filter((g) => Boolean(g.application_id))
              .map((g) => g.opportunity_id)
              .filter(Boolean) as string[]
          )
        );

        const [employerMsRes, appsRes, oppsRes, delivRes, ratingsRes] =
          await Promise.all([
            oppIds.length > 0
              ? supabase
                .from("milestone")
                .select("*")
                .in("opportunity_id", oppIds)
                .is("goal_id", null)
                .order("due_date", { ascending: true, nullsFirst: false })
              : Promise.resolve({ data: [], error: null }),
            appIds.length > 0
              ? supabase
                .from("application")
                .select(
                  "application_id, student_id, opportunity_id, status, employer_remarks, updated_at"
                )
                .in("application_id", appIds)
              : Promise.resolve({ data: [], error: null }),
            oppIds.length > 0
              ? supabase
                .from("opportunity")
                .select("opportunity_id, title, organizer_id, end_date")
                .in("opportunity_id", oppIds)
              : Promise.resolve({ data: [], error: null }),
            appIds.length > 0
              ? supabase
                .from("deliverable")
                .select(
                  "deliverable_id, file_url, submission_status, rating, employer_feedback, verified_flag, milestone_id, application_id"
                )
                .in("application_id", appIds)
              : Promise.resolve({ data: [], error: null }),
            appIds.length > 0
              ? supabase
                .from("employer_rating")
                .select(
                  "rating_id, application_id, opportunity_id, student_id, employer_id, rating, feedback, created_at"
                )
                .in("application_id", appIds)
              : Promise.resolve({ data: [], error: null }),
          ]);

        if (cancelled) return;
        if (employerMsRes.error) throw employerMsRes.error;
        if (appsRes.error) throw appsRes.error;
        if (oppsRes.error) throw oppsRes.error;
        if (delivRes.error) throw delivRes.error;
        if (ratingsRes.error) throw ratingsRes.error;

        setMilestones((employerMsRes.data as Milestone[]) || []);

        const nextAppsMap: Record<string, ApplicationMeta> = {};
        for (const row of (appsRes.data as ApplicationMeta[]) || []) {
          nextAppsMap[row.application_id] = row;
        }
        setApplicationsMap(nextAppsMap);

        const nextOppsMap: Record<string, OpportunityMeta> = {};
        for (const row of (oppsRes.data as OpportunityMeta[]) || []) {
          nextOppsMap[row.opportunity_id] = row;
        }
        setOpportunitiesMap(nextOppsMap);

        setDeliverables((delivRes.data as DeliverableRow[]) || []);

        const nextRatingsMap: Record<string, EmployerRatingRow> = {};
        for (const row of (ratingsRes.data as EmployerRatingRow[]) || []) {
          nextRatingsMap[row.application_id] = row;
        }
        setEmployerRatingsMap(nextRatingsMap);
      } catch (err: unknown) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : "Failed to load tracker data."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };

    loadAll();
    return () => {
      cancelled = true;
    };
  }, [preselectedGoalId, refreshTick]);

  const deliverableLookup = useMemo(() => {
    const map = new Map<string, DeliverableRow>();
    for (const d of deliverables) {
      map.set(`${d.application_id}:${d.milestone_id}`, d);
    }
    return map;
  }, [deliverables]);

  const personalCareerGoals = useMemo(
    () => careerGoals.filter((g) => !g.application_id),
    [careerGoals]
  );

  const opportunityTracks = useMemo(
    () => careerGoals.filter((g) => Boolean(g.application_id)),
    [careerGoals]
  );

  const getTrackStatus = (track: CareerGoal): string => {
    if (!track.application_id) return normalizeStatus(track.status);
    const app = applicationsMap[track.application_id];
    return normalizeStatus(app?.status || track.status || "accepted");
  };

  const getEmployerMilestones = (track: CareerGoal): Milestone[] => {
    if (!track.opportunity_id) return [];
    return milestones
      .filter((m) => !m.goal_id && m.opportunity_id === track.opportunity_id)
      .sort((a, b) => {
        if (a.due_date && b.due_date && a.due_date !== b.due_date) {
          return a.due_date.localeCompare(b.due_date);
        }
        if (a.due_date && !b.due_date) return -1;
        if (!a.due_date && b.due_date) return 1;
        return a.milestone_id.localeCompare(b.milestone_id);
      });
  };

  const getFolderProgress = (goalId: string) => {
    const linkedOpps = opportunityTracks.filter(
      (o) => o.parent_goal_id === goalId
    );
    let totalMilestones = 0;
    let verifiedMilestones = 0;
    let completedOpportunities = 0;

    for (const opp of linkedOpps) {
      if (getTrackStatus(opp) === "completed") {
        completedOpportunities += 1;
      }
      const oppMs = getEmployerMilestones(opp);
      totalMilestones += oppMs.length;
      for (const ms of oppMs) {
        const d =
          deliverableLookup.get(`${opp.application_id}:${ms.milestone_id}`) ??
          null;
        if (getDeliverableStatus(d) === "verified") {
          verifiedMilestones += 1;
        }
      }
    }

    const percent =
      totalMilestones === 0
        ? 0
        : Math.round((verifiedMilestones / totalMilestones) * 100);

    return {
      linkedOpps,
      linkedCount: linkedOpps.length,
      completedOpportunities,
      totalMilestones,
      verifiedMilestones,
      percent,
    };
  };

  const openTrack = (track: CareerGoal, fromGoalId: string | null = null) => {
    setActiveGoal(track);
    setReturnGoalId(track.application_id ? fromGoalId : null);
    setActiveMilestoneId(null);
    setOppCategoryFilter("All");
    setOppDeliverableFilter("all");
    setCompanyRatingDraft(0);
    setCompanyFeedbackDraft("");
    setRatingSuccessMsg(null);
    setErrorMsg(null);
  };

  const handleBackFromOppTrack = () => {
    setActiveMilestoneId(null);
    setErrorMsg(null);
    setRatingSuccessMsg(null);

    if (returnGoalId) {
      const parent = personalCareerGoals.find(
        (g) => g.goal_id === returnGoalId
      );
      if (parent) {
        setActiveGoal(parent);
        setReturnGoalId(null);
        return;
      }
    }
    setActiveGoal(null);
    setReturnGoalId(null);
  };

  // Link or unlink Accepted/Completed Opportunity to a Career Goal Folder
  const openAssignModal = (oppTrack: CareerGoal, e: React.MouseEvent) => {
    e.stopPropagation();
    setAssigningOppTrack(oppTrack);
    setSelectedParentGoalId(oppTrack.parent_goal_id || "");
  };

  const handleSaveAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningOppTrack) return;

    setSaving(true);
    setErrorMsg(null);
    const resolvedParent = selectedParentGoalId.trim() || null;

    try {
      const { error } = await supabase
        .from("career_goal")
        .update({ parent_goal_id: resolvedParent })
        .eq("goal_id", assigningOppTrack.goal_id);

      if (error) throw error;

      setCareerGoals((prev) =>
        prev.map((g) =>
          g.goal_id === assigningOppTrack.goal_id
            ? { ...g, parent_goal_id: resolvedParent }
            : g
        )
      );
      if (activeGoal?.goal_id === assigningOppTrack.goal_id) {
        setActiveGoal({ ...activeGoal, parent_goal_id: resolvedParent });
      }
      setAssigningOppTrack(null);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to link opportunity."
      );
    } finally {
      setSaving(false);
    }
  };

  // Create or Edit Personal Career Goal Folder (no target completion date)
  const openCreateGoalModal = () => {
    setEditingGoal(null);
    setGoalTitleDraft("");
    setGoalRoleDraft("");
    setIsGoalModalOpen(true);
  };

  const openEditGoalModal = (goal: CareerGoal, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (goal.application_id) return;
    setEditingGoal(goal);
    setGoalTitleDraft(goal.title);
    setGoalRoleDraft(goal.target_role || "");
    setIsGoalModalOpen(true);
  };

  const handleSaveCareerGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitleDraft.trim()) return;

    setSaving(true);
    setErrorMsg(null);

    try {
      if (editingGoal) {
        const { data, error } = await supabase
          .from("career_goal")
          .update({
            title: goalTitleDraft.trim(),
            target_role: goalRoleDraft.trim() || null,
            target_date: null,
          })
          .eq("goal_id", editingGoal.goal_id)
          .select()
          .single();

        if (error) throw error;
        const updated = data as CareerGoal;
        setCareerGoals((prev) =>
          prev.map((g) => (g.goal_id === updated.goal_id ? updated : g))
        );
        if (activeGoal?.goal_id === updated.goal_id) {
          setActiveGoal(updated);
        }
      } else {
        const basePayload = {
          user_id: primaryUserId || "guest",
          application_id: null,
          opportunity_id: null,
          parent_goal_id: null,
          title: goalTitleDraft.trim(),
          target_role: goalRoleDraft.trim() || null,
          target_date: null,
          status: "active",
        };

        let created: CareerGoal | null = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          const newGoalId = `CG${Math.floor(100000 + Math.random() * 900000)}`;
          const { data, error } = await supabase
            .from("career_goal")
            .insert([{ goal_id: newGoalId, ...basePayload }])
            .select()
            .single();

          if (!error) {
            created = data as CareerGoal;
            break;
          }
          if (error.code !== "23505" || attempt === 1) throw error;
        }

        if (created) {
          setCareerGoals((prev) => [created!, ...prev]);
          openTrack(created);
        }
      }

      setIsGoalModalOpen(false);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save career goal."
      );
    } finally {
      setSaving(false);
    }
  };

  // Post-Completion Student -> Company Rating Handler
  const handleSubmitCompanyRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGoal || !activeGoal.application_id || !activeGoal.opportunity_id)
      return;

    if (companyRatingDraft < 1 || companyRatingDraft > 5) {
      setErrorMsg("Please select a rating from 1 to 5 stars.");
      return;
    }

    const app = applicationsMap[activeGoal.application_id];
    const opp = opportunitiesMap[activeGoal.opportunity_id];
    const statusKey = getTrackStatus(activeGoal);

    if (statusKey !== "completed") {
      setErrorMsg(
        "Company rating unlocks after the employer marks your application as completed."
      );
      return;
    }

    if (!opp?.organizer_id) {
      setErrorMsg(
        "Cannot submit rating right now because this opportunity is missing an organizer ID."
      );
      return;
    }

    const studentId = app?.student_id || primaryUserId || activeGoal.user_id;
    if (!studentId) {
      setErrorMsg("Unable to determine student identity for this rating.");
      return;
    }

    setSubmittingRating(true);
    setErrorMsg(null);
    setRatingSuccessMsg(null);

    try {
      const { data, error } = await supabase
        .from("employer_rating")
        .insert([
          {
            application_id: activeGoal.application_id,
            opportunity_id: activeGoal.opportunity_id,
            student_id: studentId,
            employer_id: opp.organizer_id,
            rating: companyRatingDraft,
            feedback: companyFeedbackDraft.trim() || null,
          },
        ])
        .select(
          "rating_id, application_id, opportunity_id, student_id, employer_id, rating, feedback, created_at"
        )
        .single();

      if (error) {
        if (error.code === "23505") {
          const { data: existingRow } = await supabase
            .from("employer_rating")
            .select(
              "rating_id, application_id, opportunity_id, student_id, employer_id, rating, feedback, created_at"
            )
            .eq("application_id", activeGoal.application_id)
            .maybeSingle();

          if (existingRow) {
            setEmployerRatingsMap((prev) => ({
              ...prev,
              [activeGoal.application_id!]: existingRow as EmployerRatingRow,
            }));
          }
          setErrorMsg(
            "You have already submitted a rating for this completed opportunity."
          );
          return;
        }
        throw error;
      }

      const created = data as EmployerRatingRow;
      setEmployerRatingsMap((prev) => ({
        ...prev,
        [created.application_id]: created,
      }));
      setCompanyRatingDraft(0);
      setCompanyFeedbackDraft("");
      setRatingSuccessMsg(
        "Thank you! Your company rating has been saved and shared with the employer."
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to submit company rating."
      );
    } finally {
      setSubmittingRating(false);
    }
  };

  // Shared opportunity row renderer for Overview & Career Goal Folder
  const renderOpportunityRow = (
    oppTrack: CareerGoal,
    fromGoalId: string | null
  ) => {
    const oppItems = getEmployerMilestones(oppTrack);
    const verifiedCount = oppItems.filter((m) => {
      const d =
        deliverableLookup.get(`${oppTrack.application_id}:${m.milestone_id}`) ??
        null;
      return getDeliverableStatus(d) === "verified";
    }).length;
    const pct =
      oppItems.length === 0
        ? 0
        : Math.round((verifiedCount / oppItems.length) * 100);

    const trackStatus = getTrackStatus(oppTrack);
    const isCompleted = trackStatus === "completed";
    const existingRating = oppTrack.application_id
      ? employerRatingsMap[oppTrack.application_id]
      : undefined;

    const linkedGoal = personalCareerGoals.find(
      (g) => g.goal_id === oppTrack.parent_goal_id
    );

    return (
      <div
        key={oppTrack.goal_id}
        onClick={() => openTrack(oppTrack, fromGoalId)}
        className="group flex cursor-pointer flex-col gap-3 rounded-xl px-3 py-4 transition hover:bg-slate-50/80 lg:grid lg:grid-cols-[minmax(0,1fr)_116px_176px_126px] lg:items-center lg:gap-4"
      >
        {/* Col 1: Status pill + Truncated Title + Date/Progress */}
        <div className="min-w-0 space-y-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`inline-flex w-[96px] shrink-0 items-center justify-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${isCompleted
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
            >
              <Building2 className="h-3 w-3 shrink-0" />
              {isCompleted ? "Completed" : "Accepted"}
            </span>

            <h3
              title={oppTrack.title}
              className={`min-w-0 flex-1 truncate text-sm font-bold text-slate-900 ${isCompleted
                  ? "group-hover:text-indigo-700"
                  : "group-hover:text-emerald-700"
                }`}
            >
              {oppTrack.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 sm:pl-[106px]">
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatDisplayDate(oppTrack.target_date)}
            </span>
            <span className="whitespace-nowrap">
              {verifiedCount} of {oppItems.length} milestones verified ({pct}%)
            </span>
          </div>
        </div>

        {/* Col 2: Fixed-width Star Rating Slot */}
        <div className="flex items-center lg:justify-end">
          {existingRating ? (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              Rated {existingRating.rating}/5
            </span>
          ) : isCompleted ? (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-indigo-200/80 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
              <Star className="h-3 w-3" />
              Rate Company
            </span>
          ) : (
            <span className="hidden lg:inline-block" aria-hidden="true" />
          )}
        </div>

        {/* Col 3: Visually Clickable Goal Folder Pill */}
        <div className="flex items-center">
          <button
            type="button"
            onClick={(e) => openAssignModal(oppTrack, e)}
            title={
              linkedGoal
                ? `Linked to "${linkedGoal.title}" — click to change or unlink`
                : "Click to place this opportunity inside a Career Goal folder"
            }
            className={`inline-flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-2xs transition active:scale-[0.98] lg:w-[176px] ${linkedGoal
                ? "border-blue-300 bg-blue-50 text-blue-700 hover:border-blue-400 hover:bg-blue-100 hover:shadow-xs"
                : "border-slate-300 bg-white text-slate-700 hover:border-blue-400 hover:bg-blue-50/50 hover:text-blue-700 hover:shadow-xs"
              }`}
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
              <Link2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {linkedGoal ? "Linked to a Goal" : "Link to a Goal"}
              </span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
          </button>
        </div>

        {/* Col 4: Fixed-width Action Button */}
        <div className="flex items-center lg:justify-end">
          <span
            className={`inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition lg:w-[126px] ${isCompleted
                ? "bg-indigo-600 group-hover:bg-indigo-700"
                : "bg-emerald-600 group-hover:bg-emerald-700"
              }`}
          >
            {isCompleted ? "View & Rate" : "Open Track"}
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </span>
        </div>
      </div>
    );
  };

  // Shared Modals (Link Opportunity + Create/Edit Career Goal Folder)
  const currentlyLinkedGoalForModal = assigningOppTrack?.parent_goal_id
    ? personalCareerGoals.find(
      (g) => g.goal_id === assigningOppTrack.parent_goal_id
    )
    : undefined;

  const assignModal = assigningOppTrack ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Link Opportunity to Career Goal
          </h2>
          <button
            type="button"
            onClick={() => setAssigningOppTrack(null)}
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          Organize{" "}
          <strong className="text-slate-800">{assigningOppTrack.title}</strong>{" "}
          inside a Career Goal folder or leave it standalone.
        </p>

        <div
          className={`mt-3 rounded-xl border px-3 py-2 text-xs ${currentlyLinkedGoalForModal
              ? "border-blue-200 bg-blue-50/70 text-blue-800"
              : "border-slate-200 bg-slate-50 text-slate-600"
            }`}
        >
          {currentlyLinkedGoalForModal ? (
            <>
              Currently in folder:{" "}
              <strong className="font-semibold">
                {currentlyLinkedGoalForModal.title}
              </strong>
            </>
          ) : (
            <>
              Currently: <strong className="font-semibold">Standalone</strong>{" "}
              (not in any folder)
            </>
          )}
        </div>

        <form onSubmit={handleSaveAssignment} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Destination Career Goal Folder
            </label>
            <select
              value={selectedParentGoalId}
              onChange={(e) => setSelectedParentGoalId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">Leave as Standalone Opportunity Track</option>
              {personalCareerGoals.map((g) => (
                <option key={g.goal_id} value={g.goal_id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAssigningOppTrack(null)}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Link"}
            </button>
          </div>
        </form>
      </div>
    </div>
  ) : null;

  const goalModal = isGoalModalOpen ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {editingGoal ? "Edit Career Goal Folder" : "Create Career Goal"}
          </h2>
          <button
            type="button"
            onClick={() => setIsGoalModalOpen(false)}
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSaveCareerGoal} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Career Goal Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Become a Full-Stack Developer"
              value={goalTitleDraft}
              onChange={(e) => setGoalTitleDraft(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Target Role / Focus
            </label>
            <input
              type="text"
              placeholder="e.g., Full-Stack Developer"
              value={goalRoleDraft}
              onChange={(e) => setGoalRoleDraft(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsGoalModalOpen(false)}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Career Goal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  ) : null;

  // =========================================================================
  // VIEW 1: CAREER GOAL FOLDERS (TOP) + ACCEPTED / COMPLETED TRACKS (BOTTOM)
  // =========================================================================
  if (!activeGoal) {
    return (
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Milestone Tracker
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Group accepted and completed opportunities inside Career Goal
              folders and track verified milestone progress at your own pace.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateGoalModal}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            New Career Goal
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <strong>Database notice:</strong> {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
              />
            ))}
          </div>
        ) : (
          <>
            {/* TOP SECTION: CAREER GOAL FOLDERS */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <FolderKanban className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      My Career Goals
                    </h2>
                    <p className="text-xs text-slate-500">
                      Organize accepted and completed opportunities into folders
                    </p>
                  </div>
                </div>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {personalCareerGoals.length}{" "}
                  {personalCareerGoals.length === 1 ? "Folder" : "Folders"}
                </span>
              </div>

              {personalCareerGoals.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
                  <FolderKanban className="h-9 w-9 text-blue-500" />
                  <h3 className="mt-3 text-base font-semibold text-slate-900">
                    No career goal folders yet
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    Create a career goal folder, then link any accepted or
                    completed opportunity below to track combined milestone
                    progress.
                  </p>
                  <button
                    type="button"
                    onClick={openCreateGoalModal}
                    className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" />
                    Create Career Goal
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {personalCareerGoals.map((goal) => {
                    const stats = getFolderProgress(goal.goal_id);

                    return (
                      <div
                        key={goal.goal_id}
                        onClick={() => openTrack(goal)}
                        className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:border-blue-300 hover:shadow-md"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                              <FolderOpen className="h-3.5 w-3.5" />
                              Career Goal
                            </span>

                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${stats.linkedCount > 0
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-500"
                                  }`}
                              >
                                {stats.linkedCount}{" "}
                                {stats.linkedCount === 1
                                  ? "opportunity"
                                  : "opportunities"}
                              </span>

                              <button
                                type="button"
                                onClick={(e) => openEditGoalModal(goal, e)}
                                title="Edit Career Goal Folder"
                                className="cursor-pointer rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-slate-100 hover:text-slate-700 group-hover:opacity-100"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          <h3 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-blue-600">
                            {goal.title}
                          </h3>

                          {goal.target_role && (
                            <p className="mt-1 text-xs font-medium text-slate-500">
                              Target Role: {goal.target_role}
                            </p>
                          )}
                        </div>

                        <div className="mt-6 space-y-3 border-t border-slate-100 pt-4">
                          <div>
                            <div className="mb-1.5 flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-600">
                                {stats.verifiedMilestones} of{" "}
                                {stats.totalMilestones} milestones completed
                              </span>
                              <span className="font-bold text-blue-600">
                                {stats.percent}%
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-blue-600 transition-all"
                                style={{ width: `${stats.percent}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-slate-500">
                              <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                              {stats.completedOpportunities} of{" "}
                              {stats.linkedCount} completed
                            </span>

                            <span className="inline-flex items-center gap-1 font-semibold text-blue-600">
                              Open Folder
                              <ArrowRight className="h-4 w-4" />
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* BOTTOM SECTION: ACCEPTED & COMPLETED OPPORTUNITIES */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Briefcase className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">
                        Accepted &amp; Completed Opportunities
                      </h2>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        {opportunityTracks.length}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Unlocked automatically when accepted · Employer-managed
                      milestones verified via deliverables
                    </p>
                  </div>
                </div>
              </div>

              {opportunityTracks.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-8 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    No accepted opportunities yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Once an employer accepts your application, it appears
                    automatically in this section.
                  </p>
                </div>
              ) : (
                <div className="mt-2 divide-y divide-slate-100">
                  {opportunityTracks.map((oppTrack) =>
                    renderOpportunityRow(oppTrack, null)
                  )}
                </div>
              )}
            </section>
          </>
        )}

        {assignModal}
        {goalModal}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2A / 2C: EMPLOYER OPPORTUNITY TRACK (TABLE + FULL MILESTONE DETAIL)
  // =========================================================================
  if (activeGoal.application_id) {
    const appMeta = applicationsMap[activeGoal.application_id];
    const trackStatus = getTrackStatus(activeGoal);
    const isCompleted = trackStatus === "completed";
    const employerMilestones = getEmployerMilestones(activeGoal);
    const existingRating = employerRatingsMap[activeGoal.application_id];
    const returnFolder = returnGoalId
      ? personalCareerGoals.find((g) => g.goal_id === returnGoalId)
      : undefined;

    const milestoneEntries = employerMilestones.map((ms, idx) => {
      const deliverable =
        deliverableLookup.get(
          `${activeGoal.application_id}:${ms.milestone_id}`
        ) ?? null;
      return {
        code: `M${idx + 1}`,
        milestone: ms,
        deliverable,
        statusKey: getDeliverableStatus(deliverable),
        links: parseEvidenceLinks(deliverable?.file_url),
      };
    });

    // VIEW 2C: FULL MILESTONE DETAIL PAGE
    const selectedEntry = activeMilestoneId
      ? milestoneEntries.find(
        (e) => e.milestone.milestone_id === activeMilestoneId
      )
      : undefined;

    if (selectedEntry) {
      const { code, milestone, deliverable, statusKey, links } = selectedEntry;
      const cat = milestone.category || "Learning";
      const badge = DELIVERABLE_BADGE_STYLES[statusKey];
      const isVerified = statusKey === "verified";
      const isRevision = statusKey === "revision_requested";
      const verifyHref = `/student/verification?applicationId=${encodeURIComponent(
        activeGoal.application_id
      )}&milestoneId=${encodeURIComponent(milestone.milestone_id)}`;

      return (
        <div className="mx-auto max-w-4xl space-y-6 pb-8">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <button
                type="button"
                onClick={() => setActiveMilestoneId(null)}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to {activeGoal.title}
              </button>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                Milestone Details
              </h1>
            </div>

            <button
              type="button"
              disabled={refreshing}
              onClick={() => setRefreshTick((t) => t + 1)}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh Status
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <strong>Notice:</strong> {errorMsg}
            </div>
          )}

          {/* Full Milestone Detail Card */}
          <div
            className={`rounded-2xl border bg-white p-6 shadow-2xs sm:p-8 ${isVerified
                ? "border-emerald-200"
                : isRevision
                  ? "border-rose-200"
                  : "border-slate-200"
              }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-7 items-center rounded-lg bg-slate-100 px-2.5 text-xs font-bold text-slate-700">
                  {code}
                </span>
                <span
                  className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${CATEGORY_BADGE_STYLES[cat] ||
                    "border-slate-200 bg-slate-100 text-slate-700"
                    }`}
                >
                  {cat}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  <Lock className="h-3 w-3" />
                  Employer-Managed
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${badge.style}`}
              >
                {isVerified && <CheckCircle2 className="h-3.5 w-3.5" />}
                {badge.label}
              </span>
            </div>

            <div className="mt-5">
              <h2 className="text-xl font-bold leading-snug text-slate-900">
                {milestone.title}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {activeGoal.title} · Application #{activeGoal.application_id}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 border-y border-slate-100 py-4 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2 text-slate-600">
                <Calendar className="h-4 w-4 text-slate-400" />
                <span>
                  <strong className="font-semibold text-slate-700">
                    Due Date:
                  </strong>{" "}
                  {formatDisplayDate(milestone.due_date)}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-600 sm:justify-end">
                <span>
                  <strong className="font-semibold text-slate-700">
                    Milestone ID:
                  </strong>{" "}
                  <span className="font-mono text-slate-500">
                    {milestone.milestone_id}
                  </span>
                </span>
              </div>
            </div>

            {/* Instructions / Description */}
            <div className="mt-6">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Instructions &amp; Description
              </h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {milestone.description ||
                  "No instructions provided for this milestone."}
              </p>
            </div>

            {/* Submitted Evidence */}
            <div className="mt-6 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
              <h3 className="text-xs font-semibold text-slate-700">
                Submitted Evidence ({links.length})
              </h3>
              {links.length === 0 ? (
                <p className="mt-1.5 text-xs text-slate-500">
                  No evidence submitted yet for this milestone.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2">
                  {links.map((link, i) => (
                    <li key={i} className="text-xs">
                      {isSafeHref(link) ? (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 break-all font-medium text-blue-600 hover:text-blue-700 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          <span>{link}</span>
                        </a>
                      ) : (
                        <span className="break-all text-slate-600">{link}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Employer Feedback & Rating */}
            <div
              className={`mt-5 rounded-xl border p-4 ${isVerified
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                  : isRevision
                    ? "border-rose-200 bg-rose-50/70 text-rose-950"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold">Employer Feedback</h3>
                {deliverable?.rating ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-amber-700 shadow-2xs">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {deliverable.rating} / 5
                  </span>
                ) : null}
              </div>

              {deliverable?.rating && (
                <div className="mt-2 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <Star
                      key={value}
                      className={`h-4 w-4 ${value <= deliverable.rating!
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-300"
                        }`}
                    />
                  ))}
                </div>
              )}

              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">
                {deliverable?.employer_feedback
                  ? deliverable.employer_feedback
                  : isVerified
                    ? "No written feedback provided."
                    : "Employer feedback and rating will appear here after review."}
              </p>
            </div>

            {/* Bottom Action Bar */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              {isVerified || isCompleted ? (
                <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Verified by Employer
                </div>
              ) : (
                <Link
                  href={verifyHref}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition ${isRevision
                      ? "bg-rose-600 text-white hover:bg-rose-700"
                      : statusKey === "submitted"
                        ? "bg-amber-50 text-amber-800 hover:bg-amber-100"
                        : "bg-blue-600 text-white hover:bg-blue-700"
                    }`}
                >
                  <FileText className="h-4 w-4" />
                  <span>
                    {isRevision
                      ? "Resubmit Evidence"
                      : statusKey === "submitted"
                        ? "Update Evidence"
                        : "Submit Evidence"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      );
    }

    // VIEW 2A: OPPORTUNITY TRACK WITH MILESTONES TABLE
    const totalOppMs = milestoneEntries.length;
    const verifiedOppMs = milestoneEntries.filter(
      (e) => e.statusKey === "verified"
    ).length;
    const reviewQueueOppMs = milestoneEntries.filter(
      (e) => e.statusKey === "submitted" || e.statusKey === "revision_requested"
    ).length;
    const oppPct =
      totalOppMs === 0 ? 0 : Math.round((verifiedOppMs / totalOppMs) * 100);

    const filteredEntries = milestoneEntries.filter((entry) => {
      const cat = entry.milestone.category || "Learning";
      const catMatch = oppCategoryFilter === "All" || cat === oppCategoryFilter;
      const stMatch =
        oppDeliverableFilter === "all" ||
        entry.statusKey === oppDeliverableFilter;
      return catMatch && stMatch;
    });

    return (
      <div className="mx-auto max-w-6xl space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <button
              type="button"
              onClick={handleBackFromOppTrack}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {returnFolder
                ? `Back to ${returnFolder.title}`
                : "Back to Overview"}
            </button>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {isCompleted
                ? "Completed Opportunity Track"
                : "Accepted Opportunity Track"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => setRefreshTick((t) => t + 1)}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh Status
            </button>

            {!isCompleted && (
              <Link
                href={`/student/verification?applicationId=${encodeURIComponent(
                  activeGoal.application_id
                )}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
              >
                <FileText className="h-3.5 w-3.5" />
                Submit Evidence
              </Link>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <strong>Notice:</strong> {errorMsg}
          </div>
        )}

        {ratingSuccessMsg && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <span>{ratingSuccessMsg}</span>
            <button
              type="button"
              onClick={() => setRatingSuccessMsg(null)}
              className="cursor-pointer text-emerald-700 hover:text-emerald-900"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Track Banner & Deliverable Stats */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isCompleted
                      ? "bg-indigo-50 text-indigo-600"
                      : "bg-emerald-50 text-emerald-600"
                    }`}
                >
                  <Briefcase className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xs font-semibold uppercase tracking-wider ${isCompleted ? "text-indigo-600" : "text-emerald-600"
                        }`}
                    >
                      {isCompleted ? "Completed Track" : "Accepted Opportunity"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      <Lock className="h-3 w-3" />
                      Employer-Managed · Read-Only
                    </span>
                  </div>
                  <h2 className="mt-0.5 text-base font-bold text-slate-900">
                    {activeGoal.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Application #{activeGoal.application_id}
                    {activeGoal.target_date
                      ? ` · Target Date: ${formatDisplayDate(activeGoal.target_date)}`
                      : ""}
                  </p>
                </div>
              </div>
            </div>

            {appMeta?.employer_remarks && (
              <div
                className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${isCompleted
                    ? "border-indigo-200/80 bg-indigo-50/50 text-indigo-950"
                    : "border-emerald-200/80 bg-emerald-50/50 text-emerald-950"
                  }`}
              >
                <span className="font-semibold">Employer Remarks: </span>
                {appMeta.employer_remarks}
              </div>
            )}

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">
                  Verification Progress ({verifiedOppMs} of {totalOppMs}{" "}
                  milestones verified)
                </span>
                <span
                  className={`font-bold ${isCompleted ? "text-indigo-600" : "text-emerald-600"
                    }`}
                >
                  {oppPct}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${isCompleted ? "bg-indigo-600" : "bg-emerald-600"
                    }`}
                  style={{ width: `${oppPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:grid-cols-1">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
              <span className="text-xs font-medium text-slate-600">Total</span>
              <span className="text-lg font-bold text-slate-900">
                {totalOppMs}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-amber-50/80 px-3.5 py-2.5">
              <span className="text-xs font-medium text-amber-700">
                In review
              </span>
              <span className="text-lg font-bold text-amber-700">
                {reviewQueueOppMs}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-emerald-50/80 px-3.5 py-2.5">
              <span className="text-xs font-medium text-emerald-700">
                Verified
              </span>
              <span className="text-lg font-bold text-emerald-700">
                {verifiedOppMs}
              </span>
            </div>
          </div>
        </div>

        {/* Info Note: How Updates Work */}
        <div className="flex items-start gap-2.5 rounded-xl border border-blue-200/80 bg-blue-50/50 px-4 py-3 text-xs text-blue-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <p>
            Click any milestone row below to view full instructions, submitted
            evidence links, and employer feedback.
            {!isCompleted && (
              <>
                {" "}
                Submit pending deliverables on the{" "}
                <Link
                  href={`/student/verification?applicationId=${encodeURIComponent(
                    activeGoal.application_id
                  )}`}
                  className="font-semibold underline hover:text-blue-700"
                >
                  Verification page
                </Link>
                .
              </>
            )}
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Filter className="h-3.5 w-3.5" />
              Category:
            </span>
            {EMPLOYER_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setOppCategoryFilter(cat)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${oppCategoryFilter === cat
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="deliverableStatusFilter"
              className="text-xs font-medium text-slate-500"
            >
              Status:
            </label>
            <select
              id="deliverableStatusFilter"
              value={oppDeliverableFilter}
              onChange={(e) =>
                setOppDeliverableFilter(
                  e.target.value as "all" | DeliverableStatusKey
                )
              }
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending Submission</option>
              <option value="submitted">Awaiting Review</option>
              <option value="revision_requested">Revision Requested</option>
              <option value="verified">Verified</option>
            </select>
          </div>
        </div>

        {/* Read-Only Employer Milestones TABLE */}
        {milestoneEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
            <Clock className="h-9 w-9 text-slate-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No milestones assigned yet
            </h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Your employer hasn&apos;t added execution milestones for this
              opportunity yet. Check back soon or click Refresh Status above.
            </p>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-10 text-center text-xs text-slate-500">
            No milestones match your selected category or status filter.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="w-16 px-4 py-3">#</th>
                    <th className="px-4 py-3">Milestone</th>
                    <th className="w-32 px-4 py-3">Category</th>
                    <th className="w-36 px-4 py-3">Due Date</th>
                    <th className="w-40 px-4 py-3">Status</th>
                    <th className="w-24 px-4 py-3">Rating</th>
                    <th className="w-24 px-4 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEntries.map((entry) => {
                    const { code, milestone, deliverable, statusKey } = entry;
                    const cat = milestone.category || "Learning";
                    const badge = DELIVERABLE_BADGE_STYLES[statusKey];
                    const isVerified = statusKey === "verified";

                    return (
                      <tr
                        key={milestone.milestone_id}
                        tabIndex={0}
                        onClick={() =>
                          setActiveMilestoneId(milestone.milestone_id)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setActiveMilestoneId(milestone.milestone_id);
                          }
                        }}
                        className="group cursor-pointer transition hover:bg-blue-50/40 focus:bg-blue-50/50 focus:outline-none"
                      >
                        <td className="px-4 py-3.5">
                          <span className="inline-flex h-6 items-center rounded-md bg-slate-100 px-2 text-[11px] font-bold text-slate-600">
                            {code}
                          </span>
                        </td>

                        <td className="max-w-[280px] px-4 py-3.5">
                          <p className="truncate font-semibold text-slate-900 group-hover:text-blue-600">
                            {milestone.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {milestone.description ||
                              "No instructions provided."}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${CATEGORY_BADGE_STYLES[cat] ||
                              "border-slate-200 bg-slate-100 text-slate-700"
                              }`}
                          >
                            {cat}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600">
                          {formatDisplayDate(milestone.due_date)}
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.style}`}
                          >
                            {isVerified && <CheckCircle2 className="h-3 w-3" />}
                            {badge.label}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                          {deliverable?.rating ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              {deliverable.rating}/5
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMilestoneId(milestone.milestone_id);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-600 transition group-hover:bg-blue-100/70"
                          >
                            View
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Post-Completion Company Rating Section (employer_rating) */}
        <section
          className={`rounded-2xl border p-6 shadow-2xs ${isCompleted
              ? "border-indigo-200 bg-white"
              : "border-slate-200 bg-slate-50/70"
            }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${isCompleted
                    ? "bg-indigo-100 text-indigo-700"
                    : "bg-slate-200 text-slate-500"
                  }`}
              >
                <Star className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Rate This Company
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {existingRating
                    ? `Submitted on ${formatDisplayDate(existingRating.created_at)} · Thank you for sharing your experience.`
                    : isCompleted
                      ? "Your track is completed! Share a 1–5 rating and optional feedback about this employer."
                      : "Unlocks automatically once the employer verifies all milestones and marks your application as completed."}
                </p>
              </div>
            </div>

            {existingRating && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {existingRating.rating} / 5
              </span>
            )}
          </div>

          {existingRating ? (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((value) => (
                  <Star
                    key={value}
                    className={`h-5 w-5 ${value <= existingRating.rating
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300"
                      }`}
                  />
                ))}
              </div>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
                {existingRating.feedback || "No written feedback provided."}
              </p>
            </div>
          ) : isCompleted ? (
            <form
              onSubmit={handleSubmitCompanyRating}
              className="mt-4 space-y-4 border-t border-slate-100 pt-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Overall Experience Rating (1–5) *
                </label>
                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((value) => {
                    const active = value <= companyRatingDraft;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setCompanyRatingDraft(value)}
                        aria-label={`Rate company ${value} out of 5`}
                        className="cursor-pointer rounded-lg p-1.5 transition hover:bg-amber-50"
                      >
                        <Star
                          className={`h-6 w-6 ${active
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-300"
                            }`}
                        />
                      </button>
                    );
                  })}
                  <span className="ml-2 text-xs font-medium text-slate-600">
                    {companyRatingDraft > 0
                      ? `${companyRatingDraft} / 5`
                      : "Select stars"}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="company-rating-feedback"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Feedback (Optional)
                </label>
                <textarea
                  id="company-rating-feedback"
                  rows={3}
                  value={companyFeedbackDraft}
                  onChange={(e) => setCompanyFeedbackDraft(e.target.value)}
                  placeholder="Share how clear the milestones, mentorship, and review feedback were..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingRating || companyRatingDraft < 1}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Star className="h-3.5 w-3.5" />
                  {submittingRating ? "Submitting..." : "Submit Company Rating"}
                </button>
              </div>
            </form>
          ) : null}
        </section>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2B: CAREER GOAL FOLDER (NO STUDENT MILESTONES, NO TARGET DATE)
  // =========================================================================
  const folderStats = getFolderProgress(activeGoal.goal_id);

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <button
            type="button"
            onClick={() => {
              setActiveGoal(null);
              setReturnGoalId(null);
              setActiveMilestoneId(null);
              setErrorMsg(null);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Overview
          </button>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Career Goal Folder
          </h1>
        </div>

        <button
          type="button"
          onClick={(e) => openEditGoalModal(activeGoal, e)}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit Folder
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <strong>Database notice:</strong> {errorMsg}
        </div>
      )}

      {/* Selected Career Goal Folder Banner & Rolled-up Stats */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Career Goal Folder
              </span>
              <h2 className="mt-0.5 text-base font-bold text-slate-900">
                {activeGoal.title}
              </h2>
              {activeGoal.target_role && (
                <p className="mt-0.5 text-xs text-slate-500">
                  Target Role: {activeGoal.target_role}
                </p>
              )}
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">
                Combined Milestone Progress ({folderStats.verifiedMilestones} of{" "}
                {folderStats.totalMilestones} milestones completed)
              </span>
              <span className="font-bold text-blue-600">
                {folderStats.percent}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-500"
                style={{ width: `${folderStats.percent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:grid-cols-1">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
            <span className="text-xs font-medium text-slate-600">
              Opportunities
            </span>
            <span className="text-lg font-bold text-slate-900">
              {folderStats.linkedCount}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-indigo-50/70 px-3.5 py-2.5">
            <span className="text-xs font-medium text-indigo-700">
              Completed
            </span>
            <span className="text-lg font-bold text-indigo-700">
              {folderStats.completedOpportunities}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3.5 py-2.5">
            <span className="text-xs font-medium text-emerald-700">
              Milestones
            </span>
            <span className="text-lg font-bold text-emerald-700">
              {folderStats.verifiedMilestones}/{folderStats.totalMilestones}
            </span>
          </div>
        </div>
      </div>

      {/* Linked Opportunities Inside This Folder */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Briefcase className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Opportunities in This Folder
              </h2>
              <p className="text-xs text-slate-500">
                Click any opportunity to inspect its milestones, evidence, and
                ratings
              </p>
            </div>
          </div>

          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {folderStats.linkedCount}
          </span>
        </div>

        {folderStats.linkedOpps.length === 0 ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 py-14 text-center">
            <FolderOpen className="h-9 w-9 text-slate-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              This folder is empty
            </h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Go back to Overview and click <strong>Link to a Goal</strong> on
              any accepted or completed opportunity to place it inside{" "}
              <strong>{activeGoal.title}</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveGoal(null);
                setReturnGoalId(null);
              }}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Overview
            </button>
          </div>
        ) : (
          <div className="mt-2 divide-y divide-slate-100">
            {folderStats.linkedOpps.map((oppTrack) =>
              renderOpportunityRow(oppTrack, activeGoal.goal_id)
            )}
          </div>
        )}
      </section>

      {assignModal}
      {goalModal}
    </div>
  );
}

export default function StudentMilestones() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl p-6 text-sm text-slate-500">
          Loading Milestone Tracker...
        </div>
      }
    >
      <StudentMilestonesContent />
    </Suspense>
  );
}