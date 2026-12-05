"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, Pencil, Check, X, Search } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveAdminSession } from "@/lib/session";

type MasterDataTab = "categories" | "skills";

type CategoryRow = {
  category_id: string;
  slug: string;
  label: string;
  is_active: boolean;
  created_at: string;
};

type SkillRow = {
  skill_id: string;
  skill_name: string;
  category: string | null;
};

const toSlug = (label: string) =>
  label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

export default function AdminMasterData() {
  const [activeTab, setActiveTab] = useState<MasterDataTab>("categories");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  // Categories state (Module 2 - FR-43)
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [categoryUsage, setCategoryUsage] = useState<Map<string, number>>(new Map());
  const [newCategoryLabel, setNewCategoryLabel] = useState("");
  const [newCategorySlug, setNewCategorySlug] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryLabel, setEditingCategoryLabel] = useState("");
  const [busyCategoryId, setBusyCategoryId] = useState<string | null>(null);

  // Skills state (Module 1 - FR-43)
  const [skills, setSkills] = useState<SkillRow[]>([]);
  const [skillSearch, setSkillSearch] = useState("");
  const [skillCategoryFilter, setSkillCategoryFilter] = useState("all");
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillCategory, setNewSkillCategory] = useState("");
  const [addingSkill, setAddingSkill] = useState(false);
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [editingSkillName, setEditingSkillName] = useState("");
  const [editingSkillCategory, setEditingSkillCategory] = useState("");
  const [busySkillId, setBusySkillId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadMasterData = async () => {
      try {
        const admin = await resolveAdminSession();
        if (!admin) {
          if (!cancelled) {
            setErrorMessage("Please sign in with an administrator account to manage master data.");
            setLoading(false);
          }
          return;
        }

        const [catsRes, oppsRes, skillsRes] = await Promise.all([
          supabase
            .from("opportunity_category")
            .select("category_id, slug, label, is_active, created_at")
            .order("label", { ascending: true }),
          supabase.from("opportunity").select("opportunity_type"),
          supabase
            .from("skill")
            .select("skill_id, skill_name, category")
            .order("category", { ascending: true })
            .order("skill_name", { ascending: true }),
        ]);

        if (cancelled) return;
        if (catsRes.error) throw catsRes.error;
        if (skillsRes.error) throw skillsRes.error;

        const usage = new Map<string, number>();
        for (const opp of oppsRes.data ?? []) {
          if (opp.opportunity_type) {
            const normalizedKey = toSlug(opp.opportunity_type);
            usage.set(normalizedKey, (usage.get(normalizedKey) ?? 0) + 1);
          }
        }

        setCategories((catsRes.data ?? []) as CategoryRow[]);
        setCategoryUsage(usage);
        setSkills((skillsRes.data ?? []) as SkillRow[]);
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load master data."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadMasterData();
    return () => {
      cancelled = true;
    };
  }, []);

  const skillCategories = useMemo(
    () =>
      [...new Set(skills.map((s) => s.category?.trim()).filter(Boolean))].sort() as string[],
    [skills]
  );

  const filteredSkills = useMemo(() => {
    const q = skillSearch.trim().toLowerCase();
    return skills.filter((s) => {
      const matchesCat =
        skillCategoryFilter === "all" || (s.category ?? "Uncategorized") === skillCategoryFilter;
      const matchesSearch =
        !q ||
        s.skill_name.toLowerCase().includes(q) ||
        (s.category ?? "").toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [skills, skillSearch, skillCategoryFilter]);

  // --- Opportunity Category Handlers ---
  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setActionMessage("");

    const label = newCategoryLabel.trim();
    const slug = toSlug(newCategorySlug || label);

    if (!label || !slug) {
      setErrorMessage("Please enter a valid category label.");
      return;
    }

    setAddingCategory(true);
    const { data, error } = await supabase
      .from("opportunity_category")
      .insert({ label, slug, is_active: true })
      .select("category_id, slug, label, is_active, created_at")
      .single();

    if (error) {
      setErrorMessage(`Unable to add category: ${error.message}`);
    } else if (data) {
      setCategories((prev) =>
        [...prev, data as CategoryRow].sort((a, b) => a.label.localeCompare(b.label))
      );
      setNewCategoryLabel("");
      setNewCategorySlug("");
      setActionMessage(`Added opportunity category "${data.label}".`);
    }
    setAddingCategory(false);
  };

  const handleSaveCategoryEdit = async (categoryId: string) => {
    const label = editingCategoryLabel.trim();
    if (!label) {
      setErrorMessage("Category label cannot be empty.");
      return;
    }

    setBusyCategoryId(categoryId);
    setErrorMessage("");
    setActionMessage("");

    const { error } = await supabase
      .from("opportunity_category")
      .update({ label })
      .eq("category_id", categoryId);

    if (error) {
      setErrorMessage(`Unable to update category: ${error.message}`);
    } else {
      setCategories((prev) =>
        prev
          .map((c) => (c.category_id === categoryId ? { ...c, label } : c))
          .sort((a, b) => a.label.localeCompare(b.label))
      );
      setEditingCategoryId(null);
      setActionMessage(`Updated category to "${label}".`);
    }
    setBusyCategoryId(null);
  };

  const handleToggleCategory = async (cat: CategoryRow) => {
    setBusyCategoryId(cat.category_id);
    setErrorMessage("");
    setActionMessage("");

    const nextActive = !cat.is_active;
    const { error } = await supabase
      .from("opportunity_category")
      .update({ is_active: nextActive })
      .eq("category_id", cat.category_id);

    if (error) {
      setErrorMessage(`Unable to update category status: ${error.message}`);
    } else {
      setCategories((prev) =>
        prev.map((c) =>
          c.category_id === cat.category_id ? { ...c, is_active: nextActive } : c
        )
      );
      setActionMessage(
        `"${cat.label}" is now ${nextActive ? "Active" : "Inactive"}.`
      );
    }
    setBusyCategoryId(null);
  };

  // --- Skills Tags Handlers ---
  const handleAddSkill = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setActionMessage("");

    const skillName = newSkillName.trim();
    const category = newSkillCategory.trim() || null;
    if (!skillName) {
      setErrorMessage("Please enter a skill name.");
      return;
    }

    setAddingSkill(true);
    const { data, error } = await supabase
      .from("skill")
      .insert({ skill_name: skillName, category })
      .select("skill_id, skill_name, category")
      .single();

    if (error) {
      setErrorMessage(`Unable to add skill: ${error.message}`);
    } else if (data) {
      setSkills((prev) =>
        [...prev, data as SkillRow].sort((a, b) => a.skill_name.localeCompare(b.skill_name))
      );
      setNewSkillName("");
      setNewSkillCategory("");
      setActionMessage(`Added skill tag "${data.skill_name}".`);
    }
    setAddingSkill(false);
  };

  const handleSaveSkillEdit = async (skillId: string) => {
    const skillName = editingSkillName.trim();
    const category = editingSkillCategory.trim() || null;
    if (!skillName) {
      setErrorMessage("Skill name cannot be empty.");
      return;
    }

    setBusySkillId(skillId);
    setErrorMessage("");
    setActionMessage("");

    const { error } = await supabase
      .from("skill")
      .update({ skill_name: skillName, category })
      .eq("skill_id", skillId);

    if (error) {
      setErrorMessage(`Unable to update skill: ${error.message}`);
    } else {
      setSkills((prev) =>
        prev
          .map((s) =>
            s.skill_id === skillId ? { ...s, skill_name: skillName, category } : s
          )
          .sort((a, b) => a.skill_name.localeCompare(b.skill_name))
      );
      setEditingSkillId(null);
      setActionMessage(`Updated skill tag "${skillName}".`);
    }
    setBusySkillId(null);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <p className="text-sm text-slate-500">Admin / Master Data</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Master Data</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage platform-wide Opportunity Categories and Skills Tags.
        </p>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {actionMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {actionMessage}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <div className="flex gap-6">
          <button
            type="button"
            onClick={() => setActiveTab("categories")}
            className={`border-b-2 pb-3 text-sm font-medium transition cursor-pointer ${
              activeTab === "categories"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Opportunity Categories ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("skills")}
            className={`border-b-2 pb-3 text-sm font-medium transition cursor-pointer ${
              activeTab === "skills"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            Skills Tags ({skills.length})
          </button>
        </div>
      </div>

      {activeTab === "categories" ? (
        <div className="space-y-6">
          {/* Add Category Form */}
          <form
            onSubmit={handleAddCategory}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-sm font-semibold text-slate-900">Add Opportunity Category</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={newCategoryLabel}
                onChange={(e) => {
                  setNewCategoryLabel(e.target.value);
                  setNewCategorySlug(toSlug(e.target.value));
                }}
                placeholder="Label (e.g. Research Assistant)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <input
                type="text"
                value={newCategorySlug}
                onChange={(e) => setNewCategorySlug(e.target.value)}
                placeholder="Slug (e.g. research_assistant)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="submit"
                disabled={addingCategory}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {addingCategory ? "Adding..." : "Add Category"}
              </button>
            </div>
          </form>

          {/* Categories Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3">Label</th>
                    <th className="px-5 py-3">Slug</th>
                    <th className="px-5 py-3">Listings Using</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                        Loading categories...
                      </td>
                    </tr>
                  ) : categories.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                        No opportunity categories found.
                      </td>
                    </tr>
                  ) : (
                    categories.map((cat) => {
                      const isEditing = editingCategoryId === cat.category_id;
                      const isBusy = busyCategoryId === cat.category_id;
                      return (
                        <tr key={cat.category_id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editingCategoryLabel}
                                onChange={(e) => setEditingCategoryLabel(e.target.value)}
                                className="w-full max-w-xs rounded-lg border border-blue-400 px-2.5 py-1.5 text-sm outline-none"
                              />
                            ) : (
                              <span className="text-sm font-semibold text-slate-900">
                                {cat.label}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 font-mono text-xs text-slate-500">
                            {cat.slug}
                          </td>
                          <td className="px-5 py-3.5 text-sm text-slate-600">
                            {categoryUsage.get(toSlug(cat.slug)) ??
                              categoryUsage.get(toSlug(cat.label)) ??
                              0}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                cat.is_active
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {cat.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleSaveCategoryEdit(cat.category_id)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                                  >
                                    <Check className="h-3.5 w-3.5" /> Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingCategoryId(null)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                                  >
                                    <X className="h-3.5 w-3.5" /> Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingCategoryId(cat.category_id);
                                      setEditingCategoryLabel(cat.label);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                  >
                                    <Pencil className="h-3.5 w-3.5" /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleToggleCategory(cat)}
                                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                                      cat.is_active
                                        ? "border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                        : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                    }`}
                                  >
                                    {cat.is_active ? "Deactivate" : "Activate"}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Add Skill Form */}
          <form
            onSubmit={handleAddSkill}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="text-sm font-semibold text-slate-900">Add Skill Tag</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="Skill name (e.g. Docker)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <input
                type="text"
                list="skill-category-options"
                value={newSkillCategory}
                onChange={(e) => setNewSkillCategory(e.target.value)}
                placeholder="Category (e.g. DevOps)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <datalist id="skill-category-options">
                {skillCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <button
                type="submit"
                disabled={addingSkill}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {addingSkill ? "Adding..." : "Add Skill"}
              </button>
            </div>
          </form>

          {/* Skills Filter + Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={skillSearch}
                  onChange={(e) => setSkillSearch(e.target.value)}
                  placeholder="Search skill tags..."
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <select
                value={skillCategoryFilter}
                onChange={(e) => setSkillCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="all">All Categories</option>
                {skillCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3">Skill Name</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {loading ? (
                    <tr>
                      <td colSpan={3} className="px-5 py-10 text-center text-sm text-slate-500">
                        Loading skills...
                      </td>
                    </tr>
                  ) : filteredSkills.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-5 py-10 text-center text-sm text-slate-500">
                        No matching skills found.
                      </td>
                    </tr>
                  ) : (
                    filteredSkills.map((skill) => {
                      const isEditing = editingSkillId === skill.skill_id;
                      const isBusy = busySkillId === skill.skill_id;
                      return (
                        <tr key={skill.skill_id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editingSkillName}
                                onChange={(e) => setEditingSkillName(e.target.value)}
                                className="w-full max-w-xs rounded-lg border border-blue-400 px-2.5 py-1.5 text-sm outline-none"
                              />
                            ) : (
                              <span className="text-sm font-semibold text-slate-900">
                                {skill.skill_name}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            {isEditing ? (
                              <input
                                type="text"
                                list="skill-category-options"
                                value={editingSkillCategory}
                                onChange={(e) => setEditingSkillCategory(e.target.value)}
                                className="w-full max-w-xs rounded-lg border border-blue-400 px-2.5 py-1.5 text-sm outline-none"
                              />
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                                {skill.category || "Uncategorized"}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-right">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleSaveSkillEdit(skill.skill_id)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" /> Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSkillId(null)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" /> Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSkillId(skill.skill_id);
                                  setEditingSkillName(skill.skill_name);
                                  setEditingSkillCategory(skill.category ?? "");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" /> Edit
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
