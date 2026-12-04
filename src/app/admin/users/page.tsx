export default function AdminUsers() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <p className="text-sm text-slate-500">Admin / User Management</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">User Management</h1>
        <p className="mt-1 text-sm text-slate-500">
          Module 1 workspace · Approve/reject employer accounts, view user details, and deactivate users (FR-05, FR-41).
        </p>
      </div>

      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
          Module 1 Placeholder
        </span>
        <h2 className="mt-3 text-base font-semibold text-slate-900">
          Employer Approvals &amp; User Directory
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
          Reserved for Module 1: pending employer verification queue, user table, detail drawer, and deactivate controls.
        </p>
      </section>
    </div>
  );
}
