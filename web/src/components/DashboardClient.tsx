"use client";

import { useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  Database,
  GitMerge,
  GraduationCap,
  Layers,
} from "lucide-react";
import type { MiningResults } from "@/types/mining";
import { OverviewTab } from "./OverviewTab";
import { PredictorTab } from "./PredictorTab";
import { ClusteringTab } from "./ClusteringTab";
import { RulesTab } from "./RulesTab";
import { ModelsExplainTab } from "./ModelsExplainTab";
import { OuladTab } from "./OuladTab";

interface Props {
  data: MiningResults;
}

const TABS = [
  { id: "overview", label: "Overview & Telemetry", icon: BookOpen },
  { id: "predictor", label: "Live Predictor & Batch", icon: Activity },
  { id: "clustering", label: "Behavioral Clustering", icon: Layers },
  { id: "rules", label: "Association Rules", icon: GitMerge },
  { id: "models", label: "Models & TreeSHAP", icon: BarChart3 },
  { id: "oulad", label: "OULAD Validation", icon: Database },
] as const;

export function DashboardClient({ data }: Props) {
  const [activeTab, setActiveTab] = useState<string>("overview");

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
              <GraduationCap className="h-5 w-5 text-indigo-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  EduPulse Analytics
                </h1>
                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 uppercase">
                  EDM Pipeline
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Student Academic Performance &amp; Dropout Risk Mining (K-Means, Apriori/FP-Growth, SMOTE + TreeSHAP)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px]">
              UCI: {data.datasetSummary.totalStudents.toLocaleString()} records
            </span>
            {data.ouladValidation.available ? (
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px]">
                OULAD: {data.ouladValidation.totalRecords.toLocaleString()} records
              </span>
            ) : null}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <nav className="flex gap-1 overflow-x-auto pb-0" aria-label="Workspace Sections">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                    isActive
                      ? "border-indigo-600 text-indigo-700"
                      : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === "overview" ? (
          <OverviewTab data={data} onNavigate={setActiveTab} />
        ) : activeTab === "predictor" ? (
          <PredictorTab data={data} />
        ) : activeTab === "clustering" ? (
          <ClusteringTab data={data} />
        ) : activeTab === "rules" ? (
          <RulesTab data={data} />
        ) : activeTab === "models" ? (
          <ModelsExplainTab data={data} />
        ) : (
          <OuladTab data={data} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        Educational Data Mining Framework &middot; University of Narowal Department of Computer Science &middot; Built with Python Scikit-Learn, XGBoost, MLxtend, SHAP &amp; Next.js
      </footer>
    </div>
  );
}
