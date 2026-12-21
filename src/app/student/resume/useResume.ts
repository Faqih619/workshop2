"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { ResumeProfile, VerifiedItem, OpportunityOption } from "./types";

export function useResume() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ResumeProfile>({
    full_name: "Nurul Suffiyah",
    email: "B032410544@student.utem.edu.my",
    university: "Universiti Teknikal Malaysia Melaka (UTeM)",
    matric_no: "B032410544",
    faculty: "FTMK",
    academic_year: "Year 3",
    bio_summary: "Computer science student with verified project experience.",
  });

  const [verifiedItems, setVerifiedItems] = useState<VerifiedItem[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityOption[]>([]);
  const [selectedOppId, setSelectedOppId] = useState("");
  const [tone, setTone] = useState("Professional");
  const [template, setTemplate] = useState("Classic ATS");

  const [aiSummary, setAiSummary] = useState("");
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [careerReadiness, setCareerReadiness] = useState<number | null>(null);

  const [includeBadges, setIncludeBadges] = useState(true);
  const [includeReadiness, setIncludeReadiness] = useState(true);

  useEffect(() => {
    async function loadResumeData() {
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
            .select("user_id, email")
            .or(filters)
            .maybeSingle();

          if (userRow?.user_id) activeId = userRow.user_id;
          if (userRow?.email && !authEmail) authEmail = userRow.email;
        }

        if (!activeId) return;

        const savedGh =
          localStorage.getItem(`skillbridge_github_profile_${activeId}`) || "";

        const [
          profileRes,
          delivRes,
          oppRes,
          ghRes,
          appRes,
          aiRes,
        ] = await Promise.all([
          supabase
            .from("profile")
            .select("*")
            .eq("user_id", activeId)
            .maybeSingle(),
          supabase.from("deliverable").select("*"),
          supabase.from("opportunity").select("opportunity_id, title, department"),
          supabase
            .from("github_project")
            .select("*")
            .eq("user_id", activeId),
          supabase
            .from("application")
            .select("application_id, opportunity_id, student_id")
            .eq("student_id", activeId),
          supabase
            .from("ai_analysis")
            .select("compatibility_score")
            .eq("student_id", activeId)
            .order("generated_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

        if (aiRes.data?.compatibility_score !== undefined) {
          setCareerReadiness(Number(aiRes.data.compatibility_score));
        }

        if (profileRes.data) {
          setProfile({
            full_name: profileRes.data.full_name || "Nurul Suffiyah",
            email: authEmail || "B032410544@student.utem.edu.my",
            university: profileRes.data.university || "Universiti Teknikal Malaysia Melaka (UTeM)",
            matric_no: profileRes.data.matric_no || "B032410544",
            faculty: profileRes.data.faculty || "FTMK",
            academic_year: profileRes.data.academic_year || "Year 3",
            bio_summary: profileRes.data.bio_summary || "",
            github_profile: savedGh,
          });
        }

        setOpportunities((oppRes.data || []) as OpportunityOption[]);

        const oppMap = new Map<string, any>();
        (oppRes.data || []).forEach((o: any) => {
          oppMap.set(String(o.opportunity_id || o.id || ""), o);
        });

        const studentAppIds = new Set(
          (appRes.data || []).map((a: any) => String(a.application_id || a.id))
        );
        const appToOppMap = new Map<string, string>();
        (appRes.data || []).forEach((a: any) => {
          appToOppMap.set(
            String(a.application_id || a.id),
            String(a.opportunity_id)
          );
        });

        const items: VerifiedItem[] = [];

        // 1. Employer Verified items
        (delivRes.data || []).forEach((d: any) => {
          const appId = String(d.application_id);
          if (!studentAppIds.has(appId)) return;

          const status = (d.submission_status || "").toLowerCase();
          const isVerified =
            d.verified_flag === true ||
            status === "verified" ||
            status === "approved";
          if (!isVerified) return;

          const oppId = appToOppMap.get(appId) || "";
          const opp = oppMap.get(oppId);

          items.push({
            id: d.deliverable_id,
            type: "employer",
            title: opp?.title || "Completed Project",
            organization: opp?.department || "Partner Organization",
            dateOrPeriod: "Verified Achievement",
            description: d.employer_feedback || opp?.description || "Verified via employer sign-off.",
            toolsOrRating: d.rating ? `Rating: ${d.rating}/5` : "Employer Verified",
            selected: true,
            bulletPoints: [
              `Completed deliverables for ${opp?.title || "Project"} under ${opp?.department || "Partner Organization"}.`,
              d.employer_feedback ? `Feedback: "${d.employer_feedback}"` : "Successfully met all supervisor acceptance criteria.",
            ],
          });
        });

        // 2. GitHub Verified items
        (ghRes.data || []).forEach((gh: any) => {
          const repoCleanName = gh.repo_name.includes("/") ? gh.repo_name.split("/")[1] : gh.repo_name;
          items.push({
            id: gh.project_id,
            type: "github",
            title: repoCleanName,
            organization: "GitHub Verified Repository",
            dateOrPeriod: `${gh.file_count} files analyzed`,
            description: gh.description || "Public repository verified via code inspection.",
            toolsOrRating: (gh.detected_tools || []).join(", "),
            selected: true,
            bulletPoints: [
              `Architected and developed ${repoCleanName} utilizing ${(gh.detected_tools || []).slice(0, 4).join(", ")}.`,
              `Managed codebase structure consisting of ${gh.file_count} files with verified commit history.`,
            ],
          });
        });

        setVerifiedItems(items);
        if (items.length > 0) {
          setAiSummary(
            `${profileRes.data?.full_name || "Student"} is a dedicated student at ${profileRes.data?.university || "UTeM"} with verified experience in software delivery, code repositories, and employer-evaluated projects.`
          );
        }
      } finally {
        setLoading(false);
      }
    }

    loadResumeData();
  }, []);

  async function handleGenerateAi() {
    setGeneratingAi(true);
    setAiError(null);

    try {
      const targetOpp = opportunities.find((o) => o.opportunity_id === selectedOppId);
      const selectedOnly = verifiedItems.filter((i) => i.selected);

      const res = await fetch("/api/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentProfile: profile,
          selectedAchievements: selectedOnly,
          targetOpportunity: targetOpp,
          tone,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate AI content.");

      if (data.professionalSummary) {
        setAiSummary(data.professionalSummary);
      }

      if (Array.isArray(data.enhancedAchievements)) {
        setVerifiedItems((prev) =>
          prev.map((item) => {
            const found = data.enhancedAchievements.find((e: any) => e.id === item.id);
            if (found) {
              return {
                ...item,
                title: found.professionalTitle || item.title,
                bulletPoints: Array.isArray(found.bulletPoints) ? found.bulletPoints : item.bulletPoints,
              };
            }
            return item;
          })
        );
      }
    } catch (err: any) {
      setAiError(err.message || "Something went wrong.");
    } finally {
      setGeneratingAi(false);
    }
  }

  function toggleItemSelection(id: string) {
    setVerifiedItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  }

  return {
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
  };
}