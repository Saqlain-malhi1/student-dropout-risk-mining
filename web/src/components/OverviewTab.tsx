"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, Database, Layers, Search, ShieldAlert, TrendingUp } from "lucide-react";
import type { MiningResults } from "@/types/mining";

interface Props {
  data: MiningResults;
  onNavigate: (tab: string) => void;
}

type SortKey = "dropoutPct" | "graduatePct" | "totalStudents" | "avgSem1Grade" | "avgApprovalRatio";

const OUTCOME_COLORS: Record<string, { bar: string; badge: string; stroke: string }> = {
  Dropout: {
    bar: "bg-rose-600",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    stroke: "#e11d48",
  },
  Enrolled: {
    bar: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    stroke: "#d97706",
  },
  Graduate: {
    bar: "bg-emerald-600",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    stroke: "#059669",
  },
};

export function OverviewTab({ data, onNavigate }: Props) {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("dropoutPct");
  const [sortAsc, setSortAsc] = useState(false);

  const bestModel = useMemo(() => {
    return [...data.classification.benchmarks].sort((a, b) => b.macroF1 - a.macroF1)[0];
  }, [data]);

  const bestRecallModel = useMemo(() => {
    return [...data.classification.benchmarks].sort((a, b) => b.dropoutRecall - a.dropoutRecall)[0];
  }, [data]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.datasetSummary.courseBreakdown
      .filter((c) => c.courseName.toLowerCase().includes(q) || String(c.courseCode).includes(q))
      .sort((a, b) => {
        const diff = a[sortBy] - b[sortBy];
        return sortAsc ? diff : -diff;
      });
  }, [data, search, sortBy, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortBy(key);
      setSortAsc(false);
    }
  };

  // Donut chart SVG geometry
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  return (
    <div className="space-y-6">
      {/* KPI Telemetry Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-slate-500 uppercase">
            <span>Student Records Mined</span>
            <Database className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {data.datasetSummary.totalStudents.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-slate-500">UCI Primary</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            +{data.ouladValidation.available ? data.ouladValidation.totalRecords.toLocaleString() : "0"} OULAD LMS records cross-validated
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-slate-500 uppercase">
            <span>Best Macro F1 / ROC-AUC</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {(bestModel.macroF1 * 100).toFixed(1)}%
            </span>
            <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-700">
              AUC {bestModel.macroRocAuc.toFixed(3)}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            5-fold Stratified CV ({bestModel.model} + SMOTE)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-slate-500 uppercase">
            <span>Peak Dropout Recall</span>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {(bestRecallModel.dropoutRecall * 100).toFixed(1)}%
            </span>
            <span className="text-xs font-medium text-rose-700">{bestRecallModel.model}</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            Minimizes missed at-risk students before finals
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-slate-500 uppercase">
            <span>Patterns & Segments</span>
            <Layers className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {data.associationRules.benchmark.outcomeRulesExported}
            </span>
            <span className="text-xs font-medium text-slate-500">High-Lift Rules</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            3 K-Means clusters (Silhouette {data.clustering.kmeansSilhouette.toFixed(3)})
          </p>
        </div>
      </div>

      {/* Main Split: Class Distribution + Methodology Pipeline Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">Outcome Class Imbalance Profile</h2>
          <p className="mt-1 text-xs text-slate-500">
            36 raw attributes cleaned and engineered into {data.datasetSummary.engineeredFeatures} predictive features
          </p>

          <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative h-40 w-40 shrink-0">
              <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90">
                <circle cx="75" cy="75" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="18" />
                {data.datasetSummary.classDistribution.map((item) => {
                  const pct = item.percentage / 100;
                  const dashLen = pct * circumference;
                  const offset = -cumulativePct * circumference;
                  cumulativePct += pct;
                  return (
                    <circle
                      key={item.label}
                      cx="75"
                      cy="75"
                      r={radius}
                      fill="none"
                      stroke={OUTCOME_COLORS[item.label]?.stroke ?? "#64748b"}
                      strokeWidth="18"
                      strokeDasharray={`${dashLen} ${circumference}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {data.datasetSummary.totalStudents}
                </span>
                <span className="text-[11px] font-medium text-slate-500">Students</span>
              </div>
            </div>

            <div className="w-full space-y-3">
              {data.datasetSummary.classDistribution.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{item.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {item.count.toLocaleString()} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${OUTCOME_COLORS[item.label]?.bar ?? "bg-slate-500"}`}
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
              <p className="pt-1 text-[11px] leading-relaxed text-slate-500">
                Minority class imbalance (Enrolled 17.95%, Dropout 32.12%) is handled inside CV folds using SMOTE oversampling.
              </p>
            </div>
          </div>
        </div>

        {/* Interactive Pipeline Map */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">5-Stage Educational Data Mining Architecture</h2>
              <p className="mt-1 text-xs text-slate-500">
                Click any module below to inspect live results, clusters, rules, or score students
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                step: "Step 1 & Live Inference",
                title: "Feature Engineering & Early-Warning Scorer",
                detail: "34 standardized indicators including semester approval ratios, grade trends, and financial risk.",
                action: "Open Live Predictor",
                tab: "predictor",
              },
              {
                step: "Step 2 — Unsupervised",
                title: "K-Means & Hierarchical Behavioral Clustering",
                detail: `Segments 4,424 students into 3 distinct profiles (High-Risk cluster shows ${data.clustering.profiles[0]?.dropoutRatePct}% dropout rate).`,
                action: "Explore Clusters",
                tab: "clustering",
              },
              {
                step: "Step 3 — Pattern Mining",
                title: "Apriori & FP-Growth IF-THEN Rules",
                detail: `${data.associationRules.benchmark.aprioriItemsets} frequent itemsets mined; top dropout rules reach ${(data.associationRules.rules[0]?.confidence * 100).toFixed(1)}% confidence.`,
                action: "Browse Rules",
                tab: "rules",
              },
              {
                step: "Steps 4 & 5 — Supervised + XAI",
                title: "SMOTE Classifiers & TreeSHAP Attributions",
                detail: "Benchmarks Decision Tree, KNN, Random Forest, and XGBoost with ROC-AUC and SHAP explanations.",
                action: "Inspect Benchmarks",
                tab: "models",
              },
            ].map((card) => (
              <button
                key={card.tab}
                type="button"
                onClick={() => onNavigate(card.tab)}
                className="group flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40"
              >
                <div>
                  <span className="font-mono text-[11px] font-semibold text-indigo-700 uppercase">
                    {card.step}
                  </span>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900 group-hover:text-indigo-900">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{card.detail}</p>
                </div>
                <span className="mt-3 inline-flex items-center text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition-transform">
                  {card.action} &rarr;
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Degree Program Risk Breakdown Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Academic Program Dropout & Retention Breakdown</h2>
            <p className="mt-1 text-xs text-slate-500">
              All 17 degree programs ranked by attrition rate, first-semester grade, and credit approval efficiency
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter program name or code..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-3 pr-4 font-semibold">Degree Program</th>
                <th className="px-3 py-3 font-semibold">
                  <button type="button" onClick={() => toggleSort("totalStudents")} className="inline-flex items-center gap-1 hover:text-slate-900">
                    Cohort <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 font-semibold">
                  <button type="button" onClick={() => toggleSort("dropoutPct")} className="inline-flex items-center gap-1 hover:text-slate-900">
                    Dropout % <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 font-semibold">
                  <button type="button" onClick={() => toggleSort("graduatePct")} className="inline-flex items-center gap-1 hover:text-slate-900">
                    Graduate % <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 font-semibold">
                  <button type="button" onClick={() => toggleSort("avgSem1Grade")} className="inline-flex items-center gap-1 hover:text-slate-900">
                    Sem 1 Grade <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 font-semibold">
                  <button type="button" onClick={() => toggleSort("avgApprovalRatio")} className="inline-flex items-center gap-1 hover:text-slate-900">
                    Approval Ratio <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="w-44 py-3 pl-3 font-semibold">Outcome Composition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCourses.map((c) => (
                <tr key={c.courseCode} className="hover:bg-slate-50/80">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-slate-900">{c.courseName}</div>
                    <div className="font-mono text-[11px] text-slate-400">Code {c.courseCode}</div>
                  </td>
                  <td className="px-3 py-3 font-mono text-slate-700 tabular-nums">{c.totalStudents}</td>
                  <td className="px-3 py-3 font-mono font-semibold text-rose-700 tabular-nums">{c.dropoutPct}%</td>
                  <td className="px-3 py-3 font-mono font-semibold text-emerald-700 tabular-nums">{c.graduatePct}%</td>
                  <td className="px-3 py-3 font-mono text-slate-700 tabular-nums">{c.avgSem1Grade.toFixed(2)} / 20</td>
                  <td className="px-3 py-3 font-mono text-slate-700 tabular-nums">{(c.avgApprovalRatio * 100).toFixed(1)}%</td>
                  <td className="py-3 pl-3">
                    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="bg-rose-500" style={{ width: `${c.dropoutPct}%` }} title={`Dropout ${c.dropoutPct}%`} />
                      <div className="bg-amber-400" style={{ width: `${c.enrolledPct}%` }} title={`Enrolled ${c.enrolledPct}%`} />
                      <div className="bg-emerald-500" style={{ width: `${c.graduatePct}%` }} title={`Graduate ${c.graduatePct}%`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
