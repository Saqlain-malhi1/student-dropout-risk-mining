"use client";

import { Database, Layers, TrendingUp } from "lucide-react";
import type { MiningResults } from "@/types/mining";

interface Props {
  data: MiningResults;
}

export function OuladTab({ data }: Props) {
  const oulad = data.ouladValidation;

  if (!oulad.available) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        OULAD validation records are not loaded in this snapshot.
      </div>
    );
  }

  const maxClicks = Math.max(1, ...oulad.engagementByOutcome.map((e) => e.avgClicks));

  return (
    <div className="space-y-6">
      {/* OULAD Telemetry */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>OULAD Enrollments</span>
            <Database className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {oulad.totalRecords.toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-slate-500">Aggregated across 7 Open University tables</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>VLE Clickstream Logs</span>
            <Layers className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {(oulad.vleRawInteractions / 1_000_000).toFixed(2)}M
          </div>
          <p className="mt-1 text-xs text-slate-500">Raw daily LMS interaction records</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Assessment Submissions</span>
            <TrendingUp className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {oulad.assessmentRawRows.toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-slate-500">Graded assignments aggregated per learner</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-slate-500 uppercase">Peak OULAD ROC-AUC</div>
          <div className="mt-2 font-mono text-2xl font-bold text-indigo-700 tabular-nums">
            {Math.max(...oulad.cvBenchmarks.map((b) => b.macroRocAuc)).toFixed(4)}
          </div>
          <p className="mt-1 text-xs text-slate-500">Harmonized 3-class SMOTE cross-validation</p>
        </div>
      </div>

      {/* VLE Engagement Comparison + Cross-Validation Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <h3 className="text-base font-semibold text-slate-900">
            Virtual Learning Environment (VLE) Engagement by Final Outcome
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Demonstrates dramatic drop in LMS clicks, active study days, and mean assessment score among Withdrawn learners
          </p>

          <div className="mt-5 space-y-4">
            {oulad.engagementByOutcome.map((row) => {
              const barColor =
                row.outcome === "Withdrawn"
                  ? "bg-rose-600"
                  : row.outcome === "Fail"
                  ? "bg-amber-500"
                  : row.outcome === "Pass"
                  ? "bg-indigo-600"
                  : "bg-emerald-600";
              return (
                <div key={row.outcome} className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{row.outcome}</span>
                      <span className="font-mono text-slate-500">({row.count.toLocaleString()} learners)</span>
                    </div>
                    <div className="flex gap-4 font-mono text-[11px] text-slate-700">
                      <span>Clicks: <strong>{row.avgClicks.toLocaleString()}</strong></span>
                      <span>Active Days: <strong>{row.avgActiveDays}</strong></span>
                      <span>Score: <strong>{row.avgAssessmentScore}</strong></span>
                      <span>Submissions: <strong>{row.avgSubmitted}</strong></span>
                    </div>
                  </div>
                  <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${(row.avgClicks / maxClicks) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <h3 className="text-base font-semibold text-slate-900">
            Harmonized OULAD Classification Validation
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            OULAD outcomes are harmonized to match the UCI target framework (Withdrawn &rarr; Dropout, Fail &rarr; At-Risk/Enrolled, Pass &amp; Distinction &rarr; Graduate) and evaluated via 3-fold stratified CV with fold-isolated SMOTE.
          </p>

          <div className="mt-5 space-y-3">
            {oulad.cvBenchmarks.map((cv) => (
              <div key={cv.model} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{cv.model} (OULAD)</span>
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-bold text-indigo-700">
                    AUC {cv.macroRocAuc.toFixed(4)}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                  <div className="rounded bg-slate-50 p-2 text-center">
                    <div className="text-[10px] text-slate-500">Accuracy</div>
                    <div className="font-bold text-slate-900">{(cv.accuracy * 100).toFixed(2)}%</div>
                  </div>
                  <div className="rounded bg-slate-50 p-2 text-center">
                    <div className="text-[10px] text-slate-500">Macro F1</div>
                    <div className="font-bold text-indigo-700">{(cv.macroF1 * 100).toFixed(2)}%</div>
                  </div>
                  <div className="rounded bg-slate-50 p-2 text-center">
                    <div className="text-[10px] text-slate-500">Dropout Rec</div>
                    <div className="font-bold text-rose-700">{(cv.dropoutRecall * 100).toFixed(2)}%</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
            <strong className="text-slate-900">Cross-Dataset Finding:</strong> Consistent with the UCI dataset, early engagement velocity (active LMS days &amp; initial assessment submissions) strongly separates eventual dropouts from graduates, validating the early-warning framework across independent institutions.
          </div>
        </div>
      </div>
    </div>
  );
}
