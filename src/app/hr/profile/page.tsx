"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { resolveHrSession } from "@/lib/session";
import ChangePasswordCard from "@/components/auth/change-password-card";

export default function HrCompanyProfilePage() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [ssmNumber, setSsmNumber] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      try {
        const hr = await resolveHrSession();
        if (!hr) {
          if (!cancelled) {
            setErrorMessage("Please sign in with a Company HR account to manage company profile.");
            setLoading(false);
          }
          return;
        }

        const { data: hrProfile } = await supabase
          .from("profile")
          .select("company_id")
          .eq("user_id", hr.user_id)
          .maybeSingle();

        if (!hrProfile?.company_id) {
          throw new Error("No company is linked to your HR account.");
        }

        const { data: comp, error } = await supabase
          .from("company")
          .select("*")
          .eq("company_id", hrProfile.company_id)
          .single();

        if (cancelled) return;
        if (error) throw error;

        setCompanyId(comp.company_id);
        setSsmNumber(comp.ssm_number ?? "");
        setCompanyName(comp.company_name ?? "");
        setIndustry(comp.industry ?? "");
        setWebsite(comp.website ?? "");
        setContactName(comp.contact_name ?? "");
        setContactEmail(comp.contact_email ?? "");
        setContactPhone(comp.contact_phone ?? "");
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(
            err instanceof Error ? err.message : "Unable to load company profile."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!companyId) return;

    setSaving(true);
    setErrorMessage("");
    setSavedNotice(false);

    const trimmedName = companyName.trim();
    const { error } = await supabase
      .from("company")
      .update({
        company_name: trimmedName,
        industry: industry.trim() || null,
        website: website.trim() || null,
        contact_name: contactName.trim() || null,
        contact_email: contactEmail.trim() || null,
        contact_phone: contactPhone.trim() || null,
      })
      .eq("company_id", companyId);

    if (error) {
      setErrorMessage(`Unable to save company profile: ${error.message}`);
    } else {
      // Keep profile.company_name in sync for legacy queries
      await supabase
        .from("profile")
        .update({ company_name: trimmedName })
        .eq("company_id", companyId);

      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    }

    setSaving(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Company Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          Keep your verified organization details up to date across all recruiter postings.
        </p>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> Company profile updated successfully.
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading company profile...
        </div>
      ) : companyId ? (
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Verified SSM Number: <strong className="font-mono">{ssmNumber}</strong>
            </span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
              Verified
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Company Name</label>
              <input
                required
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#102B4E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Industry</label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#102B4E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Website</label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#102B4E]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">HR Contact Name</label>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#102B4E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Contact Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#102B4E]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Office Phone</label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#102B4E]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#102B4E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B1F38] disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Company Profile"}
            </button>
          </div>
        </form>
      ) : null}

      {!loading && companyId && <ChangePasswordCard />}
    </div>
  );
}
