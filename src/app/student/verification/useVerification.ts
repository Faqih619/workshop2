"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import type {
  DeliverableRecord,
  EvidenceItem,
  GitHubProject,
  MilestoneOption,
  StudentApplication,
} from "./types";

const ACTIVE_APP_STATUSES = [
  "accepted",
  "ongoing",
  "in_progress",
  "active",
];

function isDeliverableVerified(d: DeliverableRecord): boolean {
  if (d.verified_flag === true) return true;
  const status = (d.submission_status || "").trim().toLowerCase();
  return status === "verified" || status === "approved";
}

function isEmployerMilestone(m: MilestoneOption): boolean {
  return !(m as { goal_id?: string | null }).goal_id;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function extractUsername(profileUrl: string): string {
  const trimmed = profileUrl.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  try {
    if (trimmed.includes("github.com")) {
      const parsed = new URL(
        trimmed.startsWith("http") ? trimmed : `https://${trimmed}`
      );
      return parsed.pathname.split("/").filter(Boolean)[0] || "";
    }
  } catch {
    return "";
  }
  return trimmed.replace(/^@/, "");
}

export function useVerification() {
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [githubProfileUrl, setGithubProfileUrl] = useState("");
  const [editingGithubProfile, setEditingGithubProfile] = useState(true);
  const [repoUrlInput, setRepoUrlInput] = useState("");
  const [crawling, setCrawling] = useState(false);
  const [githubError, setGithubError] = useState<string | null>(null);
  const [githubSuccess, setGithubSuccess] = useState<string | null>(null);
  const [githubProjects, setGithubProjects] = useState<GitHubProject[]>([]);

  const [applications, setApplications] = useState<StudentApplication[]>([]);
  const [milestones, setMilestones] = useState<MilestoneOption[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableRecord[]>([]);
  const [selectedAppId, setSelectedAppId] = useState("");
  const [selectedMilestoneId, setSelectedMilestoneId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [outcomes, setOutcomes] = useState("");

  const [evidenceItems, setEvidenceItems] = useState<EvidenceItem[]>([]);
  const [linkInput, setLinkInput] = useState("");
  const [evidenceError, setEvidenceError] = useState<string | null>(null);

  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [employerMsg, setEmployerMsg] = useState<string | null>(null);
  const [employerError, setEmployerError] = useState<string | null>(null);

  useEffect(() => {
    async function loadVerificationData() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        let authId = user?.id ?? null;
        let authEmail = user?.email ?? null;

        if (!authId) {
          const stored = localStorage.getItem("skillbridge_user");
          if (stored) {
            const parsed = JSON.parse(stored);
            authId = parsed.user_id ?? null;
            authEmail = parsed.email ?? null;
          }
        }

        let activeId = authId;
        if (authId || authEmail) {
          const filters = [
            authId ? `user_id.eq.${authId}` : null,
            authEmail ? `email.eq.${authEmail}` : null,
          ]
            .filter(Boolean)
            .join(",");

          const { data: userRow } = await supabase
            .from("users")
            .select("user_id")
            .or(filters)
            .maybeSingle();

          if (userRow?.user_id) activeId = userRow.user_id;
        }

        if (!activeId) return;
        setUserId(activeId);

        const savedGhProfile = localStorage.getItem(
          `skillbridge_github_profile_${activeId}`
        );
        if (savedGhProfile) {
          setGithubProfileUrl(savedGhProfile);
          setEditingGithubProfile(false);
        }

        const [ghRes, appRes, oppRes, milestoneRes] = await Promise.all([
          supabase
            .from("github_project")
            .select("*")
            .eq("user_id", activeId)
            .order("created_at", { ascending: false }),
          supabase.from("application").select("*").eq("student_id", activeId),
          supabase.from("opportunity").select("*"),
          supabase.from("milestone").select("*"),
        ]);

        const ghRows = ghRes.data || [];
        const appRows = appRes.data || [];
        const oppRows = oppRes.data || [];
        const loadedMilestones = (milestoneRes.data || []) as MilestoneOption[];

        setGithubProjects(ghRows as GitHubProject[]);
        setMilestones(loadedMilestones);

        // Fetch deliverables before filtering so fully verified opps are hidden immediately
        const allAppIds = appRows
          .map((a: any) => a.application_id || a.id)
          .filter(Boolean);

        let loadedDeliverables: DeliverableRecord[] = [];
        if (allAppIds.length > 0) {
          const { data: delivRows } = await supabase
            .from("deliverable")
            .select("*")
            .in("application_id", allAppIds);
          if (delivRows) {
            loadedDeliverables = delivRows as DeliverableRecord[];
            setDeliverables(loadedDeliverables);
          }
        }

        // Map opportunities by whatever ID field exists (opportunity_id or id)
        const oppMap = new Map<string, any>();
        oppRows.forEach((o: any) => {
          const key = o.opportunity_id || o.id;
          if (key) oppMap.set(String(key), o);
        });

        // Only keep active/accepted apps where not all employer milestones are verified
        const eligibleApps: StudentApplication[] = appRows
          .filter((a: any) => {
            const status = String(a.status || "").trim().toLowerCase();
            if (!ACTIVE_APP_STATUSES.includes(status)) return false;

            const appId = String(a.application_id || a.id || "");
            const oppKey = String(a.opportunity_id || a.id || "");
            if (!oppKey) return true;

            const oppMilestones = loadedMilestones.filter(
              (m) =>
                isEmployerMilestone(m) &&
                String(m.opportunity_id || "") === oppKey
            );

            if (oppMilestones.length === 0) return true;

            const allVerified = oppMilestones.every((m) =>
              loadedDeliverables.some(
                (d) =>
                  String(d.application_id) === appId &&
                  String(d.milestone_id) === String(m.milestone_id) &&
                  isDeliverableVerified(d)
              )
            );

            return !allVerified;
          })
          .map((a: any) => {
            const oppKey = String(a.opportunity_id || a.id || "");
            const opp = oppMap.get(oppKey);
            return {
              application_id: String(a.application_id || a.id),
              opportunity_id: oppKey,
              status: a.status,
              opportunity_title: opp?.title || a.title || "Opportunity",
              opportunity_type:
                opp?.opportunity_type || "Project contribution",
              department: opp?.department || null,
              start_date: opp?.start_date
                ? String(opp.start_date).slice(0, 10)
                : null,
              end_date: opp?.end_date
                ? String(opp.end_date).slice(0, 10)
                : null,
              duration_hours: opp?.duration_hours ?? null,
            };
          });

        setApplications(eligibleApps);

        if (eligibleApps.length > 0) {
          const params = new URLSearchParams(window.location.search);
          const paramAppId = params.get("applicationId");
          const paramMilestoneId = params.get("milestoneId");

          const initialApp =
            eligibleApps.find((a) => a.application_id === paramAppId) ||
            eligibleApps[0];

          setSelectedAppId(initialApp.application_id);
          setStartDate(initialApp.start_date || "");
          setEndDate(initialApp.end_date || "");

          if (paramMilestoneId) {
            const isSelectable = loadedMilestones.some((m) => {
              if (!isEmployerMilestone(m)) return false;
              if (String(m.opportunity_id || "") !== initialApp.opportunity_id)
                return false;
              if (String(m.milestone_id) !== paramMilestoneId) return false;
              const verified = loadedDeliverables.some(
                (d) =>
                  String(d.application_id) === initialApp.application_id &&
                  String(d.milestone_id) === String(m.milestone_id) &&
                  isDeliverableVerified(d)
              );
              return !verified;
            });

            if (isSelectable) {
              setSelectedMilestoneId(paramMilestoneId);
            }
          }
        } else {
          setSelectedAppId("");
          setSelectedMilestoneId("");
          setStartDate("");
          setEndDate("");
        }
      } finally {
        setLoading(false);
      }
    }

    loadVerificationData();
  }, []);

  // Auto-sync dates when the student picks a different opportunity
  function handleSelectApplication(appId: string) {
    setSelectedAppId(appId);
    setSelectedMilestoneId("");
    const found = applications.find((a) => a.application_id === appId);
    if (found) {
      setStartDate(found.start_date || "");
      setEndDate(found.end_date || "");
    }
  }

  function getOwnershipRole(
    repoName: string
  ): "Verified Owner" | "Verified Contributor" {
    const username = extractUsername(githubProfileUrl).toLowerCase();
    const owner = (repoName.split("/")[0] || "").toLowerCase();
    return username && owner === username
      ? "Verified Owner"
      : "Verified Contributor";
  }

  function saveGithubProfile() {
    if (!githubProfileUrl.trim()) {
      setGithubError(
        "Please enter your GitHub profile URL (e.g. https://github.com/username)."
      );
      return;
    }
    setGithubError(null);
    if (userId) {
      localStorage.setItem(
        `skillbridge_github_profile_${userId}`,
        githubProfileUrl.trim()
      );
    }
    setEditingGithubProfile(false);
  }

  async function handleCrawlGitHub(e: FormEvent) {
    e.preventDefault();
    setGithubError(null);
    setGithubSuccess(null);

    if (!githubProfileUrl.trim()) {
      setGithubError("Please save your GitHub Profile URL first.");
      setEditingGithubProfile(true);
      return;
    }
    if (!repoUrlInput.trim()) {
      setGithubError("Please paste a public GitHub repository URL.");
      return;
    }

    setCrawling(true);
    try {
      const res = await fetch("/api/github-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: repoUrlInput, githubProfileUrl }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to crawl GitHub repository.");
      }

      if (!userId) {
        throw new Error("Please sign in to save your GitHub project.");
      }

      const existing = githubProjects.find(
        (p) => p.repo_url.toLowerCase() === data.repoUrl.toLowerCase()
      );

      const payload = {
        user_id: userId,
        repo_url: data.repoUrl,
        repo_name: data.repoName,
        description: data.description,
        detected_tools: data.detectedTools,
        languages: data.languages,
        stars: data.stars,
        file_count: data.fileCount,
        last_updated: data.lastUpdated,
      };

      if (existing) {
        const { error } = await supabase
          .from("github_project")
          .update(payload)
          .eq("project_id", existing.project_id);
        if (error) throw error;

        setGithubProjects((prev) =>
          prev.map((p) =>
            p.project_id === existing.project_id ? { ...p, ...payload } : p
          )
        );
        setGithubSuccess(
          `${data.ownershipRole}: re-crawled ${data.repoName} (${data.detectedTools.length} tools).`
        );
      } else {
        const newProject: GitHubProject = {
          project_id: crypto.randomUUID(),
          ...payload,
        };
        const { error } = await supabase
          .from("github_project")
          .insert(newProject);
        if (error) throw error;

        setGithubProjects((prev) => [newProject, ...prev]);
        setGithubSuccess(
          `${data.ownershipRole}: verified ${data.repoName} (${data.detectedTools.length} tools)!`
        );
      }

      setRepoUrlInput("");
    } catch (err: any) {
      setGithubError(err.message || "Unable to analyze GitHub repo.");
    } finally {
      setCrawling(false);
    }
  }

  async function handleRemoveGitHubProject(projectId: string) {
    const { error } = await supabase
      .from("github_project")
      .delete()
      .eq("project_id", projectId);
    if (!error) {
      setGithubProjects((prev) =>
        prev.filter((p) => p.project_id !== projectId)
      );
    }
  }

  function handleAddFiles(fileList: FileList | null) {
    if (!fileList) return;
    setEvidenceError(null);
    const added: EvidenceItem[] = Array.from(fileList).map((file) => ({
      id: crypto.randomUUID(),
      kind: "file",
      label: file.name,
      file,
      sizeText: formatBytes(file.size),
    }));
    setEvidenceItems((prev) => [...prev, ...added]);
  }

  function handleAddLink() {
    setEvidenceError(null);
    const trimmed = linkInput.trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      setEvidenceItems((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          kind: "link",
          label: parsed.hostname.replace(/^www\./, ""),
          url: parsed.href,
        },
      ]);
      setLinkInput("");
    } catch {
      setEvidenceError("Please enter a valid link starting with https://");
    }
  }

  function handleAttachGitHubEvidence(project: GitHubProject) {
    setEvidenceError(null);
    const alreadyAdded = evidenceItems.some(
      (item) => item.url?.toLowerCase() === project.repo_url.toLowerCase()
    );
    if (alreadyAdded) return;

    setEvidenceItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        kind: "link",
        label: project.repo_name,
        url: project.repo_url,
      },
    ]);
  }

  function handleRemoveEvidence(id: string) {
    setEvidenceItems((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleSubmitDeliverable(e: FormEvent) {
    e.preventDefault();
    setEmployerMsg(null);
    setEmployerError(null);

    if (!selectedAppId) return;

    // Must be tied to a real milestone so it tallies with Milestone Tracker!
    if (!selectedMilestoneId) {
      setEmployerError(
        "Please select a milestone. Deliverables must be linked to a specific milestone."
      );
      return;
    }

    if (evidenceItems.length === 0) {
      setEmployerError("Please attach at least 1 file or evidence link.");
      return;
    }

    setSubmittingRequest(true);
    try {
      // Upload files to Supabase Storage and collect links
      const uploadedUrls: string[] = [];

      for (const item of evidenceItems) {
        if (item.kind === "link" && item.url) {
          uploadedUrls.push(item.url);
        } else if (item.kind === "file" && item.file) {
          const safeName = item.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const filePath = `${userId || "student"}/${Date.now()}-${safeName}`;
          const { error: uploadError } = await supabase.storage
            .from("deliverables")
            .upload(filePath, item.file);

          if (uploadError) throw uploadError;

          const { data: urlData } = supabase.storage
            .from("deliverables")
            .getPublicUrl(filePath);
          uploadedUrls.push(urlData.publicUrl);
        }
      }

      const newDeliverable: DeliverableRecord = {
        deliverable_id: crypto.randomUUID(),
        application_id: selectedAppId,
        milestone_id: selectedMilestoneId,
        file_url: uploadedUrls.join("\n"),
        submission_status: "pending",
        verified_flag: false,
        rating: null,
        employer_feedback: null,
      };

      const { error } = await supabase
        .from("deliverable")
        .insert(newDeliverable);
      if (error) throw error;

      setDeliverables((prev) => [newDeliverable, ...prev]);
      setEvidenceItems([]);
      setOutcomes("");
      setSelectedMilestoneId("");
      setEmployerMsg(
        "Verification request submitted successfully for employer review!"
      );
    } catch (err: any) {
      setEmployerError(err.message || "Failed to submit verification request.");
    } finally {
      setSubmittingRequest(false);
    }
  }

  const activeApp = applications.find(
    (a) => a.application_id === selectedAppId
  );

  const matchingMilestones = activeApp
    ? milestones.filter((m) => {
      if (!isEmployerMilestone(m)) return false;
      if (String(m.opportunity_id || "") !== activeApp.opportunity_id) {
        return false;
      }
      const alreadyVerified = deliverables.some(
        (d) =>
          String(d.application_id) === activeApp.application_id &&
          String(d.milestone_id) === String(m.milestone_id) &&
          isDeliverableVerified(d)
      );
      return !alreadyVerified;
    })
    : [];

  return {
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
  };
}