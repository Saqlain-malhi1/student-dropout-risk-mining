"use client";

import { GraduationCap } from "lucide-react";
import type { MiningResults } from "@/types/mining";
import { PredictorTab } from "./PredictorTab";

interface Props {
  data: MiningResults;
}

export function DashboardClient({ data }: Props) {
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Clean Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
              <GraduationCap className="h-5 w-5 text-indigo-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  EduPulse: Student Dropout Risk Predictor
                </h1>
                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-700 uppercase">
                  ML Risk Engine
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span>
                  Student: <strong className="font-semibold text-slate-800">Sheikh Hammas</strong>
                </span>
                <span className="text-slate-300">|</span>
                <span>University of Narowal &middot; Department of Computer Science</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px]">
              Dataset: {data.datasetSummary.totalStudents.toLocaleString()} Students
            </span>
          </div>
        </div>
      </header>

      {/* Focused Single-Page Predictor */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <PredictorTab data={data} />
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        EduPulse Dropout Risk Mining &middot; Sheikh Hammas &middot; Department of Computer Science
      </footer>
    </div>
  );
}
