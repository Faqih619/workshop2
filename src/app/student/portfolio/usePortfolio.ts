"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type {
  GitHubProject,
  PendingDeliverable,
  PortfolioStats,
  VerifiedEmployerDeliverable,
} from "./types";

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

export function usePortfolio() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("All records");
  
  const [studentId, setStudentId] = useState<string>("");

  const [verifiedDeliverables, setVerifiedDeliverables] = useState<
    VerifiedEmployerDeliverable[]
  >([]);
  const [pendingDeliverables, setPendingDeliverables] = useState<
    PendingDeliverable[]
  >([]);
  const [githubProjects, setGithubProjects] = useState<GitHubProject[]>([]);
  const [githubUsername, setGithubUsername] = useState("");
  const [careerReadiness, setCareerReadiness] = useState<number | null>(null);
  const [userFullName, setUserFullName] = useState("Student");
  const [copiedToast, setCopiedToast] = useState(false);

  const [selectedEvidence, setSelectedEvidence] =
    useState<VerifiedEmployerDeliverable | null>(null);

  useEffect(() => {
    async function loadPortfolio() {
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
            if (parsed.full_name) setUserFullName(parsed.full_name);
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
        setStudentId(activeId);

        const savedGhProfile =
          localStorage.getItem(`skillbridge_github_profile_${activeId}`) || "";
        setGithubUsername(extractUsername(savedGhProfile).toLowerCase());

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
            .select("full_name")
            .eq("user_id", activeId)
            .maybeSingle(),
          supabase.from("deliverable").select("*"),
          supabase.from("opportunity").select("*"),
          supabase
            .from("github_project")
            .select("*")
            .eq("user_id", activeId)
            .order("created_at", { ascending: false }),
          supabase
            .from("application")
            .select("application_id, opportunity_id, student_id")
            .eq("student_id", activeId),
          supabase
            .from("ai_analysis")
            .select("compatibility_score, generated_at")
            .eq("student_id", activeId)
            .order("generated_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

        if (profileRes.data?.full_name) {
          setUserFullName(profileRes.data.full_name);
        }

        if (aiRes.data?.compatibility_score !== undefined) {
          setCareerReadiness(Number(aiRes.data.compatibility_score));
        }

        const oppMap = new Map<string, any>();
        (oppRes.data || []).forEach((o: any) => {
          const key = String(o.opportunity_id || o.id || "");
          if (key) oppMap.set(key, o);
        });

        const studentAppIds = new Set(
          (appRes.data || []).map((a: any) =>
            String(a.application_id || a.id)
          )
        );
        const appToOppMap = new Map<string, string>();
        (appRes.data || []).forEach((a: any) => {
          appToOppMap.set(
            String(a.application_id || a.id),
            String(a.opportunity_id)
          );
        });

        const verifiedList: VerifiedEmployerDeliverable[] = [];
        const pendingList: PendingDeliverable[] = [];

        (delivRes.data || []).forEach((d: any) => {
          const appId = String(d.application_id);
          if (!studentAppIds.has(appId)) return;

          const oppId = appToOppMap.get(appId) || "";
          const opp = oppMap.get(oppId);
          const status = (d.submission_status || "").toLowerCase();
          const isVerified =
            d.verified_flag === true ||
            status === "verified" ||
            status === "approved";

          if (isVerified) {
            verifiedList.push({
              deliverable_id: d.deliverable_id,
              application_id: appId,
              opportunity_id: oppId,
              title: opp?.title || "Completed Project",
              organization: opp?.department || "Partner Organization",
              opportunity_type: opp?.opportunity_type || "Micro-Internship",
              rating: d.rating !== null ? Number(d.rating) : null,
              employer_feedback: d.employer_feedback || null,
              verified_flag: true,
              file_url: d.file_url || null,
            });
          } else if (status === "pending" || !status) {
            pendingList.push({
              deliverable_id: d.deliverable_id,
              title: opp?.title || "Submitted Deliverable",
              organization: opp?.department || "Partner Organization",
            });
          }
        });

        setVerifiedDeliverables(verifiedList);
        setPendingDeliverables(pendingList);
        setGithubProjects((ghRes.data || []) as GitHubProject[]);
      } finally {
        setLoading(false);
      }
    }

    loadPortfolio();
  }, []);

  function getOwnershipRole(
    repoName: string
  ): "Verified Owner" | "Verified Contributor" | "GitHub Verified" {
    if (!githubUsername) return "GitHub Verified";
    const owner = (repoName.split("/")[0] || "").toLowerCase();
    return owner === githubUsername ? "Verified Owner" : "Verified Contributor";
  }

  function handleSharePortfolio() {
    const publicUrl = `${window.location.origin}/portfolio/${studentId}`;
    navigator.clipboard?.writeText(publicUrl);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2500);
  }

  const stats: PortfolioStats = useMemo(() => {
    const verifiedCount = verifiedDeliverables.length + githubProjects.length;
    const ratedItems = verifiedDeliverables.filter(
      (d) => d.rating !== null && d.rating > 0
    );
    const avgRatingNum =
      ratedItems.length > 0
        ? ratedItems.reduce((acc, curr) => acc + (curr.rating || 0), 0) /
          ratedItems.length
        : 0;

    const avgRatingStr = avgRatingNum > 0 ? avgRatingNum.toFixed(1) : "—";
    const delivScore = Math.min(verifiedDeliverables.length * 20, 40);
    const ghScore = Math.min(githubProjects.length * 15, 30);
    const ratingScore = avgRatingNum > 0 ? (avgRatingNum / 5) * 30 : 15;
    const portfolioScore =
      verifiedCount > 0
        ? Math.min(Math.round(delivScore + ghScore + ratingScore), 100)
        : 0;

    return {
      totalVerifiedRecords: verifiedCount,
      portfolioScore,
      averageRating: avgRatingStr,
      totalBadges: verifiedCount,
      careerReadiness,
    };
  }, [verifiedDeliverables, githubProjects, careerReadiness]);

  return {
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
  };
}