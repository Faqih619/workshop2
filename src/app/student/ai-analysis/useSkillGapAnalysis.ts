"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type {
  AnalysisView,
  Opportunity,
  RequiredSkillItem,
  SkillComparison,
  StudentSkill,
} from "./types";

function mapLevelToNumber(level: string | number | null | undefined): number {
  if (typeof level === "number") return level;
  if (!level) return 1;
  const parsed = Number(level);
  if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 5) return parsed;
  const lower = level.toLowerCase();
  if (lower.includes("beginner")) return 2;
  if (lower.includes("intermediate")) return 3;
  if (lower.includes("advanced")) return 4;
  if (lower.includes("expert")) return 5;
  return 2;
}

function hasRelevantSkillsChanged(
  savedSnapshot: StudentSkill[] | undefined,
  savedComparison: SkillComparison[] | undefined,
  currentSkills: StudentSkill[],
  requiredSkills: RequiredSkillItem[]
): boolean {
  const currentMap = new Map<string, number>();
  (currentSkills || []).forEach((s) => {
    currentMap.set(s.skill.trim().toLowerCase(), s.level);
  });

  // Use skillsSnapshot if present; otherwise fall back to the saved skillsComparison bars
  const savedMap = new Map<string, number>();
  if (Array.isArray(savedSnapshot)) {
    savedSnapshot.forEach((s) => {
      savedMap.set(s.skill.trim().toLowerCase(), s.level);
    });
  } else if (Array.isArray(savedComparison)) {
    savedComparison.forEach((c) => {
      savedMap.set(c.skill.trim().toLowerCase(), c.userLevel);
    });
  } else {
    return false;
  }

  for (const req of requiredSkills || []) {
    const key = req.skill.trim().toLowerCase();
    const savedLevel = savedMap.get(key) ?? 0;
    const currentLevel = currentMap.get(key) ?? 0;
    if (savedLevel !== currentLevel) {
      return true;
    }
  }

  return false;
}

export function useSkillGapAnalysis() {
  const [view, setView] = useState<AnalysisView | null>(null);
  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [savedOppIds, setSavedOppIds] = useState<string[]>([]);
  const [analyzedMap, setAnalyzedMap] = useState<Record<string, number>>({});
  const [studentSkills, setStudentSkills] = useState<StudentSkill[]>([]);
  const [studentId, setStudentId] = useState<string | null>(null);

  const [isPageLoading, setIsPageLoading] = useState(true);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [modalSearch, setModalSearch] = useState("");
  const [modalTab, setModalTab] = useState<"all" | "saved" | "analyzed">("all");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [skillsOutdated, setSkillsOutdated] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    
    async function loadInitialData() {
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

        let activeStudentId = authId;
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

          if (userRow?.user_id) {
            activeStudentId = userRow.user_id;
          }
        }

        if (activeStudentId) {
          setStudentId(activeStudentId);
        }

        const [
          { data: oppRows, error: oppError },
          { data: oppSkillRows },
          { data: skillRows },
        ] = await Promise.all([
          supabase
            .from("opportunity")
            .select("*")
            .eq("status", "open")
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("opportunity_skill")
            .select("opportunity_id, skill_id, required_level"),
          supabase.from("skill").select("skill_id, skill_name"),
        ]);

        if (oppError) {
          console.error("Failed loading opportunities:", oppError.message);
        }

        const skillNameMap = new Map<string, string>();
        (skillRows || []).forEach((s: { skill_id: string; skill_name: string }) => {
          skillNameMap.set(s.skill_id, s.skill_name);
        });

        const formattedOpps: Opportunity[] = (oppRows || []).map((opp: any) => {
          const matchedSkills = (oppSkillRows || [])
            .filter((os: any) => os.opportunity_id === opp.opportunity_id)
            .map((os: any) => ({
              skill: skillNameMap.get(os.skill_id) || os.skill_id,
              required_level: Number(os.required_level) || 1,
            }));
            

          return {
            opportunity_id: opp.opportunity_id,
            title: opp.title,
            department: opp.department ?? null,
            opportunity_type: opp.opportunity_type ?? null,
            description: opp.description ?? null,
            qualifications: opp.qualifications ?? null,
            required_skills: matchedSkills,
          };
        });

        setOpportunities(formattedOpps);

        if (activeStudentId) {
          // Check if student had a preferred active role chosen in this session
          const activeRoleKey = `skillbridge_active_role_${activeStudentId}`;
          const preferredOppId = localStorage.getItem(activeRoleKey);

          const [
            { data: userSkillRows },
            { data: savedOppRows },
            { data: analysisRows },
          ] = await Promise.all([
            supabase
              .from("user_skill")
              .select("skill_id, proficiency_level")
              .eq("user_id", activeStudentId),
            supabase
              .from("saved_opportunity")
              .select("opportunity_id")
              .eq("user_id", activeStudentId),
            supabase
              .from("ai_analysis")
              .select("*")
              .eq("student_id", activeStudentId)
              .order("generated_at", { ascending: false }),
          ]);

          let loadedSkills: StudentSkill[] = [];
          if (userSkillRows && userSkillRows.length > 0) {
            loadedSkills = userSkillRows.map((us: any) => ({
              skill: skillNameMap.get(us.skill_id) || us.skill_id,
              level: mapLevelToNumber(us.proficiency_level),
            }));
            setStudentSkills(loadedSkills);
          }

          if (savedOppRows) {
            setSavedOppIds(savedOppRows.map((r: any) => r.opportunity_id));
          }

          if (analysisRows && analysisRows.length > 0) {
            const scoreMap: Record<string, number> = {};
            analysisRows.forEach((row: any) => {
              if (scoreMap[row.opportunity_id] === undefined) {
                scoreMap[row.opportunity_id] = Number(row.compatibility_score) || 0;
              }
            });
            setAnalyzedMap(scoreMap);

            // Prioritize the role the student was actively viewing, otherwise newest
            const targetRecord = preferredOppId
              ? analysisRows.find((r: any) => r.opportunity_id === preferredOppId) || analysisRows[0]
              : analysisRows[0];

            if (
              targetRecord &&
              targetRecord.missing_skills &&
              targetRecord.recommended_learning_path
            ) {
              const matchedOpp =
                formattedOpps.find(
                  (o) => o.opportunity_id === targetRecord.opportunity_id
                ) || null;
              setSelectedOpp(matchedOpp);

              setSkillsOutdated(
                hasRelevantSkillsChanged(
                  targetRecord.missing_skills.skillsSnapshot,
                  targetRecord.missing_skills.skillsComparison,
                  loadedSkills,
                  matchedOpp?.required_skills || []
                )
              );
              setView({
                opportunityId: targetRecord.opportunity_id,
                roleTitle: matchedOpp?.title || "Target Opportunity",
                companyAndType: matchedOpp
                  ? `${matchedOpp.department || "Partner Organization"} · ${matchedOpp.opportunity_type || "Opportunity"}`
                  : "Saved AI Analysis",
                currentMatch: Number(targetRecord.compatibility_score) || 0,
                potentialMatch: targetRecord.missing_skills.potentialMatch || 0,
                skillGapsCount: targetRecord.missing_skills.skillGapsCount || 0,
                updatedAt: new Date(targetRecord.generated_at).toLocaleDateString(
                  "en-US",
                  { month: "short", day: "numeric", year: "numeric" }
                ),
                skillsComparison: targetRecord.missing_skills.skillsComparison || [],
                actionPlan: targetRecord.recommended_learning_path.actionPlan,
                recommendedResources:
                  targetRecord.recommended_learning_path.recommendedResources || [],
              });
            }
          }
        }
      } finally {
        setIsPageLoading(false);
      }
    }

    loadInitialData();
  }, []);

  const filteredModalOpps = useMemo(() => {
    const query = modalSearch.trim().toLowerCase();

    return opportunities.filter((opp) => {
      if (modalTab === "saved" && !savedOppIds.includes(opp.opportunity_id)) {
        return false;
      }
      if (
        modalTab === "analyzed" &&
        analyzedMap[opp.opportunity_id] === undefined
      ) {
        return false;
      }
      if (!query) return true;

      const inTitle = opp.title.toLowerCase().includes(query);
      const inDept = (opp.department || "").toLowerCase().includes(query);
      const inSkills = opp.required_skills.some((s) =>
        s.skill.toLowerCase().includes(query)
      );
      return inTitle || inDept || inSkills;
    });
  }, [opportunities, modalTab, modalSearch, savedOppIds, analyzedMap]);

  async function handleSelectRole(opp: Opportunity, forceRefresh = false) {
    setShowRoleModal(false);
    setSelectedOpp(opp);
    setErrorMsg(null);
    setStatusNote(null);
    setSkillsOutdated(false);

    // Save active role choice in browser session so it persists across page navigations!
    if (studentId) {
      localStorage.setItem(`skillbridge_active_role_${studentId}`, opp.opportunity_id);
    }

    setIsAnalyzing(true);

    try {
      let existingRowId: string | null = null;

      if (studentId) {
        const { data: cached } = await supabase
          .from("ai_analysis")
          .select("*")
          .eq("student_id", studentId)
          .eq("opportunity_id", opp.opportunity_id)
          .order("generated_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (cached) {
          existingRowId = cached.ai_analysis_id;
          const changed = hasRelevantSkillsChanged(
            cached.missing_skills?.skillsSnapshot,
            cached.missing_skills?.skillsComparison,
            studentSkills,
            opp.required_skills || []
          );

          // Always load cached result (never auto-reanalyze!) unless user clicked Re-analyze
          if (
            !forceRefresh &&
            cached.missing_skills &&
            cached.recommended_learning_path
          ) {
            setSkillsOutdated(changed);
            setView({
              opportunityId: opp.opportunity_id,
              roleTitle: opp.title,
              companyAndType: `${opp.department || "Partner Organization"} · ${opp.opportunity_type || "Opportunity"}`,
              currentMatch: Number(cached.compatibility_score) || 0,
              potentialMatch: cached.missing_skills.potentialMatch || 0,
              skillGapsCount: cached.missing_skills.skillGapsCount || 0,
              updatedAt: new Date(cached.generated_at).toLocaleDateString(
                "en-US",
                { month: "short", day: "numeric", year: "numeric" }
              ),
              skillsComparison: cached.missing_skills.skillsComparison || [],
              actionPlan: cached.recommended_learning_path.actionPlan,
              recommendedResources:
                cached.recommended_learning_path.recommendedResources || [],
            });
            setStatusNote(
              changed
                ? "Loaded saved analysis. A required skill changed — click Re-analyze to update."
                : "Loaded from your saved analysis (0 AI credits used)."
            );
            setIsAnalyzing(false);
            return;
          }
        }
      }

      // Otherwise call Gemini server route
      const res = await fetch("/api/skill-gap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentSkills,
          opportunity: opp,
        }),
      });

      const aiResult = await res.json();
      if (!res.ok) {
        throw new Error(aiResult.error || "Failed to run AI analysis.");
      }

      const todayLabel = new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });

      setView({
        opportunityId: opp.opportunity_id,
        roleTitle: opp.title,
        companyAndType: `${opp.department || "Partner Organization"} · ${opp.opportunity_type || "Opportunity"}`,
        currentMatch: aiResult.currentMatch,
        potentialMatch: aiResult.potentialMatch,
        skillGapsCount: aiResult.skillGapsCount,
        updatedAt: todayLabel,
        skillsComparison: aiResult.skillsComparison,
        actionPlan: aiResult.actionPlan,
        recommendedResources: aiResult.recommendedResources,
      });

      setAnalyzedMap((prev) => ({
        ...prev,
        [opp.opportunity_id]: aiResult.currentMatch,
      }));

      if (studentId) {
        const payload = {
          compatibility_score: aiResult.currentMatch,
          missing_skills: {
            potentialMatch: aiResult.potentialMatch,
            skillGapsCount: aiResult.skillGapsCount,
            skillsComparison: aiResult.skillsComparison,
            skillsSnapshot: studentSkills,
          },
          recommended_learning_path: {
            actionPlan: aiResult.actionPlan,
            recommendedResources: aiResult.recommendedResources,
          },
          generated_at: new Date().toISOString(),
        };

        const { error: saveError } = existingRowId
          ? await supabase
              .from("ai_analysis")
              .update(payload)
              .eq("ai_analysis_id", existingRowId)
          : await supabase.from("ai_analysis").insert({
              ai_analysis_id: crypto.randomUUID(),
              student_id: studentId,
              opportunity_id: opp.opportunity_id,
              ...payload,
            });

        if (saveError) {
          console.warn("Could not save to ai_analysis:", saveError.message);
        } else {
          setStatusNote(
            existingRowId
              ? "AI analysis refreshed and updated in database!"
              : "Fresh Gemini AI analysis generated and saved!"
          );
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Something went wrong.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  return {
    view,
    selectedOpp,
    opportunities,
    filteredModalOpps,
    savedOppIds,
    analyzedMap,
    studentSkills,
    isPageLoading,
    showRoleModal,
    setShowRoleModal,
    modalSearch,
    setModalSearch,
    modalTab,
    setModalTab,
    isAnalyzing,
    skillsOutdated,
    errorMsg,
    statusNote,
    handleSelectRole,
  };
}