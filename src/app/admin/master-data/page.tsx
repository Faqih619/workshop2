"use client";

import { useState } from "react";

type MasterDataTab = "categories" | "skills";

export default function AdminMasterData() {
  const [activeTab, setActiveTab] = useState<MasterDataTab>("categories");

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      <div>
        <p className="text-sm text-slate-500">Admin / Master Data</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Master Data</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage shared platform reference tables (FR-43).
        </p>
      </div>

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
            Opportunity Categories (Module 2)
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
            Skills Tags (Module 1)
          </button>
        </div>
      </div>

      {activeTab === "categories" ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            Module 2 Placeholder
          </span>
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            Manage Opportunity Categories
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Reserved for Module 2: add, rename, activate, or deactivate rows in{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">opportunity_category</code>.
          </p>
        </section>
      ) : (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Module 1 Placeholder
          </span>
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            Manage Skills Tags
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Reserved for Module 1: add and edit master skills and skill categories in{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">skill</code>.
          </p>
        </section>
      )}
    </div>
  );
}
