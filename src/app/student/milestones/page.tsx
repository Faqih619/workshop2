"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import {
  Plus,
  Calendar,
  CheckCircle2,
  CircleDot,
  Circle,
  Target,
  ArrowRight,
  ArrowLeft,
  Pencil,
  Trash2,
  X,
  Sparkles,
  Filter,
  Briefcase,
  FolderKanban,
  Link2,
  Building2,
} from "lucide-react";

type MilestoneCategory = "Learning" | "Interview" | "Portfolio" | "Application";
type MilestoneStatus = "Upcoming" | "In progress" | "Completed";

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
  category: MilestoneCategory | string | null;
  status: MilestoneStatus | string | null;
  action_label: string | null;
  completed_at: string | null;
}

const CATEGORIES: ("All" | MilestoneCategory)[] = [
  "All",
  "Learning",
  "Portfolio",
  "Interview",
  "Application",
];

const STATUSES: ("All" | MilestoneStatus)[] = [
  "All",
  "Upcoming",
  "In progress",
  "Completed",
];

const CATEGORY_BADGE_STYLES: Record<string, string> = {
  Learning: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Portfolio: "bg-purple-50 text-purple-700 border-purple-200",
  Interview: "bg-amber-50 text-amber-700 border-amber-200",
  Application: "bg-sky-50 text-sky-700 border-sky-200",
};

const STATUS_BADGE_STYLES: Record<string, string> = {
  Upcoming: "bg-slate-100 text-slate-700 border-slate-200",
  "In progress": "bg-white text-[#102B4E] border-[#DCE5EE]",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const DEFAULT_ACTION_BY_CATEGORY: Record<MilestoneCategory, string> = {
  Learning: "Continue learning",
  Portfolio: "Update portfolio",
  Interview: "Start practice",
  Application: "Review checklist",
};

function getLocalDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(dateStr: string | null): string {
  if (!dateStr) return "No target date";
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [year, month, day] = parts;
  const localDate = new Date(year, month - 1, day);
  return localDate.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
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

  const [careerGoals, setCareerGoals] = useState<CareerGoal[]>([]);
  const [activeGoal, setActiveGoal] = useState<CareerGoal | null>(null);
  const [milestones, setMilestones] = useState<Milestone[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [primaryUserId, setPrimaryUserId] = useState<string | null>(null);

  // Career Goal Modal
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<CareerGoal | null>(null);
  const [goalTitleDraft, setGoalTitleDraft] = useState("");
  const [goalRoleDraft, setGoalRoleDraft] = useState("");
  const [goalDateDraft, setGoalDateDraft] = useState("");

  // Link Accepted Opportunity to Career Goal Modal
  const [assigningOppTrack, setAssigningOppTrack] = useState<CareerGoal | null>(
    null
  );
  const [selectedParentGoalId, setSelectedParentGoalId] = useState<string>("");

  // Filters inside Roadmap View
  const [selectedCategory, setSelectedCategory] = useState<
    "All" | MilestoneCategory
  >("All");
  const [selectedStatus, setSelectedStatus] = useState<"All" | MilestoneStatus>(
    "All"
  );

  // Add / Edit Milestone Modal
  const [isMilestoneModalOpen, setIsMilestoneModalOpen] = useState(false);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(
    null
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<MilestoneCategory>("Learning");
  const [status, setStatus] = useState<MilestoneStatus>("Upcoming");
  const [dueDate, setDueDate] = useState("");
  const [actionLabel, setActionLabel] = useState("Continue learning");

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      setErrorMsg(null);

      try {
        const { primaryId, candidateIds } = await resolveStudentIdentity();
        setPrimaryUserId(primaryId);

        let goalQuery = supabase
          .from("career_goal")
          .select("*")
          .order("created_at", { ascending: false });

        if (candidateIds.length > 0) {
          goalQuery = goalQuery.in("user_id", candidateIds);
        }

        const { data: goalsData, error: goalsErr } = await goalQuery;
        if (goalsErr) throw goalsErr;

        const loadedGoals = (goalsData as CareerGoal[]) || [];
        setCareerGoals(loadedGoals);

        if (preselectedGoalId) {
          const found = loadedGoals.find(
            (g) => g.goal_id === preselectedGoalId
          );
          if (found) setActiveGoal(found);
        }

        const oppIds = loadedGoals
          .map((g) => g.opportunity_id)
          .filter(Boolean) as string[];

        let msQuery = supabase
          .from("milestone")
          .select("*")
          .order("due_date", { ascending: true, nullsFirst: false });

        if (candidateIds.length > 0) {
          const userFilter = `user_id.in.(${candidateIds.join(",")}),user_id.is.null`;
          if (oppIds.length > 0) {
            msQuery = msQuery.or(
              `${userFilter},opportunity_id.in.(${oppIds.join(",")})`
            );
          } else {
            msQuery = msQuery.or(userFilter);
          }
        }

        const { data: msData, error: msErr } = await msQuery;
        if (msErr) throw msErr;

        setMilestones((msData as Milestone[]) || []);
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to load tracker data."
        );
      } finally {
        setLoading(false);
      }
    };

    init();
  }, [preselectedGoalId]);

  const personalCareerGoals = useMemo(
    () => careerGoals.filter((g) => !g.application_id),
    [careerGoals]
  );

  const acceptedOpportunities = useMemo(
    () => careerGoals.filter((g) => Boolean(g.application_id)),
    [careerGoals]
  );

  const getMilestonesForTrack = (track: CareerGoal) => {
    return milestones.filter(
      (m) =>
        m.goal_id === track.goal_id ||
        (Boolean(track.opportunity_id) &&
          m.opportunity_id === track.opportunity_id)
    );
  };

  // Link or unlink Accepted Opportunity to a Career Goal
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

  // Create or Edit Personal Career Goal
  const openCreateGoalModal = () => {
    setEditingGoal(null);
    setGoalTitleDraft("");
    setGoalRoleDraft("");
    setGoalDateDraft("");
    setIsGoalModalOpen(true);
  };

  const openEditGoalModal = (goal: CareerGoal, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingGoal(goal);
    setGoalTitleDraft(goal.title);
    setGoalRoleDraft(goal.target_role || "");
    setGoalDateDraft(goal.target_date || "");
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
            target_date: goalDateDraft || null,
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
        const newGoal: CareerGoal = {
          goal_id: `CG${Math.floor(100000 + Math.random() * 900000)}`,
          user_id: primaryUserId || "guest",
          application_id: null,
          opportunity_id: null,
          parent_goal_id: null,
          title: goalTitleDraft.trim(),
          target_role: goalRoleDraft.trim() || null,
          target_date: goalDateDraft || null,
          status: "active",
        };

        const { data, error } = await supabase
          .from("career_goal")
          .insert([newGoal])
          .select()
          .single();

        if (error) throw error;
        const created = data as CareerGoal;
        setCareerGoals((prev) => [created, ...prev]);
        setActiveGoal(created);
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

  const goalMilestones = useMemo(() => {
    if (!activeGoal) return [];
    return getMilestonesForTrack(activeGoal);
  }, [milestones, activeGoal]);

  const linkedOpportunitiesForActiveGoal = useMemo(() => {
    if (!activeGoal || activeGoal.application_id) return [];
    return acceptedOpportunities.filter(
      (opp) => opp.parent_goal_id === activeGoal.goal_id
    );
  }, [activeGoal, acceptedOpportunities]);

  const totalCount = goalMilestones.length;
  const completedCount = useMemo(
    () => goalMilestones.filter((m) => m.status === "Completed").length,
    [goalMilestones]
  );
  const inProgressCount = useMemo(
    () => goalMilestones.filter((m) => m.status === "In progress").length,
    [goalMilestones]
  );
  const progressPercent =
    totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  const filteredMilestones = useMemo(() => {
    return goalMilestones.filter((m) => {
      const catMatch =
        selectedCategory === "All" ||
        (m.category || "Learning") === selectedCategory;
      const statusMatch =
        selectedStatus === "All" || (m.status || "Upcoming") === selectedStatus;
      return catMatch && statusMatch;
    });
  }, [goalMilestones, selectedCategory, selectedStatus]);

  const openCreateMilestoneModal = () => {
    setEditingMilestoneId(null);
    setTitle("");
    setDescription("");
    setCategory(activeGoal?.application_id ? "Portfolio" : "Learning");
    setStatus("Upcoming");
    setDueDate("");
    setActionLabel(
      activeGoal?.application_id ? "Update portfolio" : "Continue learning"
    );
    setIsMilestoneModalOpen(true);
  };

  const openEditMilestoneModal = (item: Milestone) => {
    const validCategory = (
      ["Learning", "Interview", "Portfolio", "Application"].includes(
        item.category || ""
      )
        ? item.category
        : "Learning"
    ) as MilestoneCategory;

    const validStatus = (
      ["Upcoming", "In progress", "Completed"].includes(item.status || "")
        ? item.status
        : "Upcoming"
    ) as MilestoneStatus;

    setEditingMilestoneId(item.milestone_id);
    setTitle(item.title);
    setDescription(item.description || "");
    setCategory(validCategory);
    setStatus(validStatus);
    setDueDate(item.due_date || "");
    setActionLabel(
      item.action_label || DEFAULT_ACTION_BY_CATEGORY[validCategory]
    );
    setIsMilestoneModalOpen(true);
  };

  const handleSubmitMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !activeGoal) return;

    setSaving(true);
    setErrorMsg(null);

    const resolvedAction =
      actionLabel.trim() || DEFAULT_ACTION_BY_CATEGORY[category];
    const resolvedCompletedAt =
      status === "Completed" ? getLocalDateString() : null;

    try {
      if (editingMilestoneId) {
        const existing = milestones.find(
          (m) => m.milestone_id === editingMilestoneId
        );
        const { data, error } = await supabase
          .from("milestone")
          .update({
            title: title.trim(),
            description: description.trim() || null,
            due_date: dueDate || null,
            category,
            status,
            action_label: resolvedAction,
            completed_at:
              status === "Completed"
                ? existing?.completed_at || getLocalDateString()
                : null,
          })
          .eq("milestone_id", editingMilestoneId)
          .select()
          .single();

        if (error) throw error;
        setMilestones((prev) =>
          prev.map((m) =>
            m.milestone_id === editingMilestoneId ? (data as Milestone) : m
          )
        );
      } else {
        const newRow: Milestone = {
          milestone_id: `MS${Math.floor(100000 + Math.random() * 900000)}`,
          title: title.trim(),
          description: description.trim() || null,
          due_date: dueDate || null,
          opportunity_id: activeGoal.opportunity_id || null,
          goal_id: activeGoal.goal_id,
          user_id: primaryUserId,
          category,
          status,
          action_label: resolvedAction,
          completed_at: resolvedCompletedAt,
        };

        const { data, error } = await supabase
          .from("milestone")
          .insert([newRow])
          .select()
          .single();

        if (error) throw error;
        setMilestones((prev) => [data as Milestone, ...prev]);
      }

      setIsMilestoneModalOpen(false);
      setEditingMilestoneId(null);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save milestone."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCycleStatus = async (item: Milestone) => {
    const current = (item.status as MilestoneStatus) || "Upcoming";
    const nextStatus: MilestoneStatus =
      current === "Upcoming"
        ? "In progress"
        : current === "In progress"
          ? "Completed"
          : "Upcoming";

    const nextCompletedAt =
      nextStatus === "Completed" ? getLocalDateString() : null;

    const previous = milestones;
    setMilestones((prev) =>
      prev.map((m) =>
        m.milestone_id === item.milestone_id
          ? { ...m, status: nextStatus, completed_at: nextCompletedAt }
          : m
      )
    );

    const { error } = await supabase
      .from("milestone")
      .update({ status: nextStatus, completed_at: nextCompletedAt })
      .eq("milestone_id", item.milestone_id);

    if (error) {
      setMilestones(previous);
      setErrorMsg(error.message);
    }
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    const previous = milestones;
    setMilestones((prev) => prev.filter((m) => m.milestone_id !== milestoneId));

    const { error } = await supabase
      .from("milestone")
      .delete()
      .eq("milestone_id", milestoneId);

    if (error) {
      setMilestones(previous);
      setErrorMsg(error.message);
    }
  };

  // =========================================================================
  // VIEW 1: LARGE CAREER GOALS (TOP) + ACCEPTED OPPORTUNITIES PANEL (BOTTOM)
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
              Manage your personal career goals and track progress across
              accepted opportunities.
            </p>
          </div>

          <button
            onClick={openCreateGoalModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#102B4E] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B1F38]"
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
            {/* TOP SECTION: LARGE FULL-WIDTH CAREER GOAL CARDS */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#102B4E]">
                    <Target className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      My Career Goals
                    </h2>
                    <p className="text-xs text-slate-500">
                      Personal career aspirations and skill development roadmaps
                    </p>
                  </div>
                </div>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {personalCareerGoals.length}{" "}
                  {personalCareerGoals.length === 1 ? "Goal" : "Goals"}
                </span>
              </div>

              {personalCareerGoals.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
                  <FolderKanban className="h-9 w-9 text-teal-500" />
                  <h3 className="mt-3 text-base font-semibold text-slate-900">
                    No personal career goals set yet
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    Create a career goal to organize your learning milestones
                    or link accepted opportunities toward a target role.
                  </p>
                  <button
                    onClick={openCreateGoalModal}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#102B4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38]"
                  >
                    <Plus className="h-4 w-4" />
                    Create Career Goal
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {personalCareerGoals.map((goal) => {
                    const goalItems = getMilestonesForTrack(goal);
                    const done = goalItems.filter(
                      (m) => m.status === "Completed"
                    ).length;
                    const pct =
                      goalItems.length === 0
                        ? 0
                        : Math.round((done / goalItems.length) * 100);

                    const linkedOppCount = acceptedOpportunities.filter(
                      (o) => o.parent_goal_id === goal.goal_id
                    ).length;

                    return (
                      <div
                        key={goal.goal_id}
                        onClick={() => setActiveGoal(goal)}
                        className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs transition hover:border-[#B8CADB] hover:shadow-md"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5EE] bg-white px-3 py-1 text-xs font-semibold text-[#102B4E]">
                              <Target className="h-3.5 w-3.5" />
                              Career Goal
                            </span>

                            <div className="flex items-center gap-2">
                              {linkedOppCount > 0 && (
                                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                  +{linkedOppCount} linked{" "}
                                  {linkedOppCount === 1
                                    ? "opportunity"
                                    : "opportunities"}
                                </span>
                              )}

                              <button
                                onClick={(e) => openEditGoalModal(goal, e)}
                                title="Edit Career Goal"
                                className="rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-slate-100 hover:text-slate-700 group-hover:opacity-100"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          <h3 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-[#102B4E]">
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
                                {done} of {goalItems.length} milestones completed
                              </span>
                              <span className="font-bold text-[#102B4E]">
                                {pct}%
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-[#102B4E] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-xs pt-1">
                            <span className="inline-flex items-center gap-1.5 text-slate-500">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              {formatDisplayDate(goal.target_date)}
                            </span>

                            <span className="inline-flex items-center gap-1 font-semibold text-[#102B4E]">
                              Open Roadmap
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

            {/* BOTTOM SECTION: SEPARATE HORIZONTAL CONTAINER PANEL FOR ACCEPTED OPPORTUNITIES */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Briefcase className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">
                        Accepted Opportunities
                      </h2>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        {acceptedOpportunities.length}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Unlocked automatically from Application Tracker · Keep
                      standalone or link to a Career Goal above
                    </p>
                  </div>
                </div>
              </div>

              {acceptedOpportunities.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-8 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    No accepted opportunities yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Once an employer accepts your application in the Application
                    Tracker, it appears automatically in this section.
                  </p>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {acceptedOpportunities.map((oppTrack) => {
                    const oppItems = getMilestonesForTrack(oppTrack);
                    const done = oppItems.filter(
                      (m) => m.status === "Completed"
                    ).length;
                    const pct =
                      oppItems.length === 0
                        ? 0
                        : Math.round((done / oppItems.length) * 100);

                    const linkedGoal = personalCareerGoals.find(
                      (g) => g.goal_id === oppTrack.parent_goal_id
                    );

                    return (
                      <div
                        key={oppTrack.goal_id}
                        onClick={() => setActiveGoal(oppTrack)}
                        className="group flex cursor-pointer flex-col justify-between gap-4 py-4 first:pt-2 last:pb-1 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:px-3 sm:rounded-xl"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                              <Building2 className="h-3 w-3" />
                              Accepted
                            </span>

                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                              {oppTrack.title}
                            </h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              {formatDisplayDate(oppTrack.target_date)}
                            </span>
                            <span>
                              {done} of {oppItems.length} milestones completed (
                              {pct}%)
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            onClick={(e) => openAssignModal(oppTrack, e)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${linkedGoal
                              ? "border-[#DCE5EE] bg-white text-[#102B4E] hover:bg-[#F3F7FA]"
                              : "border-slate-200 bg-white text-slate-600 hover:border-[#B8CADB] hover:text-[#102B4E]"
                              }`}
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            {linkedGoal
                              ? `Linked: ${linkedGoal.title}`
                              : "Standalone · Link Goal"}
                          </button>

                          <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition group-hover:bg-emerald-700">
                            Open Roadmap
                            <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* Link Accepted Opportunity to Career Goal Modal */}
        {assigningOppTrack && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Link Opportunity to Career Goal
                </h2>
                <button
                  onClick={() => setAssigningOppTrack(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="mt-1 text-xs text-slate-500">
                Attach{" "}
                <strong className="text-slate-800">
                  {assigningOppTrack.title}
                </strong>{" "}
                under a Career Goal or leave it as a standalone accepted track.
              </p>

              <form onSubmit={handleSaveAssignment} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Destination Career Goal
                  </label>
                  <select
                    value={selectedParentGoalId}
                    onChange={(e) => setSelectedParentGoalId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                  >
                    <option value="">
                      Leave as Standalone Accepted Opportunity
                    </option>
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
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#102B4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38] disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Save Link"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Create / Edit Career Goal Modal */}
        {isGoalModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  {editingGoal ? "Edit Career Goal" : "Create Career Goal"}
                </h2>
                <button
                  onClick={() => setIsGoalModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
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
                    placeholder="e.g., Land a Software Engineering Internship for Summer 2027"
                    value={goalTitleDraft}
                    onChange={(e) => setGoalTitleDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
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
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Target Completion Date
                  </label>
                  <input
                    type="date"
                    value={goalDateDraft}
                    onChange={(e) => setGoalDateDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsGoalModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-[#102B4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38] disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Save Career Goal"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: SELECTED ROADMAP (CAREER GOAL OR ACCEPTED OPPORTUNITY CHECKLIST)
  // =========================================================================
  const isAcceptedOpportunityTrack = Boolean(activeGoal.application_id);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <button
            onClick={() => {
              setActiveGoal(null);
              setSelectedCategory("All");
              setSelectedStatus("All");
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102B4E] hover:text-[#102B4E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Overview
          </button>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {isAcceptedOpportunityTrack
              ? "Accepted Opportunity Roadmap"
              : "Career Goal Roadmap"}
          </h1>
        </div>

        <button
          onClick={openCreateMilestoneModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#102B4E] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0B1F38]"
        >
          <Plus className="h-4 w-4" />
          Add milestone
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <strong>Database notice:</strong> {errorMsg}
        </div>
      )}

      {/* Selected Track Banner & Stats */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isAcceptedOpportunityTrack
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-white text-[#102B4E]"
                  }`}
              >
                {isAcceptedOpportunityTrack ? (
                  <Briefcase className="h-5 w-5" />
                ) : (
                  <Target className="h-5 w-5" />
                )}
              </div>
              <div>
                <span
                  className={`text-xs font-semibold uppercase tracking-wider ${isAcceptedOpportunityTrack
                    ? "text-emerald-600"
                    : "text-[#102B4E]"
                    }`}
                >
                  {isAcceptedOpportunityTrack
                    ? "Accepted Opportunity"
                    : "Active Career Goal"}
                </span>
                <h2 className="mt-0.5 text-base font-bold text-slate-900">
                  {activeGoal.title}
                </h2>
                {activeGoal.target_date && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    Target Date: {formatDisplayDate(activeGoal.target_date)}
                  </p>
                )}
              </div>
            </div>

            {!isAcceptedOpportunityTrack && (
              <button
                onClick={(e) => openEditGoalModal(activeGoal, e)}
                className="shrink-0 text-xs font-medium text-slate-500 hover:text-[#102B4E]"
              >
                Edit goal
              </button>
            )}
          </div>

          {linkedOpportunitiesForActiveGoal.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-3 py-2 text-xs">
              <span className="font-semibold text-emerald-900">
                Linked Accepted Opportunities:
              </span>
              {linkedOpportunitiesForActiveGoal.map((opp) => (
                <button
                  key={opp.goal_id}
                  onClick={() => setActiveGoal(opp)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-emerald-700 shadow-2xs hover:bg-emerald-100"
                >
                  <Briefcase className="h-3 w-3" />
                  {opp.title}
                  <ArrowRight className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">
                Milestone Progress ({completedCount} of {totalCount} milestones
                completed)
              </span>
              <span className="font-bold text-[#102B4E]">
                {progressPercent}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${isAcceptedOpportunityTrack ? "bg-emerald-600" : "bg-[#102B4E]"
                  }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:grid-cols-1">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
            <span className="text-xs font-medium text-slate-600">Total</span>
            <span className="text-lg font-bold text-slate-900">
              {totalCount}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-white/70 px-3.5 py-2.5">
            <span className="text-xs font-medium text-[#102B4E]">
              In progress
            </span>
            <span className="text-lg font-bold text-[#102B4E]">
              {inProgressCount}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3.5 py-2.5">
            <span className="text-xs font-medium text-emerald-700">
              Completed
            </span>
            <span className="text-lg font-bold text-emerald-700">
              {completedCount}
            </span>
          </div>
        </div>
      </div>

      {/* Category & Status Filter Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs md:flex-row md:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            Category:
          </span>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${selectedCategory === cat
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
            htmlFor="statusFilter"
            className="text-xs font-medium text-slate-500"
          >
            Status:
          </label>
          <select
            id="statusFilter"
            value={selectedStatus}
            onChange={(e) =>
              setSelectedStatus(e.target.value as "All" | MilestoneStatus)
            }
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#102B4E] focus:outline-none"
          >
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Milestone Cards */}
      {filteredMilestones.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <Sparkles className="h-9 w-9 text-teal-500" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No milestones found
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Add tasks or checkpoints under <strong>{activeGoal.title}</strong>.
          </p>
          <button
            onClick={openCreateMilestoneModal}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#102B4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38]"
          >
            <Plus className="h-4 w-4" />
            Add milestone
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredMilestones.map((item) => {
            const cat = item.category || "Learning";
            const st = item.status || "Upcoming";
            const isDone = st === "Completed";

            return (
              <div
                key={item.milestone_id}
                className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs transition hover:shadow-md ${isDone
                  ? "border-emerald-200/80 bg-emerald-50/10"
                  : "border-slate-200"
                  }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${CATEGORY_BADGE_STYLES[cat] ||
                        "border-slate-200 bg-slate-100 text-slate-700"
                        }`}
                    >
                      {cat}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleCycleStatus(item)}
                        title="Click to cycle status"
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${STATUS_BADGE_STYLES[st] ||
                          "border-slate-200 bg-slate-100 text-slate-700"
                          }`}
                      >
                        {st === "Completed" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : st === "In progress" ? (
                          <CircleDot className="h-3 w-3" />
                        ) : (
                          <Circle className="h-3 w-3" />
                        )}
                        {st}
                      </button>

                      <button
                        onClick={() => openEditMilestoneModal(item)}
                        className="rounded-lg p-1 text-slate-400 opacity-0 transition hover:bg-slate-100 hover:text-slate-700 group-hover:opacity-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      <button
                        onClick={() =>
                          handleDeleteMilestone(item.milestone_id)
                        }
                        className="rounded-lg p-1 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3
                    className={`mt-3 text-base font-semibold leading-snug ${isDone ? "text-slate-500 line-through" : "text-slate-900"
                      }`}
                  >
                    {item.title}
                  </h3>

                  {item.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 border-t border-slate-100 pt-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {isDone && item.completed_at
                        ? `Completed ${formatDisplayDate(item.completed_at)}`
                        : `Due ${formatDisplayDate(item.due_date)}`}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {item.milestone_id}
                    </span>
                  </div>

                  <button
                    onClick={() => handleCycleStatus(item)}
                    className="mt-3 inline-flex w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-[#102B4E] transition hover:bg-white"
                  >
                    <span>
                      {isDone
                        ? "Completed — Click to reopen"
                        : item.action_label || "Continue learning"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Milestone Modal */}
      {isMilestoneModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingMilestoneId ? "Edit Milestone" : "Add New Milestone"}
              </h2>
              <button
                onClick={() => setIsMilestoneModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitMilestone} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Milestone Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Complete frontend responsive prototype"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Checkpoint details or learning steps..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => {
                      const val = e.target.value as MilestoneCategory;
                      setCategory(val);
                      if (!editingMilestoneId) {
                        setActionLabel(DEFAULT_ACTION_BY_CATEGORY[val]);
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                  >
                    <option value="Learning">Learning</option>
                    <option value="Portfolio">Portfolio</option>
                    <option value="Interview">Interview</option>
                    <option value="Application">Application</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as MilestoneStatus)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                  >
                    <option value="Upcoming">Upcoming</option>
                    <option value="In progress">In progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Target Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Action Button Label
                  </label>
                  <input
                    type="text"
                    value={actionLabel}
                    onChange={(e) => setActionLabel(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsMilestoneModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#102B4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38] disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingMilestoneId
                      ? "Save Changes"
                      : "Save Milestone"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Career Goal Modal inside Roadmap View */}
      {isGoalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Edit Career Goal
              </h2>
              <button
                onClick={() => setIsGoalModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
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
                  value={goalTitleDraft}
                  onChange={(e) => setGoalTitleDraft(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Target Role / Focus
                </label>
                <input
                  type="text"
                  value={goalRoleDraft}
                  onChange={(e) => setGoalRoleDraft(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Target Completion Date
                </label>
                <input
                  type="date"
                  value={goalDateDraft}
                  onChange={(e) => setGoalDateDraft(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#102B4E] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsGoalModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#102B4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38] disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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
