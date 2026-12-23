"use client";
import { useEffect, useMemo, useState } from "react";
import {
  UserRound, GraduationCap, BriefcaseBusiness, MapPin,
  CheckCircle2, Plus, Save, Pencil, Loader2, Award,
  X, AlertCircle, BookOpen, Star, Camera, Image as ImageIcon, Trash2
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";

type StudentProfile = {
  profile_id?: string;
  user_id: string;
  full_name: string;
  university: string;
  matric_no: string;
  faculty: string;
  academic_year: string;
  bio_summary: string;
  profile_image_url?: string | null;
};

type Skill = {
  skill_id: string;
  skill_name: string;
  category: string | null;
};

type UserSkill = {
  skill_id: string;
  proficiency_level: string | null;
};

type MatrixSkill = Skill & {
  proficiency_level: string;
};

const LEVELS = [
  { value: "1", label: "Beginner" },
  { value: "2", label: "Elementary" },
  { value: "3", label: "Intermediate" },
  { value: "4", label: "Advanced" },
  { value: "5", label: "Expert" },
];

const emptyProfile = (userId: string): StudentProfile => ({
  user_id: userId,
  full_name: "",
  university: "",
  matric_no: "",
  faculty: "",
  academic_year: "",
  bio_summary: "",
  profile_image_url: null,
});

export default function StudentProfilePage() {
  const [userId, setUserId] = useState("");
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [skills, setSkills] = useState<MatrixSkill[]>([]);
  const [skillCatalog, setSkillCatalog] = useState<Skill[]>([]);
  const [activeTab, setActiveTab] = useState("All skills");

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSkills, setSavingSkills] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deletingPhoto, setDeletingPhoto] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showAddSkill, setShowAddSkill] = useState(false);
  const [newSkillId, setNewSkillId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [photoInputKey, setPhotoInputKey] = useState(0);

  useEffect(() => {
    async function loadProfile() {
      setLoading(true);
      setError("");

      try {
        const stored = localStorage.getItem("skillbridge_user");

        if (!stored) {
          throw new Error("Please sign in to view your profile.");
        }

        const user = JSON.parse(stored);
        const id = user.user_id;

        if (!id) {
          throw new Error("Your account ID could not be found.");
        }

        setUserId(id);

        const [profileResult, skillsResult, userSkillsResult] =
          await Promise.all([
            supabase.from("profile")
              .select("profile_id, user_id, full_name, university, matric_no, faculty, academic_year, bio_summary, profile_image_url")
              .eq("user_id", id)
              .maybeSingle(),

            supabase.from("skill")
              .select("skill_id, skill_name, category")
              .order("skill_name"),

            supabase.from("user_skill")
              .select("skill_id, proficiency_level")
              .eq("user_id", id),
          ]);

        if (profileResult.error) throw profileResult.error;
        if (skillsResult.error) throw skillsResult.error;
        if (userSkillsResult.error) throw userSkillsResult.error;

        /*const studentProfile = profileResult.data
          ? profileResult.data as StudentProfile*/
          
        const profileData = profileResult.data as StudentProfile | null;
        const studentProfile = profileData
          ? {
              ...profileData,
              full_name: profileData.full_name ?? "",
              university: profileData.university ?? "",
              matric_no: profileData.matric_no ?? "",
              faculty: profileData.faculty ?? "",
              academic_year: profileData.academic_year ?? "",
              bio_summary: profileData.bio_summary ?? "",
              profile_image_url: profileData.profile_image_url ?? null,
            }
          : emptyProfile(id);

        setProfile(studentProfile);

        const catalog = (skillsResult.data || []) as Skill[];
        const userSkills = (userSkillsResult.data || []) as UserSkill[];

        setSkillCatalog(catalog);

        const matrix = userSkills.map((userSkill) => {
          const skill = catalog.find(
            (item) => item.skill_id === userSkill.skill_id
          );

          if (!skill) return null;

          return {
            ...skill,
            proficiency_level: userSkill.proficiency_level || "1",
          };
        }).filter((item): item is MatrixSkill => item !== null);

        setSkills(matrix);
      } catch (err) {
        console.error("Profile loading error:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load your profile."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  const filteredSkills = useMemo(() => {
    if (activeTab === "All skills") return skills;

    if (activeTab === "Technical") {
      return skills.filter((skill) =>
        !((skill.category || "").toLowerCase().includes("professional"))
      );
    }

    return skills.filter((skill) =>
      (skill.category || "").toLowerCase().includes("professional")
    );
  }, [skills, activeTab]);

  const completionFields = profile
    ? [
        profile.full_name,
        profile.university,
        profile.matric_no,
        profile.faculty,
        profile.academic_year,
        profile.bio_summary,
      ]
    : [];

  const completion = Math.round(
    (completionFields.filter(Boolean).length / 6) * 100
  );

  const proficiencyAverage = skills.length
    ? (
        skills.reduce(
          (sum, skill) => sum + Number(skill.proficiency_level || 0),
          0
        ) / skills.length
      ).toFixed(1)
    : "0.0";

  const initials = (profile?.full_name || "NS")
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  function updateProfile(field: keyof StudentProfile, value: string) {
    if (!profile) return;
    setProfile({ ...profile, [field]: value });
  }

  function updateSkillLevel(skillId: string, level: string) {
    setSkills((current) =>
      current.map((skill) =>
        skill.skill_id === skillId
          ? { ...skill, proficiency_level: level }
          : skill
      )
    );
  }

  function addSkill() {
    if (!newSkillId) return;

    const selected = skillCatalog.find(
      (skill) => skill.skill_id === newSkillId
    );

    if (!selected || skills.some((s) => s.skill_id === newSkillId)) {
      setNewSkillId("");
      return;
    }

    setSkills((current) => [
      ...current,
      { ...selected, proficiency_level: "1" },
    ]);

    setNewSkillId("");
    setShowAddSkill(false);
  }

  function removeSkill(skillId: string) {
    setSkills((current) =>
      current.filter((skill) => skill.skill_id !== skillId)
    );
  }

  async function saveProfile() {
    if (!profile || !userId) return;

    if (!profile.full_name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    setSavingProfile(true);
    setMessage("");
    setError("");

    try {
      const payload = {
        user_id: userId,
        full_name: profile.full_name.trim(),
        university: profile.university.trim(),
        matric_no: profile.matric_no.trim(),
        faculty: profile.faculty.trim(),
        academic_year: profile.academic_year.trim(),
        bio_summary: profile.bio_summary.trim(),
        profile_image_url: profile.profile_image_url ?? null,
      };

      const { data, error: saveError } = await supabase
        .from("profile")
        .upsert(payload, { onConflict: "user_id" })
        .select()
        .single();

      if (saveError) throw saveError;

      setProfile(data as StudentProfile);
      setEditing(false);
      setMessage("Your profile has been saved successfully.");

      const stored = localStorage.getItem("skillbridge_user");
      if (stored) {
        const user = JSON.parse(stored);
        localStorage.setItem(
          "skillbridge_user",
          JSON.stringify({ ...user, full_name: profile.full_name })
        );
      }
    } catch (err) {
      console.error("Profile save error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save your profile."
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function uploadProfilePhoto(file: File) {
    if (!userId || !profile) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setError("Please choose a JPG, PNG or WEBP image.");
      setPhotoInputKey((key) => key + 1);
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setError("The image must be 3 MB or smaller.");
      setPhotoInputKey((key) => key + 1);
      return;
    }

    setUploadingPhoto(true);
    setError("");
    setMessage("");

    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `${userId}/${Date.now()}.${extension}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from("resume-photos")
        .upload(filePath, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("resume-photos")
        .getPublicUrl(filePath);
      const photoUrl = publicUrlData.publicUrl;

      const { data, error: updateError } = await supabase
        .from("profile")
        .upsert(
          {
            user_id: userId,
            profile_image_url: photoUrl,
          },
          { onConflict: "user_id" }
        )
        .select("profile_image_url")
        .single();

      if (updateError) {
        await supabase.storage.from("resume-photos").remove([filePath]);
        throw updateError;
      }

      setProfile((current) => current
        ? { ...current, profile_image_url: data.profile_image_url }
        : current
      );
      setMessage("Your profile photo has been uploaded and saved.");
    } catch (err) {
      console.error("Profile photo upload error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to upload your profile photo."
      );
    } finally {
      setUploadingPhoto(false);
      setPhotoInputKey((key) => key + 1);
    }
  }

  async function deleteProfilePhoto() {
    if (!userId || !profile?.profile_image_url || deletingPhoto) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete your profile photo?"
    );
    if (!confirmed) return;

    setDeletingPhoto(true);
    setError("");
    setMessage("");

    try {
      // Extract the object path from this user's public Supabase Storage URL.
      const photoUrl = new URL(profile.profile_image_url);
      const marker = "/storage/v1/object/public/resume-photos/";
      const markerIndex = photoUrl.pathname.indexOf(marker);

      if (markerIndex === -1) {
        throw new Error("The saved photo URL is not from the resume-photos bucket.");
      }

      const objectPath = decodeURIComponent(
        photoUrl.pathname.slice(markerIndex + marker.length)
      );

      // Only allow deleting an object inside the current user's folder.
      if (!objectPath.startsWith(`${userId}/`)) {
        throw new Error("You can only delete your own profile photo.");
      }

      const { error: storageError } = await supabase.storage
        .from("resume-photos")
        .remove([objectPath]);

      if (storageError) throw storageError;

      const { error: profileError } = await supabase
        .from("profile")
        .update({ profile_image_url: null })
        .eq("user_id", userId);

      if (profileError) throw profileError;

      setProfile((current) => current
        ? { ...current, profile_image_url: null }
        : current
      );
      setMessage("Your profile photo has been deleted.");
    } catch (err) {
      console.error("Profile photo deletion error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete your profile photo."
      );
    } finally {
      setDeletingPhoto(false);
    }
  }

  async function saveSkills() {
    if (!userId) return;

    setSavingSkills(true);
    setMessage("");
    setError("");

    try {
      const { error: deleteError } = await supabase
        .from("user_skill")
        .delete()
        .eq("user_id", userId);

      if (deleteError) throw deleteError;

      if (skills.length > 0) {
        const rows = skills.map((skill) => ({
          user_id: userId,
          skill_id: skill.skill_id,
          proficiency_level: skill.proficiency_level,
        }));

        const { error: insertError } = await supabase
          .from("user_skill")
          .insert(rows);

        if (insertError) throw insertError;
      }

      setMessage("Your skill matrix has been saved successfully.");
    } catch (err) {
      console.error("Skill save error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save your skill matrix."
      );
    } finally {
      setSavingSkills(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-sm text-slate-500">
        <Loader2 size={22} className="animate-spin" />
        Loading your profile...
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="mx-auto mt-10 max-w-xl rounded-xl border border-amber-200 bg-white p-6">
        <AlertCircle size={28} className="text-amber-500" />
        <h2 className="mt-3 font-semibold text-slate-900">
          Unable to load profile
        </h2>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
      </div>
    );
  }

  if (!profile) return null;

  const availableSkills = skillCatalog.filter(
    (skill) => !skills.some((s) => s.skill_id === skill.skill_id)
  );

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-5 pb-8">

      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Profile &amp; Skill Matrix
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Keep your profile current to get more relevant opportunity matches.
          </p>
        </div>

        <button
          type="button"
          onClick={() => editing ? saveProfile() : setEditing(true)}
          disabled={savingProfile}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#102B4E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B1F38] disabled:opacity-60"
        >
          {savingProfile
            ? <Loader2 size={16} className="animate-spin" />
            : editing ? <Save size={16} /> : <Pencil size={16} />}
          {savingProfile ? "Saving..." : editing ? "Save changes" : "Edit profile"}
        </button>
      </div>

      {/* Alerts */}
      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          <CheckCircle2 size={17} />
          {message}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {/* Main profile layout */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">

        {/* Left profile card */}
        <aside className="space-y-5">

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-[#E8EEF4] bg-white text-2xl font-bold text-[#102B4E]">
                  {profile.profile_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profile.profile_image_url}
                      alt="Student profile"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials || "NS"
                  )}
                </div>
                <label className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#102B4E] text-white shadow-sm transition hover:bg-[#0B1F38]">
                  {uploadingPhoto
                    ? <Loader2 size={15} className="animate-spin" />
                    : <Camera size={15} />}
                  <input
                    key={photoInputKey}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    disabled={uploadingPhoto}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void uploadProfilePhoto(file);
                    }}
                  />
                </label>
              </div>

              <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                <ImageIcon size={14} />
                {uploadingPhoto ? "Uploading photo..." : profile.profile_image_url ? "Change photo" : "Upload photo"}
                <input
                  key={`button-${photoInputKey}`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={uploadingPhoto}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadProfilePhoto(file);
                  }}
                />
              </label>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                <p className="text-[10px] text-slate-400">JPG, PNG or WEBP · Maximum 3 MB</p>
                {profile.profile_image_url && (
                  <button
                    type="button"
                    onClick={() => void deleteProfilePhoto()}
                    disabled={uploadingPhoto || deletingPhoto}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deletingPhoto
                      ? <Loader2 size={12} className="animate-spin" />
                      : <Trash2 size={12} />}
                    {deletingPhoto ? "Deleting..." : "Delete photo"}
                  </button>
                )}
              </div>

              <h2 className="mt-4 font-semibold text-slate-900">
                {profile.full_name || "Your name"}
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {profile.faculty || "Student"}
              </p>

              <span className="mt-3 rounded-full bg-green-50 px-3 py-1 text-[10px] font-semibold text-green-700">
                Student account
              </span>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  Profile completion
                </span>
                <span className="text-xs font-bold text-[#102B4E]">
                  {completion}%
                </span>
              </div>

              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#102B4E] transition-all"
                  style={{ width: `${completion}%` }}
                />
              </div>

              <p className="mt-2 text-[10px] leading-4 text-slate-400">
                Complete your profile to improve your opportunity matching.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Pencil size={14} /> Edit profile information
            </button>
          </section>

          {/* Career preferences / available database fields */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Education background
            </h3>

            <div className="mt-4 space-y-4">
              <InfoItem
                icon={<GraduationCap size={16} />}
                label="University"
                value={profile.university}
              />
              <InfoItem
                icon={<BookOpen size={16} />}
                label="Faculty"
                value={profile.faculty}
              />
              <InfoItem
                icon={<UserRound size={16} />}
                label="Matric number"
                value={profile.matric_no}
              />
              <InfoItem
                icon={<BriefcaseBusiness size={16} />}
                label="Academic year"
                value={profile.academic_year}
              />
            </div>
          </section>

          {/* Bio */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              About me
            </h3>
            <p className="mt-3 whitespace-pre-wrap text-xs leading-6 text-slate-600">
              {profile.bio_summary || "Add a short introduction about yourself and your career interests."}
            </p>
          </section>

        </aside>

        {/* Right content */}
        <div className="min-w-0 space-y-5">

          {/* Education form */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Education &amp; background
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Your personal and academic information.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(!editing)}
                className="text-xs font-semibold text-[#102B4E] hover:underline"
              >
                {editing ? "Cancel editing" : "Edit details"}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                label="Full name"
                value={profile.full_name}
                disabled={!editing}
                onChange={(v) => updateProfile("full_name", v)}
                placeholder="Enter your full name"
              />

              <FormField
                label="University"
                value={profile.university}
                disabled={!editing}
                onChange={(v) => updateProfile("university", v)}
                placeholder="Enter your university"
              />

              <FormField
                label="Matric number"
                value={profile.matric_no}
                disabled={!editing}
                onChange={(v) => updateProfile("matric_no", v)}
                placeholder="Enter your matric number"
              />

              <FormField
                label="Faculty"
                value={profile.faculty}
                disabled={!editing}
                onChange={(v) => updateProfile("faculty", v)}
                placeholder="Enter your faculty"
              />

              <FormField
                label="Academic year"
                value={profile.academic_year}
                disabled={!editing}
                onChange={(v) => updateProfile("academic_year", v)}
                placeholder="e.g. Year 3"
              />
            </div>

            <div className="mt-4">
              <label className="mb-2 block text-xs font-medium text-slate-700">
                Profile summary
              </label>
              <textarea
                rows={4}
                disabled={!editing}
                value={profile.bio_summary}
                onChange={(e) => updateProfile("bio_summary", e.target.value)}
                placeholder="Introduce yourself, your interests and your strengths..."
                className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#102B4E] focus:ring-2 focus:ring-[#DCE5EE] disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            {editing && (
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={saveProfile}
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#102B4E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B1F38] disabled:opacity-60"
                >
                  {savingProfile
                    ? <Loader2 size={15} className="animate-spin" />
                    : <Save size={15} />}
                  Save profile
                </button>
              </div>
            )}
          </section>

          {/* Skill matrix */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">

            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Skill proficiency matrix
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Self-assessed skills · 1 Beginner / 5 Expert
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAddSkill(!showAddSkill)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102B4E] hover:underline"
              >
                {showAddSkill ? <X size={15} /> : <Plus size={15} />}
                {showAddSkill ? "Close" : "Add skill"}
              </button>
            </div>

            {/* Add skill */}
            {showAddSkill && (
              <div className="mt-5 flex flex-col gap-3 rounded-lg border border-[#E8EEF4] bg-white/50 p-4 sm:flex-row">
                <select
                  value={newSkillId}
                  onChange={(e) => setNewSkillId(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#102B4E]"
                >
                  <option value="">Choose a skill from database</option>
                  {availableSkills.map((skill) => (
                    <option key={skill.skill_id} value={skill.skill_id}>
                      {skill.skill_name} {skill.category ? `(${skill.category})` : ""}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={addSkill}
                  disabled={!newSkillId}
                  className="rounded-lg bg-[#102B4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1F38] disabled:opacity-50"
                >
                  Add to matrix
                </button>
              </div>
            )}

            {/* Tabs */}
            <div className="mt-6 flex flex-wrap gap-5 border-b border-slate-100">
              {["All skills", "Technical", "Professional"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`relative pb-3 text-xs font-semibold transition ${
                    activeTab === tab
                      ? "text-[#102B4E]"
                      : "text-slate-400 hover:text-slate-700"
                  }`}
                >
                  {tab}
                  {tab === "All skills" && (
                    <span className="ml-1 text-[10px]">
                      ({skills.length})
                    </span>
                  )}
                  {activeTab === tab && (
                    <span className="absolute bottom-0 left-0 h-0.5 w-full rounded-full bg-[#102B4E]" />
                  )}
                </button>
              ))}
            </div>

            {/* Matrix summary */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <SummaryBox label="Total skills" value={skills.length.toString()} />
              <SummaryBox label="Average level" value={`${proficiencyAverage}/5`} />
              <SummaryBox label="Expert skills" value={skills.filter(s => s.proficiency_level === "5").length.toString()} />
            </div>

            {/* Matrix table */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[580px] border-collapse text-left">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/70">
                    <th className="px-3 py-3 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Skill
                    </th>
                    <th className="px-3 py-3 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Category
                    </th>
                    <th className="px-3 py-3 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Your level
                    </th>
                    <th className="px-3 py-3 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Assessment
                    </th>
                    <th className="px-2 py-3"></th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredSkills.map((skill) => {
                    const level = Number(skill.proficiency_level);
                    const levelLabel =
                      LEVELS.find(l => l.value === skill.proficiency_level)?.label
                      || "Not set";

                    return (
                      <tr key={skill.skill_id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-4">
                          <p className="text-xs font-semibold text-slate-800">
                            {skill.skill_name}
                          </p>
                        </td>

                        <td className="px-3 py-4">
                          <span className="rounded bg-slate-100 px-2 py-1 text-[10px] text-slate-500">
                            {skill.category || "General"}
                          </span>
                        </td>

                        <td className="px-3 py-4">
                          <div className="flex justify-center gap-1">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                title={`Set level ${n}`}
                                onClick={() => updateSkillLevel(skill.skill_id, String(n))}
                                className={`flex h-6 w-6 items-center justify-center rounded text-[10px] font-semibold transition ${
                                  n <= level
                                    ? "bg-[#102B4E] text-white"
                                    : "bg-slate-100 text-slate-400 hover:bg-[#F3F7FA]"
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </td>

                        <td className="px-3 py-4 text-center">
                          <span className={`rounded-md px-2 py-1 text-[10px] font-medium ${
                            level >= 4
                              ? "bg-green-50 text-green-700"
                              : level === 3
                                ? "bg-white text-[#102B4E]"
                                : "bg-amber-50 text-amber-700"
                          }`}>
                            {levelLabel}
                          </span>
                        </td>

                        <td className="px-2 py-4">
                          <button
                            type="button"
                            title="Remove skill"
                            onClick={() => removeSkill(skill.skill_id)}
                            className="rounded p-1 text-slate-300 hover:bg-red-50 hover:text-red-500"
                          >
                            <X size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {filteredSkills.length === 0 && (
                <div className="py-12 text-center">
                  <Award className="mx-auto text-slate-300" size={28} />
                  <p className="mt-3 text-sm font-medium text-slate-700">
                    No skills found
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Add skills from your database to build your matrix.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-col justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
              <p className="text-[10px] text-slate-400">
                Changes to skill levels are saved when you click Save changes.
              </p>
              <button
                type="button"
                onClick={saveSkills}
                disabled={savingSkills}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#102B4E] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0B1F38] disabled:opacity-60"
              >
                {savingSkills
                  ? <Loader2 size={15} className="animate-spin" />
                  : <Save size={15} />}
                {savingSkills ? "Saving..." : "Save changes"}
              </button>
            </div>
          </section>

          {/* Database information note */}
          <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <Star className="mt-0.5 shrink-0 text-teal-500" size={16} />
            <p className="text-[11px] leading-5 text-slate-500">
              Your skill matrix is based on the skills available in the MINTskill database. Your proficiency levels are self-assessed and can be updated anytime.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}

function FormField({
  label,
  value,
  disabled,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div>
      <label className="mb-2 block text-xs font-medium text-slate-700">
        {label}
      </label>
      <input
        value={value || ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#102B4E] focus:ring-2 focus:ring-[#DCE5EE] disabled:bg-slate-50 disabled:text-slate-500"
      />
    </div>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | null;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 text-teal-500">{icon}</div>
      <div className="min-w-0">
        <p className="text-[10px] text-slate-400">{label}</p>
        <p className="mt-1 break-words text-xs font-medium text-slate-700">
          {value || "Not provided"}
        </p>
      </div>
    </div>
  );
}

function SummaryBox({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
      <p className="text-[10px] text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}
