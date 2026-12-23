"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, Layers3 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";

type SubmittedCompany = {
  company_id: string;
  company_name: string;
  ssm_number: string;
  contact_name: string | null;
  contact_email: string | null;
};

export default function RegisterCompanyPage() {
  const [companyName, setCompanyName] = useState("");
  const [ssmNumber, setSsmNumber] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedCompany | null>(null);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (!companyName.trim() || !ssmNumber.trim() || !contactName.trim() || !contactEmail.trim()) {
      setError("Please complete all required company and representative fields.");
      return;
    }

    setSubmitting(true);
    const { data, error: insertError } = await supabase
      .from("company")
      .insert({
        company_name: companyName.trim(),
        ssm_number: ssmNumber.trim(),
        industry: industry.trim() || null,
        website: website.trim() || null,
        contact_name: contactName.trim(),
        contact_email: contactEmail.trim().toLowerCase(),
        contact_phone: contactPhone.trim() || null,
        verification_status: "pending",
      })
      .select("company_id, company_name, ssm_number, contact_name, contact_email")
      .single();

    setSubmitting(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setSubmitted(data as SubmittedCompany);
  };

  return (
    <main className="min-h-screen bg-slate-50 md:grid md:grid-cols-[40%_60%]">
      {/* Left Brand Panel */}
      <section className="hidden min-h-screen flex-col justify-between bg-[#102B4E] p-12 text-white md:flex">
        <div>
          <Link href="/" className="inline-flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-white p-1">
              <img src="/mintskill-mark.png" alt="MINTskill logo" className="h-full w-full object-contain" />
            </div>
            <span className="text-2xl font-semibold tracking-tight">
              <span className="font-bold">MINT</span><span className="font-bold text-teal-400">skill</span>
            </span>
          </Link>

          <div className="mt-14">
            <span className="rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-[#102B4E]">
              FOR ORGANIZATIONS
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
                <span className="font-bold text-teal-300">01</span>
                <p className="text-slate-200">
                  Submit company details, SSM registration number, and HR contact.
                </p>
              </div>
              <div className="flex gap-3">
                <span className="font-bold text-teal-300">02</span>
                <p className="text-slate-200">
                  Platform Admin verifies your SSM record and approves your organization.
                </p>
              </div>
              <div className="flex gap-3">
                <span className="font-bold text-teal-300">03</span>
                <p className="text-slate-200">
                  Receive your official HR credentials to add and verify your recruiters.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Built for students. Trusted by verified employers.
        </p>
      </section>

      {/* Right Form Panel */}
      <section className="flex min-h-screen items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-xl">
          <div className="mb-6 flex items-center justify-between text-sm">
            <Link href="/" className="font-medium text-slate-500 hover:text-slate-800">
              ← Back to Home
            </Link>
            <Link href="/login" className="font-semibold text-[#102B4E] hover:underline">
              Sign in →
            </Link>
          </div>

          {submitted ? (
            <div className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-slate-900">
                Company Application Submitted
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                <strong>{submitted.company_name}</strong> has been submitted for Platform Admin
                verification. Once approved, your HR login credentials will be issued.
              </p>

              <div className="mt-5 space-y-1.5 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                <p><strong>SSM No.:</strong> {submitted.ssm_number}</p>
                <p>
                  <strong>Representative:</strong> {submitted.contact_name} (
                  {submitted.contact_email})
                </p>
                <p><strong>Status:</strong> Pending Platform Admin Approval</p>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/"
                  className="rounded-lg bg-[#102B4E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B1F38]"
                >
                  Return Home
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
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#102B4E]">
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
                    placeholder="e.g. Petronas Digital Sdn. Bhd."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#102B4E] focus:ring-2 focus:ring-[#DCE5EE]"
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
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#102B4E] focus:ring-2 focus:ring-[#DCE5EE]"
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
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#102B4E] focus:ring-2 focus:ring-[#DCE5EE]"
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
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#102B4E] focus:ring-2 focus:ring-[#DCE5EE]"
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
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#102B4E] focus:ring-2 focus:ring-[#DCE5EE]"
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
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#102B4E] focus:ring-2 focus:ring-[#DCE5EE]"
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
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#102B4E] focus:ring-2 focus:ring-[#DCE5EE]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-2 w-full rounded-lg bg-[#102B4E] py-3 text-sm font-semibold text-white transition hover:bg-[#0B1F38] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Submitting..." : "Submit Company for Verification"}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
