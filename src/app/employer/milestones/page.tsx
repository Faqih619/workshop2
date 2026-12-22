"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    AlertTriangle,
    BriefcaseBusiness,
    Calendar,
    CheckCircle2,
    Clock,
    ExternalLink,
    FileText,
    Flag,
    Pencil,
    Plus,
    RefreshCw,
    Send,
    Star,
    Trash2,
    Users,
    X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveEmployerSession } from "@/lib/session";

type EmployerOpportunity = {
    opportunity_id: string;
    title: string;
    opportunity_type: string | null;
    location: string | null;
    arrangement: string | null;
    status: string | null;
    end_date: string | null;
};

type MilestoneRow = {
    milestone_id: string;
    title: string;
    description: string | null;
    due_date: string | null;
    opportunity_id: string | null;
    user_id: string | null;
    category: string | null;
    status: string | null;
    action_label: string | null;
    completed_at: string | null;
    goal_id: string | null;
};

type DeliverableRow = {
    deliverable_id: string;
    file_url: string | null;
    submission_status: string | null;
    rating: number | null;
    employer_feedback: string | null;
    verified_flag: boolean | null;
    milestone_id: string;
    application_id: string;
};

type AcceptedStudentApp = {
    application_id: string;
    student_id: string;
    opportunity_id: string;
    status: string;
    applied_at: string;
    updated_at: string | null;
    employer_remarks: string | null;
    student_name: string;
    student_email: string;
    university: string | null;
    faculty: string | null;
};

type WorkspaceTab = "milestones" | "reviews";
type ReviewFilter =
    | "all"
    | "submitted"
    | "revision_requested"
    | "verified"
    | "pending";

type DeliverableStatusKey =
    | "pending"
    | "submitted"
    | "revision_requested"
    | "verified";

type ReviewItem = {
    key: string;
    application: AcceptedStudentApp;
    milestone: MilestoneRow;
    deliverable: DeliverableRow | null;
    statusKey: DeliverableStatusKey;
    links: string[];
};

const MILESTONE_CATEGORIES = [
    "Onboarding",
    "Learning",
    "Project",
    "Deliverable",
    "Review",
] as const;

const DELIVERABLE_BADGE: Record<
    DeliverableStatusKey,
    { label: string; style: string }
> = {
    pending: {
        label: "Pending Submission",
        style: "border-slate-200 bg-slate-50 text-slate-600",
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

function formatDate(date?: string | null): string {
    if (!date) return "No due date";
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return date;
    return parsed.toLocaleDateString("en-MY", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function sortMilestones(list: MilestoneRow[]): MilestoneRow[] {
    return [...list].sort((a, b) => {
        if (a.due_date && b.due_date && a.due_date !== b.due_date) {
            return a.due_date.localeCompare(b.due_date);
        }
        if (a.due_date && !b.due_date) return -1;
        if (!a.due_date && b.due_date) return 1;
        return a.milestone_id.localeCompare(b.milestone_id);
    });
}

export default function EmployerMilestonesPage() {
    const [opportunities, setOpportunities] = useState<EmployerOpportunity[]>([]);
    const [selectedOpportunityId, setSelectedOpportunityId] = useState("");
    const [loadingOpps, setLoadingOpps] = useState(true);
    const [loadingWorkspace, setLoadingWorkspace] = useState(false);
    const [refreshTick, setRefreshTick] = useState(0);

    const [milestones, setMilestones] = useState<MilestoneRow[]>([]);
    const [students, setStudents] = useState<AcceptedStudentApp[]>([]);
    const [deliverables, setDeliverables] = useState<DeliverableRow[]>([]);

    const [activeTab, setActiveTab] = useState<WorkspaceTab>("milestones");
    const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
    const [selectedStudentId, setSelectedStudentId] = useState<string>("all");

    const [errorMessage, setErrorMessage] = useState("");
    const [actionMessage, setActionMessage] = useState("");

    // Milestone create / edit modal
    const [milestoneModalOpen, setMilestoneModalOpen] = useState(false);
    const [editingMilestone, setEditingMilestone] = useState<MilestoneRow | null>(
        null
    );
    const [titleDraft, setTitleDraft] = useState("");
    const [categoryDraft, setCategoryDraft] = useState<string>("Deliverable");
    const [dueDateDraft, setDueDateDraft] = useState("");
    const [actionLabelDraft, setActionLabelDraft] =
        useState("Submit deliverable");
    const [descriptionDraft, setDescriptionDraft] = useState("");
    const [savingMilestone, setSavingMilestone] = useState(false);

    // Delete milestone confirm modal
    const [deletingMilestone, setDeletingMilestone] =
        useState<MilestoneRow | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Review deliverable drawer
    const [activeReview, setActiveReview] = useState<ReviewItem | null>(null);
    const [ratingDraft, setRatingDraft] = useState<number>(0);
    const [feedbackDraft, setFeedbackDraft] = useState("");
    const [submittingReview, setSubmittingReview] = useState<
        "verify" | "revision" | null
    >(null);

    // Completing application track
    const [completingAppId, setCompletingAppId] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;

        const loadOpportunities = async () => {
            try {
                const employer = await resolveEmployerSession();
                if (!employer) {
                    if (!cancelled) {
                        setErrorMessage(
                            "Please log in with an employer account to manage milestones and review deliverables."
                        );
                        setLoadingOpps(false);
                    }
                    return;
                }

                const { data: oppData, error: oppErr } = await supabase
                    .from("opportunity")
                    .select(
                        "opportunity_id, title, opportunity_type, location, arrangement, status, end_date"
                    )
                    .eq("organizer_id", employer.user_id)
                    .order("created_at", { ascending: false });

                if (cancelled) return;
                if (oppErr) {
                    setErrorMessage(oppErr.message);
                    setLoadingOpps(false);
                    return;
                }

                const list = (oppData as EmployerOpportunity[]) ?? [];
                setOpportunities(list);

                if (list.length > 0) {
                    const urlOppId = new URLSearchParams(window.location.search).get(
                        "opportunityId"
                    );
                    const matched = list.find((o) => o.opportunity_id === urlOppId);
                    setSelectedOpportunityId(
                        matched ? matched.opportunity_id : list[0].opportunity_id
                    );
                }
            } catch {
                if (!cancelled) {
                    setErrorMessage("Unable to load your opportunities. Please try again.");
                }
            } finally {
                if (!cancelled) {
                    setLoadingOpps(false);
                }
            }
        };

        loadOpportunities();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (!selectedOpportunityId) {
            setMilestones([]);
            setStudents([]);
            setDeliverables([]);
            return;
        }

        let cancelled = false;

        const loadWorkspace = async () => {
            setLoadingWorkspace(true);
            setErrorMessage("");

            try {
                const [milestoneRes, appRes] = await Promise.all([
                    supabase
                        .from("milestone")
                        .select(
                            "milestone_id, title, description, due_date, opportunity_id, user_id, category, status, action_label, completed_at, goal_id"
                        )
                        .eq("opportunity_id", selectedOpportunityId)
                        .is("goal_id", null),
                    supabase
                        .from("application")
                        .select(
                            "application_id, student_id, opportunity_id, status, applied_at, updated_at, employer_remarks"
                        )
                        .eq("opportunity_id", selectedOpportunityId)
                        .order("applied_at", { ascending: false }),
                ]);

                if (cancelled) return;
                if (milestoneRes.error) throw milestoneRes.error;
                if (appRes.error) throw appRes.error;

                const loadedMilestones = sortMilestones(
                    (milestoneRes.data as MilestoneRow[]) ?? []
                );

                const activeApps = (appRes.data ?? []).filter((app) => {
                    const st = normalizeStatus(app.status);
                    return st === "accepted" || st === "completed";
                });

                let loadedStudents: AcceptedStudentApp[] = [];
                if (activeApps.length > 0) {
                    const studentIds = [...new Set(activeApps.map((a) => a.student_id))];
                    const [profilesRes, usersRes] = await Promise.all([
                        supabase
                            .from("profile")
                            .select("user_id, full_name, university, faculty")
                            .in("user_id", studentIds),
                        supabase
                            .from("users")
                            .select("user_id, email")
                            .in("user_id", studentIds),
                    ]);

                    if (cancelled) return;

                    const profileMap = new Map(
                        (profilesRes.data ?? []).map((p) => [p.user_id, p])
                    );
                    const emailMap = new Map(
                        (usersRes.data ?? []).map((u) => [u.user_id, u.email])
                    );

                    loadedStudents = activeApps.map((app) => {
                        const prof = profileMap.get(app.student_id);
                        const email = emailMap.get(app.student_id) ?? "";
                        const name =
                            prof?.full_name?.trim() || email.split("@")[0] || "Student";

                        return {
                            application_id: app.application_id,
                            student_id: app.student_id,
                            opportunity_id: app.opportunity_id,
                            status: normalizeStatus(app.status),
                            applied_at: app.applied_at,
                            updated_at: app.updated_at ?? null,
                            employer_remarks: app.employer_remarks ?? null,
                            student_name: name,
                            student_email: email,
                            university: prof?.university ?? null,
                            faculty: prof?.faculty ?? null,
                        };
                    });
                }

                let loadedDeliverables: DeliverableRow[] = [];
                const milestoneIds = loadedMilestones.map((m) => m.milestone_id);
                const appIds = loadedStudents.map((s) => s.application_id);

                if (milestoneIds.length > 0 && appIds.length > 0) {
                    const { data: delData, error: delErr } = await supabase
                        .from("deliverable")
                        .select(
                            "deliverable_id, file_url, submission_status, rating, employer_feedback, verified_flag, milestone_id, application_id"
                        )
                        .in("milestone_id", milestoneIds)
                        .in("application_id", appIds);

                    if (cancelled) return;
                    if (delErr) throw delErr;
                    loadedDeliverables = (delData as DeliverableRow[]) ?? [];
                }

                setMilestones(loadedMilestones);
                setStudents(loadedStudents);
                setDeliverables(loadedDeliverables);
            } catch (err: unknown) {
                if (!cancelled) {
                    setErrorMessage(
                        err instanceof Error
                            ? err.message
                            : "Failed to load milestone workspace."
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoadingWorkspace(false);
                }
            }
        };

        loadWorkspace();
        return () => {
            cancelled = true;
        };
    }, [selectedOpportunityId, refreshTick]);

    const selectedOpportunity = useMemo(
        () =>
            opportunities.find((o) => o.opportunity_id === selectedOpportunityId) ??
            null,
        [opportunities, selectedOpportunityId]
    );

    const deliverableLookup = useMemo(() => {
        const map = new Map<string, DeliverableRow>();
        for (const d of deliverables) {
            map.set(`${d.application_id}:${d.milestone_id}`, d);
        }
        return map;
    }, [deliverables]);

    const allReviewItems = useMemo<ReviewItem[]>(() => {
        const items: ReviewItem[] = [];
        for (const app of students) {
            for (const ms of milestones) {
                const deliverable =
                    deliverableLookup.get(`${app.application_id}:${ms.milestone_id}`) ??
                    null;
                items.push({
                    key: `${app.application_id}:${ms.milestone_id}`,
                    application: app,
                    milestone: ms,
                    deliverable,
                    statusKey: getDeliverableStatus(deliverable),
                    links: parseEvidenceLinks(deliverable?.file_url),
                });
            }
        }
        return items;
    }, [students, milestones, deliverableLookup]);

    const milestoneStats = useMemo(() => {
        const map = new Map<
            string,
            { submitted: number; verified: number; revision: number }
        >();
        for (const ms of milestones) {
            map.set(ms.milestone_id, { submitted: 0, verified: 0, revision: 0 });
        }
        for (const item of allReviewItems) {
            const entry = map.get(item.milestone.milestone_id);
            if (!entry) continue;
            if (item.statusKey === "submitted") entry.submitted += 1;
            if (item.statusKey === "verified") entry.verified += 1;
            if (item.statusKey === "revision_requested") entry.revision += 1;
        }
        return map;
    }, [milestones, allReviewItems]);

    const studentProgress = useMemo(() => {
        return students.map((student) => {
            const total = milestones.length;
            let verified = 0;
            let awaitingReview = 0;
            for (const ms of milestones) {
                const d =
                    deliverableLookup.get(
                        `${student.application_id}:${ms.milestone_id}`
                    ) ?? null;
                const st = getDeliverableStatus(d);
                if (st === "verified") verified += 1;
                if (st === "submitted") awaitingReview += 1;
            }
            const percent = total > 0 ? Math.round((verified / total) * 100) : 0;
            const canComplete =
                student.status === "accepted" && total > 0 && verified === total;

            return {
                student,
                total,
                verified,
                awaitingReview,
                percent,
                canComplete,
            };
        });
    }, [students, milestones, deliverableLookup]);

    const kpiCounts = useMemo(() => {
        const awaiting = allReviewItems.filter(
            (item) => item.statusKey === "submitted"
        ).length;
        const verified = allReviewItems.filter(
            (item) => item.statusKey === "verified"
        ).length;
        return {
            milestones: milestones.length,
            students: students.length,
            awaiting,
            verified,
        };
    }, [allReviewItems, milestones.length, students.length]);

    const filteredReviewItems = useMemo(() => {
        return allReviewItems.filter((item) => {
            const matchStudent =
                selectedStudentId === "all" ||
                item.application.student_id === selectedStudentId;
            const matchStatus =
                reviewFilter === "all" || item.statusKey === reviewFilter;
            return matchStudent && matchStatus;
        });
    }, [allReviewItems, selectedStudentId, reviewFilter]);

    const linkedDeliverablesCount = useMemo(() => {
        if (!deletingMilestone) return 0;
        return deliverables.filter(
            (d) => d.milestone_id === deletingMilestone.milestone_id
        ).length;
    }, [deletingMilestone, deliverables]);

    const handleOpportunityChange = (oppId: string) => {
        setSelectedOpportunityId(oppId);
        setSelectedStudentId("all");
        setReviewFilter("all");
        setActiveReview(null);
        setEditingMilestone(null);
        setMilestoneModalOpen(false);
        setDeletingMilestone(null);
        setActionMessage("");
        setErrorMessage("");
    };

    const openCreateMilestone = () => {
        setEditingMilestone(null);
        setTitleDraft("");
        setCategoryDraft("Deliverable");
        setDueDateDraft("");
        setActionLabelDraft("Submit deliverable");
        setDescriptionDraft("");
        setErrorMessage("");
        setMilestoneModalOpen(true);
    };

    const openEditMilestone = (ms: MilestoneRow) => {
        setEditingMilestone(ms);
        setTitleDraft(ms.title);
        setCategoryDraft(ms.category || "Deliverable");
        setDueDateDraft(ms.due_date || "");
        setActionLabelDraft(ms.action_label || "Submit deliverable");
        setDescriptionDraft(ms.description || "");
        setErrorMessage("");
        setMilestoneModalOpen(true);
    };

    const handleSaveMilestone = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedOpportunityId) return;

        const cleanTitle = titleDraft.trim();
        if (!cleanTitle) {
            setErrorMessage("Milestone title is required.");
            return;
        }

        setSavingMilestone(true);
        setErrorMessage("");
        setActionMessage("");

        try {
            if (editingMilestone) {
                const { data, error } = await supabase
                    .from("milestone")
                    .update({
                        title: cleanTitle,
                        category: categoryDraft,
                        due_date: dueDateDraft.trim() || null,
                        action_label: actionLabelDraft.trim() || "Submit deliverable",
                        description: descriptionDraft.trim() || null,
                    })
                    .eq("milestone_id", editingMilestone.milestone_id)
                    .select(
                        "milestone_id, title, description, due_date, opportunity_id, user_id, category, status, action_label, completed_at, goal_id"
                    )
                    .single();

                if (error) throw error;

                setMilestones((prev) =>
                    sortMilestones(
                        prev.map((m) =>
                            m.milestone_id === editingMilestone.milestone_id
                                ? (data as MilestoneRow)
                                : m
                        )
                    )
                );
                setActionMessage(`Updated milestone "${cleanTitle}".`);
            } else {
                const { data, error } = await supabase
                    .from("milestone")
                    .insert([
                        {
                            title: cleanTitle,
                            category: categoryDraft,
                            due_date: dueDateDraft.trim() || null,
                            action_label: actionLabelDraft.trim() || "Submit deliverable",
                            description: descriptionDraft.trim() || null,
                            opportunity_id: selectedOpportunityId,
                            user_id: null,
                            goal_id: null,
                            status: "Upcoming",
                        },
                    ])
                    .select(
                        "milestone_id, title, description, due_date, opportunity_id, user_id, category, status, action_label, completed_at, goal_id"
                    )
                    .single();

                if (error) throw error;

                setMilestones((prev) =>
                    sortMilestones([...prev, data as MilestoneRow])
                );
                setActionMessage(`Added milestone "${cleanTitle}".`);
            }

            setMilestoneModalOpen(false);
            setEditingMilestone(null);
        } catch (err: unknown) {
            setErrorMessage(
                err instanceof Error ? err.message : "Failed to save milestone."
            );
        } finally {
            setSavingMilestone(false);
        }
    };

    const handleConfirmDeleteMilestone = async () => {
        if (!deletingMilestone) return;
        setIsDeleting(true);
        setErrorMessage("");
        setActionMessage("");

        try {
            const targetId = deletingMilestone.milestone_id;
            const targetTitle = deletingMilestone.title;

            // Remove linked deliverables first to prevent foreign-key failures
            const { error: delErr } = await supabase
                .from("deliverable")
                .delete()
                .eq("milestone_id", targetId);

            if (delErr) throw delErr;

            const { error: msErr } = await supabase
                .from("milestone")
                .delete()
                .eq("milestone_id", targetId);

            if (msErr) throw msErr;

            setMilestones((prev) => prev.filter((m) => m.milestone_id !== targetId));
            setDeliverables((prev) => prev.filter((d) => d.milestone_id !== targetId));
            if (activeReview?.milestone.milestone_id === targetId) {
                setActiveReview(null);
            }

            setDeletingMilestone(null);
            setActionMessage(`Deleted milestone "${targetTitle}".`);
        } catch (err: unknown) {
            setErrorMessage(
                err instanceof Error ? err.message : "Failed to delete milestone."
            );
        } finally {
            setIsDeleting(false);
        }
    };

    const openReviewDrawer = (item: ReviewItem) => {
        setActiveReview(item);
        setRatingDraft(item.deliverable?.rating ?? 0);
        setFeedbackDraft(item.deliverable?.employer_feedback ?? "");
        setErrorMessage("");
    };

    const handleReviewAction = async (mode: "verify" | "revision") => {
        if (!activeReview || !activeReview.deliverable) return;

        const cleanFeedback = feedbackDraft.trim();
        if (mode === "verify" && (ratingDraft < 1 || ratingDraft > 5)) {
            setErrorMessage("Please select a 1–5 star rating before verifying.");
            return;
        }
        if (mode === "revision" && !cleanFeedback) {
            setErrorMessage(
                "Please enter revision feedback so the student knows what to update."
            );
            return;
        }

        setSubmittingReview(mode);
        setErrorMessage("");
        setActionMessage("");

        try {
            const payload =
                mode === "verify"
                    ? {
                        submission_status: "verified",
                        verified_flag: true,
                        rating: ratingDraft,
                        employer_feedback: cleanFeedback || null,
                    }
                    : {
                        submission_status: "revision_requested",
                        verified_flag: false,
                        rating: null,
                        employer_feedback: cleanFeedback,
                    };

            const { data, error } = await supabase
                .from("deliverable")
                .update(payload)
                .eq("deliverable_id", activeReview.deliverable.deliverable_id)
                .select(
                    "deliverable_id, file_url, submission_status, rating, employer_feedback, verified_flag, milestone_id, application_id"
                )
                .single();

            if (error) throw error;

            const updatedDeliverable = data as DeliverableRow;

            setDeliverables((prev) =>
                prev.map((d) =>
                    d.deliverable_id === updatedDeliverable.deliverable_id
                        ? updatedDeliverable
                        : d
                )
            );

            setActiveReview({
                ...activeReview,
                deliverable: updatedDeliverable,
                statusKey: getDeliverableStatus(updatedDeliverable),
            });

            setActionMessage(
                mode === "verify"
                    ? `Verified "${activeReview.milestone.title}" for ${activeReview.application.student_name} with a ${ratingDraft}/5 rating.`
                    : `Requested revision on "${activeReview.milestone.title}" for ${activeReview.application.student_name}.`
            );
        } catch (err: unknown) {
            setErrorMessage(
                err instanceof Error ? err.message : "Failed to save review."
            );
        } finally {
            setSubmittingReview(null);
        }
    };

    const handleMarkApplicationCompleted = async (
        student: AcceptedStudentApp
    ) => {
        setCompletingAppId(student.application_id);
        setErrorMessage("");
        setActionMessage("");

        const updatedAt = new Date().toISOString();
        const completionRemark =
            student.employer_remarks?.trim() ||
            "All assigned milestones have been verified and completed.";

        try {
            const { error: appErr } = await supabase
                .from("application")
                .update({
                    status: "completed",
                    updated_at: updatedAt,
                    employer_remarks: completionRemark,
                })
                .eq("application_id", student.application_id);

            if (appErr) throw appErr;

            const { error: goalErr } = await supabase
                .from("career_goal")
                .update({ status: "completed" })
                .eq("application_id", student.application_id);

            if (goalErr) {
                setErrorMessage(
                    `Application marked completed, but updating career_goal failed: ${goalErr.message}`
                );
            } else {
                setActionMessage(
                    `${student.student_name} is now marked Completed. They can now leave a company rating.`
                );
            }

            setStudents((prev) =>
                prev.map((s) =>
                    s.application_id === student.application_id
                        ? {
                            ...s,
                            status: "completed",
                            updated_at: updatedAt,
                            employer_remarks: completionRemark,
                        }
                        : s
                )
            );

            setActiveReview((prev) =>
                prev && prev.application.application_id === student.application_id
                    ? {
                        ...prev,
                        application: {
                            ...prev.application,
                            status: "completed",
                            updated_at: updatedAt,
                            employer_remarks: completionRemark,
                        },
                    }
                    : prev
            );
        } catch (err: unknown) {
            setErrorMessage(
                err instanceof Error
                    ? err.message
                    : "Failed to mark application as completed."
            );
        } finally {
            setCompletingAppId(null);
        }
    };

    return (
        <div className="mx-auto max-w-7xl space-y-6 pb-10">
            {/* Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Milestones &amp; Reviews
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Define milestones per opportunity, verify student deliverables with
                        1–5 ratings, and complete tracks once all tasks pass.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        disabled={!selectedOpportunityId || loadingWorkspace}
                        onClick={() => setRefreshTick((t) => t + 1)}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <RefreshCw
                            className={`h-4 w-4 ${loadingWorkspace ? "animate-spin" : ""}`}
                        />
                        Refresh
                    </button>

                    <Link
                        href={
                            selectedOpportunityId
                                ? `/employer/applicants?opportunityId=${selectedOpportunityId}`
                                : "/employer/applicants"
                        }
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <Users className="h-4 w-4" />
                        View Applicants
                    </Link>
                </div>
            </div>

            {/* Banners */}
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

            {errorMessage && (
                <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <span>{errorMessage}</span>
                    <button
                        type="button"
                        onClick={() => setErrorMessage("")}
                        className="cursor-pointer text-red-700 hover:text-red-900"
                        aria-label="Dismiss error"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            {/* Opportunity Selector */}
            {loadingOpps ? (
                <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
            ) : opportunities.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                    <BriefcaseBusiness className="h-10 w-10 text-slate-400" />
                    <h2 className="mt-3 text-base font-semibold text-slate-900">
                        No opportunities posted yet
                    </h2>
                    <p className="mt-1 max-w-md text-sm text-slate-500">
                        Post an opportunity first, then come back here to define execution
                        milestones and review accepted student deliverables.
                    </p>
                    <Link
                        href="/employer/opportunities/create"
                        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                        <Plus className="h-4 w-4" />
                        Post Opportunity
                    </Link>
                </div>
            ) : (
                <>
                    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:justify-between">
                        <div className="w-full sm:max-w-lg">
                            <label
                                htmlFor="opp-selector"
                                className="text-xs font-semibold uppercase tracking-wide text-slate-500"
                            >
                                Selected Opportunity
                            </label>
                            <select
                                id="opp-selector"
                                value={selectedOpportunityId}
                                onChange={(e) => handleOpportunityChange(e.target.value)}
                                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                            >
                                {opportunities.map((opp) => (
                                    <option key={opp.opportunity_id} value={opp.opportunity_id}>
                                        {opp.title} ({opp.opportunity_id})
                                    </option>
                                ))}
                            </select>
                            {selectedOpportunity && (
                                <p className="mt-1.5 text-xs text-slate-500">
                                    {[
                                        selectedOpportunity.opportunity_type?.replaceAll("_", " "),
                                        selectedOpportunity.arrangement,
                                        selectedOpportunity.location,
                                        selectedOpportunity.end_date
                                            ? `Ends ${formatDate(selectedOpportunity.end_date)}`
                                            : null,
                                    ]
                                        .filter(Boolean)
                                        .join(" · ")}
                                </p>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={openCreateMilestone}
                            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                        >
                            <Plus className="h-4 w-4" />
                            Add Milestone
                        </button>
                    </div>

                    {/* 4 KPI Cards */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-blue-900/75">
                                    Defined Milestones
                                </span>
                                <Flag className="h-4 w-4 text-blue-600" />
                            </div>
                            <p className="mt-2.5 text-3xl font-bold text-blue-950">
                                {kpiCounts.milestones}
                            </p>
                        </div>

                        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-emerald-900/75">
                                    Accepted / Completed
                                </span>
                                <Users className="h-4 w-4 text-emerald-600" />
                            </div>
                            <p className="mt-2.5 text-3xl font-bold text-emerald-950">
                                {kpiCounts.students}
                            </p>
                        </div>

                        <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-amber-900/75">
                                    Awaiting Review
                                </span>
                                <Clock className="h-4 w-4 text-amber-600" />
                            </div>
                            <p className="mt-2.5 text-3xl font-bold text-amber-950">
                                {kpiCounts.awaiting}
                            </p>
                        </div>

                        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-indigo-900/75">
                                    Verified Deliverables
                                </span>
                                <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                            </div>
                            <p className="mt-2.5 text-3xl font-bold text-indigo-950">
                                {kpiCounts.verified}
                            </p>
                        </div>
                    </div>

                    {/* Main Workspace Card */}
                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        {/* Tabs */}
                        <div className="border-b border-slate-200 px-5 pt-4">
                            <div className="flex flex-wrap gap-6">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("milestones")}
                                    className={`cursor-pointer border-b-2 pb-3 text-sm font-semibold transition ${activeTab === "milestones"
                                            ? "border-blue-600 text-blue-600"
                                            : "border-transparent text-slate-500 hover:text-slate-800"
                                        }`}
                                >
                                    Milestones Setup ({milestones.length})
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab("reviews")}
                                    className={`cursor-pointer border-b-2 pb-3 text-sm font-semibold transition ${activeTab === "reviews"
                                            ? "border-blue-600 text-blue-600"
                                            : "border-transparent text-slate-500 hover:text-slate-800"
                                        }`}
                                >
                                    Deliverables &amp; Student Progress ({kpiCounts.awaiting}{" "}
                                    awaiting)
                                </button>
                            </div>
                        </div>

                        {loadingWorkspace ? (
                            <div className="space-y-3 p-6">
                                {[1, 2, 3].map((n) => (
                                    <div
                                        key={n}
                                        className="h-20 animate-pulse rounded-xl bg-slate-100"
                                    />
                                ))}
                            </div>
                        ) : activeTab === "milestones" ? (
                            /* TAB 1: Milestones Setup */
                            <div className="p-5">
                                {milestones.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-14 text-center">
                                        <Flag className="h-8 w-8 text-blue-500" />
                                        <h3 className="mt-3 text-sm font-semibold text-slate-900">
                                            No milestones created yet
                                        </h3>
                                        <p className="mt-1 max-w-md text-xs text-slate-500">
                                            Add ordered milestones for accepted students to follow and
                                            submit deliverables against.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={openCreateMilestone}
                                            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                                        >
                                            <Plus className="h-4 w-4" />
                                            Create First Milestone
                                        </button>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {milestones.map((ms, idx) => {
                                            const stats = milestoneStats.get(ms.milestone_id) ?? {
                                                submitted: 0,
                                                verified: 0,
                                                revision: 0,
                                            };

                                            return (
                                                <div
                                                    key={ms.milestone_id}
                                                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:border-slate-300 sm:flex-row sm:items-start"
                                                >
                                                    <div className="flex items-start gap-3.5">
                                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">
                                                            M{idx + 1}
                                                        </div>

                                                        <div className="space-y-1">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <h3 className="text-sm font-bold text-slate-900">
                                                                    {ms.title}
                                                                </h3>
                                                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                                                                    {ms.category || "Learning"}
                                                                </span>
                                                                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                                                                    {ms.milestone_id}
                                                                </span>
                                                            </div>

                                                            <p className="text-xs leading-relaxed text-slate-600">
                                                                {ms.description ||
                                                                    "No description provided for this milestone."}
                                                            </p>

                                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
                                                                <span className="inline-flex items-center gap-1">
                                                                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                                                    Due: {formatDate(ms.due_date)}
                                                                </span>
                                                                <span className="inline-flex items-center gap-1">
                                                                    <Send className="h-3.5 w-3.5 text-slate-400" />
                                                                    Action: {ms.action_label || "Submit deliverable"}
                                                                </span>
                                                                {students.length > 0 && (
                                                                    <span className="font-medium text-emerald-700">
                                                                        {stats.verified}/{students.length} verified
                                                                    </span>
                                                                )}
                                                                {stats.submitted > 0 && (
                                                                    <span className="font-semibold text-amber-700">
                                                                        {stats.submitted} awaiting review
                                                                    </span>
                                                                )}
                                                                {stats.revision > 0 && (
                                                                    <span className="font-medium text-rose-700">
                                                                        {stats.revision} revision requested
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-2 sm:pl-4">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditMilestone(ms)}
                                                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                                        >
                                                            <Pencil className="h-3.5 w-3.5" />
                                                            Edit
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeletingMilestone(ms)}
                                                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                            Delete
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        ) : (
                            /* TAB 2: Deliverables & Student Progress */
                            <div className="space-y-6 p-5">
                                {students.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-14 text-center">
                                        <Users className="h-8 w-8 text-slate-400" />
                                        <h3 className="mt-3 text-sm font-semibold text-slate-900">
                                            No accepted students yet
                                        </h3>
                                        <p className="mt-1 max-w-md text-xs text-slate-500">
                                            Accept candidates on the View Applicants page first—their
                                            milestone tracks and submitted deliverables will appear here.
                                        </p>
                                        <Link
                                            href={`/employer/applicants?opportunityId=${selectedOpportunityId}`}
                                            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                                        >
                                            Go to View Applicants
                                        </Link>
                                    </div>
                                ) : (
                                    <>
                                        {/* Student Progress Summary */}
                                        <div className="space-y-3">
                                            <h2 className="text-sm font-bold text-slate-900">
                                                Student Track Completion
                                            </h2>
                                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                                {studentProgress.map(
                                                    ({
                                                        student,
                                                        total,
                                                        verified,
                                                        awaitingReview,
                                                        percent,
                                                        canComplete,
                                                    }) => (
                                                        <div
                                                            key={student.application_id}
                                                            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4"
                                                        >
                                                            <div className="flex items-start justify-between gap-3">
                                                                <div>
                                                                    <p className="text-sm font-bold text-slate-900">
                                                                        {student.student_name}
                                                                    </p>
                                                                    <p className="text-xs text-slate-500">
                                                                        {student.student_email}
                                                                    </p>
                                                                    {student.university && (
                                                                        <p className="mt-0.5 text-xs text-slate-400">
                                                                            {student.university}
                                                                        </p>
                                                                    )}
                                                                </div>

                                                                <span
                                                                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${student.status === "completed"
                                                                            ? "bg-indigo-50 text-indigo-700"
                                                                            : "bg-emerald-50 text-emerald-700"
                                                                        }`}
                                                                >
                                                                    {student.status}
                                                                </span>
                                                            </div>

                                                            <div>
                                                                <div className="flex items-center justify-between text-xs">
                                                                    <span className="font-medium text-slate-600">
                                                                        {verified}/{total} milestones verified (
                                                                        {percent}%)
                                                                    </span>
                                                                    {awaitingReview > 0 && (
                                                                        <span className="font-semibold text-amber-700">
                                                                            {awaitingReview} awaiting review
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                                                    <div
                                                                        className={`h-full rounded-full transition-all ${student.status === "completed"
                                                                                ? "bg-indigo-600"
                                                                                : "bg-emerald-600"
                                                                            }`}
                                                                        style={{ width: `${percent}%` }}
                                                                    />
                                                                </div>
                                                            </div>

                                                            {canComplete && (
                                                                <button
                                                                    type="button"
                                                                    disabled={
                                                                        completingAppId === student.application_id
                                                                    }
                                                                    onClick={() =>
                                                                        handleMarkApplicationCompleted(student)
                                                                    }
                                                                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                                                                >
                                                                    <CheckCircle2 className="h-4 w-4" />
                                                                    {completingAppId === student.application_id
                                                                        ? "Completing..."
                                                                        : "Mark Application Completed"}
                                                                </button>
                                                            )}
                                                        </div>
                                                    )
                                                )}
                                            </div>
                                        </div>

                                        {/* Deliverable Queue */}
                                        {milestones.length === 0 ? (
                                            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/50 p-6 text-center text-xs text-amber-800">
                                                You have {students.length} accepted student(s), but no
                                                milestones defined yet. Switch to{" "}
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("milestones")}
                                                    className="cursor-pointer font-semibold underline"
                                                >
                                                    Milestones Setup
                                                </button>{" "}
                                                to add tasks.
                                            </div>
                                        ) : (
                                            <div className="space-y-4">
                                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                                    <h2 className="text-sm font-bold text-slate-900">
                                                        Deliverable Submissions
                                                    </h2>

                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <select
                                                            value={selectedStudentId}
                                                            onChange={(e) =>
                                                                setSelectedStudentId(e.target.value)
                                                            }
                                                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500"
                                                            aria-label="Filter by student"
                                                        >
                                                            <option value="all">
                                                                All Students ({students.length})
                                                            </option>
                                                            {students.map((s) => (
                                                                <option key={s.student_id} value={s.student_id}>
                                                                    {s.student_name}
                                                                </option>
                                                            ))}
                                                        </select>

                                                        <select
                                                            value={reviewFilter}
                                                            onChange={(e) =>
                                                                setReviewFilter(e.target.value as ReviewFilter)
                                                            }
                                                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-500"
                                                            aria-label="Filter by review status"
                                                        >
                                                            <option value="all">All Statuses</option>
                                                            <option value="submitted">Awaiting Review</option>
                                                            <option value="revision_requested">
                                                                Revision Requested
                                                            </option>
                                                            <option value="verified">Verified</option>
                                                            <option value="pending">
                                                                Pending Submission
                                                            </option>
                                                        </select>
                                                    </div>
                                                </div>

                                                {filteredReviewItems.length === 0 ? (
                                                    <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
                                                        No deliverable entries match your current filters.
                                                    </div>
                                                ) : (
                                                    <div className="overflow-x-auto">
                                                        <table className="w-full min-w-[760px] border-collapse text-left">
                                                            <thead>
                                                                <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                                                    <th className="px-3 py-3">Student</th>
                                                                    <th className="px-3 py-3">Milestone</th>
                                                                    <th className="px-3 py-3">Evidence</th>
                                                                    <th className="px-3 py-3">Status</th>
                                                                    <th className="px-3 py-3">Rating</th>
                                                                    <th className="px-3 py-3 text-right">
                                                                        Action
                                                                    </th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-slate-200 text-xs">
                                                                {filteredReviewItems.map((item) => {
                                                                    const badge = DELIVERABLE_BADGE[item.statusKey];
                                                                    return (
                                                                        <tr
                                                                            key={item.key}
                                                                            className="transition hover:bg-slate-50"
                                                                        >
                                                                            <td className="px-3 py-3.5">
                                                                                <p className="font-semibold text-slate-900">
                                                                                    {item.application.student_name}
                                                                                </p>
                                                                                <p className="text-[11px] text-slate-400">
                                                                                    {item.application.application_id}
                                                                                </p>
                                                                            </td>

                                                                            <td className="px-3 py-3.5">
                                                                                <p className="font-medium text-slate-900">
                                                                                    {item.milestone.title}
                                                                                </p>
                                                                                <p className="text-[11px] text-slate-500">
                                                                                    Due:{" "}
                                                                                    {formatDate(item.milestone.due_date)}
                                                                                </p>
                                                                            </td>

                                                                            <td className="px-3 py-3.5">
                                                                                {item.links.length === 0 ? (
                                                                                    <span className="text-slate-400">
                                                                                        Not submitted
                                                                                    </span>
                                                                                ) : (
                                                                                    <div className="flex flex-col gap-1">
                                                                                        {item.links
                                                                                            .slice(0, 2)
                                                                                            .map((link, i) =>
                                                                                                isSafeHref(link) ? (
                                                                                                    <a
                                                                                                        key={i}
                                                                                                        href={link}
                                                                                                        target="_blank"
                                                                                                        rel="noopener noreferrer"
                                                                                                        className="inline-flex max-w-[200px] items-center gap-1 truncate font-medium text-blue-600 hover:text-blue-700"
                                                                                                    >
                                                                                                        <ExternalLink className="h-3 w-3 shrink-0" />
                                                                                                        <span className="truncate">
                                                                                                            {link}
                                                                                                        </span>
                                                                                                    </a>
                                                                                                ) : (
                                                                                                    <span
                                                                                                        key={i}
                                                                                                        className="max-w-[200px] truncate text-slate-600"
                                                                                                    >
                                                                                                        {link}
                                                                                                    </span>
                                                                                                )
                                                                                            )}
                                                                                        {item.links.length > 2 && (
                                                                                            <span className="text-[11px] text-slate-400">
                                                                                                +{item.links.length - 2} more
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                )}
                                                                            </td>

                                                                            <td className="px-3 py-3.5">
                                                                                <span
                                                                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.style}`}
                                                                                >
                                                                                    {badge.label}
                                                                                </span>
                                                                            </td>

                                                                            <td className="px-3 py-3.5">
                                                                                {item.deliverable?.rating ? (
                                                                                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                                                                                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                                                                                        {item.deliverable.rating}/5
                                                                                    </span>
                                                                                ) : (
                                                                                    <span className="text-slate-400">
                                                                                        —
                                                                                    </span>
                                                                                )}
                                                                            </td>

                                                                            <td className="whitespace-nowrap px-3 py-3.5 text-right">
                                                                                {item.deliverable ? (
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() =>
                                                                                            openReviewDrawer(item)
                                                                                        }
                                                                                        className="cursor-pointer rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                                                                                    >
                                                                                        {item.statusKey === "verified"
                                                                                            ? "View / Edit"
                                                                                            : "Review"}
                                                                                    </button>
                                                                                ) : (
                                                                                    <span className="text-slate-400">
                                                                                        Waiting on student
                                                                                    </span>
                                                                                )}
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        )}
                    </section>
                </>
            )}

            {/* Create / Edit Milestone Modal */}
            {milestoneModalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
                    onClick={() => setMilestoneModalOpen(false)}
                >
                    <form
                        onSubmit={handleSaveMilestone}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">
                                    {editingMilestone ? "Edit Milestone" : "Add Milestone"}
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    {selectedOpportunity?.title}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setMilestoneModalOpen(false)}
                                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                aria-label="Close modal"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="mt-5 space-y-4">
                            <div>
                                <label
                                    htmlFor="ms-title"
                                    className="block text-xs font-semibold text-slate-700"
                                >
                                    Milestone Title <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    id="ms-title"
                                    type="text"
                                    required
                                    value={titleDraft}
                                    onChange={(e) => setTitleDraft(e.target.value)}
                                    placeholder="e.g., Submit UI Wireframe & Architecture Draft"
                                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <label
                                        htmlFor="ms-category"
                                        className="block text-xs font-semibold text-slate-700"
                                    >
                                        Category
                                    </label>
                                    <select
                                        id="ms-category"
                                        value={categoryDraft}
                                        onChange={(e) => setCategoryDraft(e.target.value)}
                                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                                    >
                                        {MILESTONE_CATEGORIES.map((cat) => (
                                            <option key={cat} value={cat}>
                                                {cat}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label
                                        htmlFor="ms-due-date"
                                        className="block text-xs font-semibold text-slate-700"
                                    >
                                        Due Date
                                    </label>
                                    <input
                                        id="ms-due-date"
                                        type="date"
                                        value={dueDateDraft}
                                        onChange={(e) => setDueDateDraft(e.target.value)}
                                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="ms-action"
                                    className="block text-xs font-semibold text-slate-700"
                                >
                                    Action Button Label
                                </label>
                                <input
                                    id="ms-action"
                                    type="text"
                                    value={actionLabelDraft}
                                    onChange={(e) => setActionLabelDraft(e.target.value)}
                                    placeholder="e.g., Submit deliverable"
                                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="ms-description"
                                    className="block text-xs font-semibold text-slate-700"
                                >
                                    Instructions / Description
                                </label>
                                <textarea
                                    id="ms-description"
                                    rows={3}
                                    value={descriptionDraft}
                                    onChange={(e) => setDescriptionDraft(e.target.value)}
                                    placeholder="Describe what the student must build, document, or link as evidence."
                                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                                />
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={() => setMilestoneModalOpen(false)}
                                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingMilestone}
                                className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {savingMilestone
                                    ? "Saving..."
                                    : editingMilestone
                                        ? "Save Changes"
                                        : "Create Milestone"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Milestone Confirm Modal */}
            {deletingMilestone && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
                    onClick={() => setDeletingMilestone(null)}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
                    >
                        <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                                <AlertTriangle className="h-5 w-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Delete Milestone?
                                </h2>
                                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                    Are you sure you want to delete{" "}
                                    <strong>{deletingMilestone.title}</strong>?
                                    {linkedDeliverablesCount > 0 && (
                                        <>
                                            {" "}
                                            This will also remove{" "}
                                            <strong>{linkedDeliverablesCount}</strong> linked student
                                            deliverable record(s).
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>

                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeletingMilestone(null)}
                                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isDeleting}
                                onClick={handleConfirmDeleteMilestone}
                                className="cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isDeleting ? "Deleting..." : "Delete Milestone"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Review Deliverable Drawer */}
            {activeReview && activeReview.deliverable && (
                <div
                    className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
                    onClick={() => setActiveReview(null)}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-5">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                                    Deliverable Review
                                </p>
                                <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                                    {activeReview.milestone.title}
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    {activeReview.application.student_name} ·{" "}
                                    {activeReview.application.student_email}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setActiveReview(null)}
                                className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                aria-label="Close review drawer"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                            <div className="flex flex-wrap items-center gap-2">
                                <span
                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${DELIVERABLE_BADGE[activeReview.statusKey].style
                                        }`}
                                >
                                    {DELIVERABLE_BADGE[activeReview.statusKey].label}
                                </span>
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-500">
                                    {activeReview.deliverable.deliverable_id}
                                </span>
                            </div>

                            {activeReview.milestone.description && (
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                                    <p className="text-xs font-semibold text-slate-500">
                                        Milestone Requirement
                                    </p>
                                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                                        {activeReview.milestone.description}
                                    </p>
                                </div>
                            )}

                            {/* Evidence Links */}
                            <div>
                                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                                    <FileText className="h-4 w-4 text-slate-400" />
                                    Submitted Evidence ({activeReview.links.length})
                                </h3>
                                {activeReview.links.length === 0 ? (
                                    <p className="mt-2 rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                                        No file URLs or evidence links attached yet.
                                    </p>
                                ) : (
                                    <ul className="mt-2 space-y-2">
                                        {activeReview.links.map((link, idx) => (
                                            <li
                                                key={idx}
                                                className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                                            >
                                                {isSafeHref(link) ? (
                                                    <a
                                                        href={link}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 break-all font-medium text-blue-600 hover:text-blue-700"
                                                    >
                                                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                                        {link}
                                                    </a>
                                                ) : (
                                                    <span className="break-all text-slate-700">
                                                        {link}
                                                    </span>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            {/* 1–5 Star Rating */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-900">
                                    Deliverable Rating (1–5)
                                </label>
                                <div className="mt-2 flex items-center gap-1.5">
                                    {[1, 2, 3, 4, 5].map((value) => {
                                        const active = value <= ratingDraft;
                                        return (
                                            <button
                                                key={value}
                                                type="button"
                                                onClick={() => setRatingDraft(value)}
                                                className="cursor-pointer rounded-lg p-1.5 transition hover:bg-amber-50"
                                                aria-label={`Rate ${value} out of 5`}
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
                                        {ratingDraft > 0 ? `${ratingDraft} / 5` : "Not rated"}
                                    </span>
                                </div>
                                <p className="mt-1 text-xs text-slate-500">
                                    Required when verifying a deliverable.
                                </p>
                            </div>

                            {/* Employer Feedback */}
                            <div>
                                <label
                                    htmlFor="del-feedback"
                                    className="block text-sm font-semibold text-slate-900"
                                >
                                    Employer Feedback
                                </label>
                                <textarea
                                    id="del-feedback"
                                    rows={4}
                                    value={feedbackDraft}
                                    onChange={(e) => setFeedbackDraft(e.target.value)}
                                    placeholder="Share specific strengths or list changes required before verification..."
                                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                />
                            </div>
                        </div>

                        <div className="border-t border-slate-200 bg-slate-50 px-6 py-4">
                            <div className="flex flex-wrap justify-end gap-2.5">
                                <button
                                    type="button"
                                    disabled={
                                        submittingReview !== null || !feedbackDraft.trim()
                                    }
                                    onClick={() => handleReviewAction("revision")}
                                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {submittingReview === "revision"
                                        ? "Sending..."
                                        : "Request Revision"}
                                </button>

                                <button
                                    type="button"
                                    disabled={submittingReview !== null || ratingDraft < 1}
                                    onClick={() => handleReviewAction("verify")}
                                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <CheckCircle2 className="h-4 w-4" />
                                    {submittingReview === "verify"
                                        ? "Verifying..."
                                        : "Verify & Save Rating"}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}