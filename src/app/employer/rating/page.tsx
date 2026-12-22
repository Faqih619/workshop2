"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  BriefcaseBusiness,
  Calendar,
  Flag,
  MessageSquare,
  RefreshCw,
  Search,
  Star,
  ThumbsUp,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveEmployerSession } from "@/lib/session";

type RatingRow = {
  rating_id: string;
  application_id: string;
  opportunity_id: string;
  student_id: string;
  employer_id: string;
  rating: number;
  feedback: string | null;
  created_at: string;
};

type OpportunityOption = {
  opportunity_id: string;
  title: string;
  opportunity_type: string | null;
};

type EnrichedRating = RatingRow & {
  opportunity_title: string;
  opportunity_type: string | null;
  student_name: string;
  student_email: string;
  university: string | null;
  faculty: string | null;
};

type SortOrder = "newest" | "oldest" | "highest" | "lowest";

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function EmployerRatingPage() {
  const [companyName, setCompanyName] = useState("Your Organization");
  const [opportunities, setOpportunities] = useState<OpportunityOption[]>([]);
  const [ratings, setRatings] = useState<EnrichedRating[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOpportunityId, setSelectedOpportunityId] = useState("all");
  const [starFilter, setStarFilter] = useState<"all" | number>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");

  useEffect(() => {
    let cancelled = false;

    const loadRatings = async () => {
      if (refreshTick === 0) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setErrorMessage("");

      try {
        const employer = await resolveEmployerSession();
        if (!employer) {
          if (!cancelled) {
            setErrorMessage(
              "Please log in with an employer account to view ratings and feedback."
            );
            setLoading(false);
            setRefreshing(false);
          }
          return;
        }

        const [profileRes, oppRes, ratingsRes] = await Promise.all([
          supabase
            .from("profile")
            .select("company_name, full_name")
            .eq("user_id", employer.user_id)
            .maybeSingle(),
          supabase
            .from("opportunity")
            .select("opportunity_id, title, opportunity_type")
            .eq("organizer_id", employer.user_id)
            .order("created_at", { ascending: false }),
          supabase
            .from("employer_rating")
            .select(
              "rating_id, application_id, opportunity_id, student_id, employer_id, rating, feedback, created_at"
            )
            .eq("employer_id", employer.user_id)
            .order("created_at", { ascending: false }),
        ]);

        if (cancelled) return;

        if (profileRes.data) {
          setCompanyName(
            profileRes.data.company_name?.trim() ||
            profileRes.data.full_name?.trim() ||
            "Your Organization"
          );
        }

        if (oppRes.error) throw oppRes.error;
        if (ratingsRes.error) throw ratingsRes.error;

        const loadedOpps = (oppRes.data as OpportunityOption[]) ?? [];
        setOpportunities(loadedOpps);

        const rawRatings = (ratingsRes.data as RatingRow[]) ?? [];
        if (rawRatings.length === 0) {
          setRatings([]);
          return;
        }

        const oppMap = new Map(loadedOpps.map((o) => [o.opportunity_id, o]));
        const missingOppIds = Array.from(
          new Set(
            rawRatings
              .map((r) => r.opportunity_id)
              .filter((id) => !oppMap.has(id))
          )
        );
        const studentIds = Array.from(
          new Set(rawRatings.map((r) => r.student_id))
        );

        const [studentProfilesRes, studentUsersRes, extraOppsRes] =
          await Promise.all([
            supabase
              .from("profile")
              .select("user_id, full_name, university, faculty")
              .in("user_id", studentIds),
            supabase
              .from("users")
              .select("user_id, email")
              .in("user_id", studentIds),
            missingOppIds.length > 0
              ? supabase
                .from("opportunity")
                .select("opportunity_id, title, opportunity_type")
                .in("opportunity_id", missingOppIds)
              : Promise.resolve({ data: [], error: null }),
          ]);

        if (cancelled) return;

        for (const extra of (extraOppsRes.data as OpportunityOption[]) ?? []) {
          oppMap.set(extra.opportunity_id, extra);
        }

        const profileMap = new Map(
          (studentProfilesRes.data ?? []).map((p) => [p.user_id, p])
        );
        const emailMap = new Map(
          (studentUsersRes.data ?? []).map((u) => [u.user_id, u.email])
        );

        const enriched: EnrichedRating[] = rawRatings.map((row) => {
          const opp = oppMap.get(row.opportunity_id);
          const prof = profileMap.get(row.student_id);
          const email = emailMap.get(row.student_id) ?? "";
          const studentName =
            prof?.full_name?.trim() || email.split("@")[0] || "Student";

          return {
            ...row,
            opportunity_title:
              opp?.title || `Opportunity (${row.opportunity_id})`,
            opportunity_type: opp?.opportunity_type ?? null,
            student_name: studentName,
            student_email: email,
            university: prof?.university ?? null,
            faculty: prof?.faculty ?? null,
          };
        });

        setRatings(enriched);
      } catch (err: unknown) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "Unable to load ratings right now. Please try again."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };

    loadRatings();
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const stats = useMemo(() => {
    const total = ratings.length;
    const sum = ratings.reduce((acc, r) => acc + r.rating, 0);
    const average = total > 0 ? sum / total : 0;
    const fiveStarCount = ratings.filter((r) => r.rating === 5).length;
    const positiveCount = ratings.filter((r) => r.rating >= 4).length;

    const distribution = [5, 4, 3, 2, 1].map((star) => {
      const count = ratings.filter((r) => r.rating === star).length;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return { star, count, pct };
    });

    return {
      total,
      average,
      fiveStarCount,
      fiveStarPct: total > 0 ? Math.round((fiveStarCount / total) * 100) : 0,
      positiveCount,
      positivePct: total > 0 ? Math.round((positiveCount / total) * 100) : 0,
      distribution,
    };
  }, [ratings]);

  const reviewCountByOpp = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of ratings) {
      map.set(r.opportunity_id, (map.get(r.opportunity_id) ?? 0) + 1);
    }
    return map;
  }, [ratings]);

  const filteredRatings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = ratings.filter((r) => {
      const oppMatch =
        selectedOpportunityId === "all" ||
        r.opportunity_id === selectedOpportunityId;
      const starMatch = starFilter === "all" || r.rating === starFilter;
      const searchMatch =
        !q ||
        r.student_name.toLowerCase().includes(q) ||
        (r.university ?? "").toLowerCase().includes(q) ||
        r.opportunity_title.toLowerCase().includes(q) ||
        (r.feedback ?? "").toLowerCase().includes(q);
      return oppMatch && starMatch && searchMatch;
    });

    list.sort((a, b) => {
      if (sortOrder === "highest") {
        return (
          b.rating - a.rating ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
      if (sortOrder === "lowest") {
        return (
          a.rating - b.rating ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
      const timeA = new Date(a.created_at).getTime();
      const timeB = new Date(b.created_at).getTime();
      return sortOrder === "oldest" ? timeA - timeB : timeB - timeA;
    });

    return list;
  }, [ratings, selectedOpportunityId, starFilter, searchQuery, sortOrder]);

  const hasActiveFilters =
    selectedOpportunityId !== "all" ||
    starFilter !== "all" ||
    searchQuery.trim().length > 0;

  const clearFilters = () => {
    setSelectedOpportunityId("all");
    setStarFilter("all");
    setSearchQuery("");
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Employer Rating</h1>
          <p className="mt-1 text-sm text-slate-500">
            Review student ratings and completion feedback submitted for{" "}
            <span className="font-medium text-slate-700">{companyName}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => setRefreshTick((t) => t + 1)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>

          <Link
            href="/employer/milestones"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Flag className="h-4 w-4" />
            Milestones &amp; Reviews
          </Link>
        </div>
      </div>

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

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-900/75">
              Average Rating
            </span>
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-amber-950">
            {stats.total > 0 ? stats.average.toFixed(1) : "—"}
            {stats.total > 0 && (
              <span className="ml-1 text-base font-semibold text-amber-700/70">
                / 5
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-amber-800/75">
            {stats.total > 0
              ? `Across ${stats.total} completed ${stats.total === 1 ? "review" : "reviews"}`
              : "No ratings submitted yet"}
          </p>
        </div>

        <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-900/75">
              Total Reviews
            </span>
            <MessageSquare className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-blue-950">
            {stats.total}
          </p>
          <p className="mt-1 text-xs text-blue-800/75">
            Student feedback submissions
          </p>
        </div>

        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-indigo-900/75">
              5-Star Reviews
            </span>
            <Award className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-indigo-950">
            {stats.fiveStarCount}
          </p>
          <p className="mt-1 text-xs text-indigo-800/75">
            {stats.fiveStarPct}% of all ratings
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-900/75">
              Positive (4–5★)
            </span>
            <ThumbsUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-emerald-950">
            {stats.positiveCount}
          </p>
          <p className="mt-1 text-xs text-emerald-800/75">
            {stats.positivePct}% satisfaction rate
          </p>
        </div>
      </div>

      {/* Rating Breakdown */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Rating Breakdown
            </h2>
            <p className="text-xs text-slate-500">
              Click any row to filter student feedback by star rating.
            </p>
          </div>
          {starFilter !== "all" && (
            <button
              type="button"
              onClick={() => setStarFilter("all")}
              className="cursor-pointer text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Show all stars
            </button>
          )}
        </div>

        <div className="mt-4 space-y-2.5">
          {stats.distribution.map(({ star, count, pct }) => {
            const isActive = starFilter === star;
            return (
              <button
                key={star}
                type="button"
                onClick={() =>
                  setStarFilter((prev) => (prev === star ? "all" : star))
                }
                className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-left transition ${isActive
                    ? "bg-amber-50 ring-1 ring-amber-200"
                    : "hover:bg-slate-50"
                  }`}
              >
                <span className="inline-flex w-12 shrink-0 items-center gap-1 text-xs font-semibold text-slate-700">
                  {star}
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                </span>

                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <span className="w-20 shrink-0 text-right text-xs font-medium text-slate-600">
                  {count} ({pct}%)
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Feedback List Card */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {/* Search & Filters */}
        <div className="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, university, role, or feedback..."
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedOpportunityId}
              onChange={(e) => setSelectedOpportunityId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
              aria-label="Filter by opportunity"
            >
              <option value="all">All Opportunities ({ratings.length})</option>
              {opportunities.map((opp) => (
                <option key={opp.opportunity_id} value={opp.opportunity_id}>
                  {opp.title} ({reviewCountByOpp.get(opp.opportunity_id) ?? 0})
                </option>
              ))}
            </select>

            <select
              value={starFilter === "all" ? "all" : String(starFilter)}
              onChange={(e) =>
                setStarFilter(
                  e.target.value === "all" ? "all" : Number(e.target.value)
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
              aria-label="Filter by star rating"
            >
              <option value="all">All Ratings</option>
              {[5, 4, 3, 2, 1].map((s) => (
                <option key={s} value={s}>
                  {s} {s === 1 ? "Star" : "Stars"}
                </option>
              ))}
            </select>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
              aria-label="Sort ratings"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="highest">Highest rating</option>
              <option value="lowest">Lowest rating</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Review Cards */}
        <div className="p-5">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-28 animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : filteredRatings.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 py-14 text-center">
              <MessageSquare className="h-9 w-9 text-slate-400" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                {ratings.length === 0
                  ? "No student ratings yet"
                  : "No reviews match your filters"}
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                {ratings.length === 0
                  ? "Once you verify all milestones and mark an accepted student's application as Completed, they can rate your organization from their Milestone Tracker."
                  : "Try adjusting your search, opportunity filter, or selected star rating."}
              </p>
              {ratings.length === 0 && (
                <Link
                  href="/employer/milestones"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Go to Milestones &amp; Reviews
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredRatings.map((item) => (
                <article
                  key={item.rating_id}
                  className="rounded-xl border border-slate-200 p-5 transition hover:border-slate-300"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">
                        {item.student_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">
                          {item.student_name}
                        </p>
                        {(item.university || item.faculty) && (
                          <p className="text-xs text-slate-500">
                            {[item.university, item.faculty]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <Link
                            href={`/employer/milestones?opportunityId=${item.opportunity_id}`}
                            className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
                          >
                            <BriefcaseBusiness className="h-3.5 w-3.5" />
                            {item.opportunity_title}
                          </Link>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                            #{item.application_id}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-start gap-1 sm:items-end">
                      <div
                        className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1"
                        aria-label={`Rated ${item.rating} out of 5`}
                      >
                        {[1, 2, 3, 4, 5].map((value) => (
                          <Star
                            key={value}
                            className={`h-3.5 w-3.5 ${value <= item.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300"
                              }`}
                          />
                        ))}
                        <span className="ml-1 text-xs font-bold text-amber-800">
                          {item.rating}/5
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDate(item.created_at)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700">
                    {item.feedback?.trim() ? (
                      <p className="whitespace-pre-line">{item.feedback}</p>
                    ) : (
                      <p className="italic text-slate-400">
                        No written feedback provided.
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}