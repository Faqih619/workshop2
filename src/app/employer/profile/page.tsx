import { Building2 } from "lucide-react";

export default function EmployerProfilePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Company Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          View and manage your organization details, contact person, and company overview.
        </p>
      </div>

      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Building2 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900">
          Employer Profile Coming Soon
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
          Organization name, staff ID, representative details, and company bio management will be available here.
        </p>
      </section>
    </div>
  );
}
