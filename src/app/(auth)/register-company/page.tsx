"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Layers3,
} from "lucide-react";
import { submitMockCompany, type MockCompany } from "@/lib/mock-b2b-store";

export default function RegisterCompanyPage() {
  const [companyName, setCompanyName] = useState("");
  const [ssmNumber, setSsmNumber] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [submitted, setSubmitted] = useState<MockCompany | null>(null);
  const [error, setError] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (!companyName.trim() || !ssmNumber.trim() || !contactName.trim() || !contactEmail.trim()) {
      setError("Please complete all required company and representative fields.");
      return;
    }

    const created = submitMockCompany({
      company_name: companyName.trim(),
      ssm_number: ssmNumber.trim(),
      industry: industry.trim() || "Technology",
      website: website.trim() || "https://example.com.my",
      contact_name: contactName.trim(),
      contact_email: contactEmail.trim().toLowerCase(),
      contact_phone: contactPhone.trim() || "+60 3-0000 0000",
    });

    setSubmitted(created);
  };

  return (
    <main className="min-h-screen bg-slate-50 md:grid md:grid-cols-[40%_60%]">
      {/* Left Brand Panel */}
      <section className="hidden min-h-screen flex-col justify-between bg-[#1e293b] p-12 text-white md:flex">
        <div>
          <Link href="/" className="inline-flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600">
              <Layers3 className="h-6 w-6 text-white" />
            </div>
            <span className="text-2xl font-semibold tracking-tight">
              SkillBridge<span className="ml-1 text-blue-400">AI</span>
            </span>
          </Link>

          <div className="mt-14">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300">
              Interactive B2B Prototype · Mock Data
            </span>
            <h1 className="mt-6 text-4xl font-bold leading-tight">
              Onboard your organization.
            </h1>
            <p className="mt-4 text-sm leading-6 text-slate-300">
              Register your company once. After Platform Admin verification, you receive a
              dedicated Company HR account to manage your own recruiters and hiring managers.
            </p>

            <div className="mt-10 space-y-4 rounded-xl bg-[#293a52] p-6 text-sm">
              <div className="flex gap-3">
                <span className="font-bold text-blue-300">01</span>
                <p className="text-slate-200">
                  Submit company details, SSM registration number, and HR contact.
                </p>
              </div>
              <div className="flex gap-3">
                <span className="font-bold text-blue-300">02</span>
                <p className="text-slate-200">
                  Platform Admin verifies your SSM record and approves your organization.
                </p>
              </div>
              <div className="flex gap-3">
                <span className="font-bold text-blue-300">03</span>
                <p className="text-slate-200">
                  Receive your official HR credentials (e.g. <code className="text-blue-200">companyHR@skillbridge.my</code>) to onboard staff.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Prototype mode: data is saved in browser localStorage (Supabase untouched).
        </p>
      </section>

      {/* Right Form Panel */}
      <section className="flex min-h-screen items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-xl">
          <div className="mb-6 flex items-center justify-between text-sm">
            <Link href="/" className="font-medium text-slate-500 hover:text-slate-800">
              ← Back to Home
            </Link>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              B2B Prototype (Mock Data)
            </span>
          </div>

          {submitted ? (
            <div className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-slate-900">
                Company Application Submitted!
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                <strong>{submitted.company_name}</strong> ({submitted.company_id}) is now in the
                Platform Admin verification queue.
              </p>

              <div className="mt-5 rounded-xl bg-slate-50 p-4 text-xs text-slate-600 space-y-1.5">
                <p><strong>SSM No.:</strong> {submitted.ssm_number}</p>
                <p><strong>Contact:</strong> {submitted.contact_name} ({submitted.contact_email})</p>
                <p><strong>Status:</strong> Pending Platform Admin Approval</p>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/admin/companies"
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Jump to Admin Approvals
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(null);
                    setCompanyName("");
                    setSsmNumber("");
                    setIndustry("");
                    setWebsite("");
                    setContactName("");
                    setContactEmail("");
                    setContactPhone("");
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Register Another
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Register Your Company</h1>
                  <p className="text-xs text-slate-500">
                    Submit your organization for verification and receive a Company HR account.
                  </p>
                </div>
              </div>

              {error && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Registered Company Name *
                  </label>
                  <input
                    required
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Grab Malaysia Sdn. Bhd."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      SSM Registration Number *
                    </label>
                    <input
                      required
                      type="text"
                      value={ssmNumber}
                      onChange={(e) => setSsmNumber(e.target.value)}
                      placeholder="e.g. 202101012345 (1412345-X)"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Industry
                    </label>
                    <input
                      type="text"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="e.g. FinTech, Software, Energy"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Company Website / LinkedIn
                  </label>
                  <input
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://www.company.com.my"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <hr className="border-slate-100" />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      HR Representative Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="e.g. Farah Nabilah"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Work Email *
                    </label>
                    <input
                      required
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="hr@company.com.my"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Office Phone Number
                  </label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+60 3-2000 1234"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <button
                  type="submit"
                  className="mt-2 w-full rounded-lg bg-blue-600 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 cursor-pointer"
                >
                  Submit Company for Verification
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
