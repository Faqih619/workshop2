"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Building2, CheckCircle2, ShieldCheck } from "lucide-react";
import {
  loadB2BState,
  updateMockCompanyProfile,
  type MockB2BState,
} from "@/lib/mock-b2b-store";

export default function HrCompanyProfilePage() {
  const [state, setState] = useState<MockB2BState>({
    companies: [],
    staff: [],
    opportunities: [],
  });
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const loaded = loadB2BState();
    setState(loaded);
    const approved = loaded.companies.filter((c) => c.status === "approved");
    if (approved.length > 0) {
      const first = approved[0];
      setSelectedCompanyId(first.company_id);
      setCompanyName(first.company_name);
      setIndustry(first.industry);
      setWebsite(first.website);
      setContactName(first.contact_name);
      setContactEmail(first.contact_email);
      setContactPhone(first.contact_phone);
    }
  }, []);

  const approvedCompanies = useMemo(
    () => state.companies.filter((c) => c.status === "approved"),
    [state.companies]
  );

  const activeCompany = useMemo(
    () => approvedCompanies.find((c) => c.company_id === selectedCompanyId) ?? null,
    [approvedCompanies, selectedCompanyId]
  );

  const handleSelectCompany = (id: string) => {
    setSelectedCompanyId(id);
    setSavedNotice(false);
    const target = approvedCompanies.find((c) => c.company_id === id);
    if (target) {
      setCompanyName(target.company_name);
      setIndustry(target.industry);
      setWebsite(target.website);
      setContactName(target.contact_name);
      setContactEmail(target.contact_email);
      setContactPhone(target.contact_phone);
    }
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCompanyId) return;
    const next = updateMockCompanyProfile(selectedCompanyId, {
      company_name: companyName.trim(),
      industry: industry.trim(),
      website: website.trim(),
      contact_name: contactName.trim(),
      contact_email: contactEmail.trim(),
      contact_phone: contactPhone.trim(),
    });
    setState(next);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Company Profile</h1>
          <p className="mt-1 text-sm text-slate-500">
            Keep your verified organization details up to date across all recruiter postings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-slate-500" />
          <select
            value={selectedCompanyId}
            onChange={(e) => handleSelectCompany(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-blue-500"
          >
            {approvedCompanies.map((c) => (
              <option key={c.company_id} value={c.company_id}>
                {c.company_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> Company profile saved in prototype store.
        </div>
      )}

      {activeCompany && (
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Verified SSM Number: <strong className="font-mono">{activeCompany.ssm_number}</strong>
            </span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
              Verified
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Company Name</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Industry</label>
              <input
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Website</label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">HR Contact Name</label>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Contact Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Office Phone</label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Save Company Profile
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
