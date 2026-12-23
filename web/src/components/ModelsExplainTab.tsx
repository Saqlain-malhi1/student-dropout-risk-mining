"use client";

import { useState } from "react";
import { Award, BarChart3, Grid, Network } from "lucide-react";
import type { MiningResults, ModelBenchmark } from "@/types/mining";

interface Props {
  data: MiningResults;
}

const MODEL_COLORS: Record<string, string> = {
  "Decision Tree": "#d97706",
  KNN: "#64748b",
  "Random Forest": "#059669",
  XGBoost: "#4f46e5",
};

export function ModelsExplainTab({ data }: Props) {
  const { benchmarks, classNames, featureImportance, humanDecisionRules } = data.classification;
  const [activeModelName, setActiveModelName] = useState<string>(benchmarks[3]?.model ?? "XGBoost");

  const activeModel: ModelBenchmark =
    benchmarks.find((b) => b.model === activeModelName) ?? benchmarks[0];

  const maxShap = Math.max(0.05, ...featureImportance.slice(0, 15).map((f) => f.dropoutShap));

  return (
    <div className="space-y-6">
      {/* Classifier Benchmark Comparison Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-indigo-600" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              5-Fold Stratified Cross-Validation Benchmark (With Fold-Isolated SMOTE)
            </h2>
            <p className="text-xs text-slate-500">
              Comparing Decision Tree, KNN, Random Forest, and XGBoost across Macro F1, Dropout Recall, and Multi-Class ROC-AUC
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-3 pr-4 font-semibold">Classifier</th>
                <th className="px-3 py-3 font-semibold">Accuracy</th>
                <th className="px-3 py-3 font-semibold">Macro F1</th>
                <th className="px-3 py-3 font-semibold">Dropout Recall</th>
                <th className="px-3 py-3 font-semibold">Dropout Precision</th>
                <th className="px-3 py-3 font-semibold">Macro ROC-AUC</th>
                <th className="px-3 py-3 font-semibold">Dropout AUC</th>
                <th className="py-3 pl-3 font-semibold">Fold Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {benchmarks.map((b) => {
                const isSelected = b.model === activeModel.model;
                return (
                  <tr
                    key={b.model}
                    onClick={() => setActiveModelName(b.model)}
                    className={`cursor-pointer transition ${
                      isSelected ? "bg-indigo-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="py-3 pr-4 font-sans font-semibold text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: MODEL_COLORS[b.model] ?? "#4f46e5" }}
                        />
                        {b.model}
                      </span>
                    </td>
                    <td className="px-3 py-3 tabular-nums">{(b.accuracy * 100).toFixed(2)}%</td>
                    <td className="px-3 py-3 font-bold text-indigo-700 tabular-nums">
                      {(b.macroF1 * 100).toFixed(2)}%
                    </td>
                    <td className="px-3 py-3 font-bold text-rose-700 tabular-nums">
                      {(b.dropoutRecall * 100).toFixed(2)}%
                    </td>
                    <td className="px-3 py-3 tabular-nums">{(b.dropoutPrecision * 100).toFixed(2)}%</td>
                    <td className="px-3 py-3 font-bold text-emerald-700 tabular-nums">
                      {b.macroRocAuc.toFixed(4)}
                    </td>
                    <td className="px-3 py-3 tabular-nums">{b.dropoutRocAuc.toFixed(4)}</td>
                    <td className="py-3 pl-3 text-slate-500 tabular-nums">{b.avgFoldTimeSec}s</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ROC Curve Overlay + Confusion Matrix Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Dropout-vs-Rest ROC Curve Comparison
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Out-of-fold threshold-independent separability across all 4 classifiers
          </p>

          <svg viewBox="0 0 420 300" className="mt-4 h-auto w-full rounded-lg border border-slate-100 bg-slate-50/50">
            {[0.2, 0.4, 0.6, 0.8].map((t) => (
              <g key={t}>
                <line
                  x1={50}
                  x2={395}
                  y1={260 - t * 230}
                  y2={260 - t * 230}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <line
                  y1={30}
                  y2={260}
                  x1={50 + t * 345}
                  x2={50 + t * 345}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
              </g>
            ))}
            {/* Diagonal Random Baseline */}
            <line x1={50} y1={260} x2={395} y2={30} stroke="#94a3b8" strokeDasharray="5 4" strokeWidth="1.2" />
            {benchmarks.map((b) => (
              <polyline
                key={b.model}
                fill="none"
                stroke={MODEL_COLORS[b.model] ?? "#4f46e5"}
                strokeWidth={b.model === activeModel.model ? 3 : 1.8}
                strokeOpacity={b.model === activeModel.model ? 1 : 0.65}
                points={b.dropoutRocCurve
                  .map((pt) => `${50 + pt.fpr * 345},${260 - pt.tpr * 230}`)
                  .join(" ")}
              />
            ))}
            <text x="222" y="286" textAnchor="middle" className="fill-slate-500 text-[11px]">
              False Positive Rate (1 - Specificity)
            </text>
            <text
              x="18"
              y="145"
              textAnchor="middle"
              transform="rotate(-90 18 145)"
              className="fill-slate-500 text-[11px]"
            >
              True Positive Rate (Dropout Recall)
            </text>
          </svg>

          <div className="mt-3 flex flex-wrap justify-center gap-4 text-xs">
            {benchmarks.map((b) => (
              <button
                key={b.model}
                type="button"
                onClick={() => setActiveModelName(b.model)}
                className={`inline-flex items-center gap-1.5 rounded px-2 py-1 font-medium ${
                  b.model === activeModel.model ? "bg-slate-100 text-slate-900" : "text-slate-600"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: MODEL_COLORS[b.model] ?? "#4f46e5" }}
                />
                {b.model} ({b.dropoutRocAuc.toFixed(3)})
              </button>
            ))}
          </div>
        </div>

        {/* Confusion Matrix */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <Grid className="h-4 w-4 text-indigo-600" />
              <h3 className="text-base font-semibold text-slate-900">
                Confusion Matrix — {activeModel.model}
              </h3>
            </div>
            <select
              value={activeModel.model}
              onChange={(e) => setActiveModelName(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
            >
              {benchmarks.map((b) => (
                <option key={b.model} value={b.model}>
                  {b.model}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Rows = Actual Outcome | Columns = Predicted Outcome (all 4,424 OOF predictions)
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-separate border-spacing-1.5 text-center text-xs">
              <thead>
                <tr>
                  <th className="p-2 text-left text-[11px] font-semibold text-slate-400">Actual \ Pred</th>
                  {classNames.map((cn) => (
                    <th key={cn} className="p-2 text-[11px] font-semibold text-slate-700">
                      {cn}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeModel.confusionMatrix.map((row, rIdx) => {
                  const rowSum = row.reduce((a, b) => a + b, 0) || 1;
                  return (
                    <tr key={classNames[rIdx]}>
                      <td className="p-2 text-left font-semibold text-slate-700">{classNames[rIdx]}</td>
                      {row.map((val, cIdx) => {
                        const pct = val / rowSum;
                        const isDiag = rIdx === cIdx;
                        return (
                          <td
                            key={cIdx}
                            className={`rounded-lg border p-3 font-mono ${
                              isDiag
                                ? "border-indigo-300 bg-indigo-50 text-indigo-950"
                                : "border-slate-200 bg-slate-50 text-slate-700"
                            }`}
                          >
                            <div className="text-sm font-bold tabular-nums">{val}</div>
                            <div className="text-[10px] text-slate-500 tabular-nums">
                              {(pct * 100).toFixed(1)}%
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {activeModel.perClassMetrics.map((pcm) => (
              <div key={pcm.className} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs">
                <div className="font-semibold text-slate-900">{pcm.className}</div>
                <div className="mt-1 space-y-0.5 font-mono text-[11px] text-slate-600">
                  <div>Prec: {(pcm.precision * 100).toFixed(1)}%</div>
                  <div>Rec: {(pcm.recall * 100).toFixed(1)}%</div>
                  <div>F1: {(pcm.f1 * 100).toFixed(1)}%</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* TreeSHAP Feature Importance + Human-Readable Decision Rules */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <h3 className="text-base font-semibold text-slate-900">
            Global TreeSHAP Dropout Risk Drivers (Top 15 Features)
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Mean |SHAP| magnitude on the Dropout class alongside directional feature correlation
          </p>
          <div className="mt-4 space-y-2.5">
            {featureImportance.slice(0, 15).map((fi) => {
              const increasesRisk = fi.dropoutDirectionCorr >= 0;
              return (
                <div key={fi.feature} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-800">{fi.feature}</span>
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          increasesRisk ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {increasesRisk ? "Higher = More Risk" : "Higher = Protective"}
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {fi.dropoutShap.toFixed(4)}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${increasesRisk ? "bg-rose-500" : "bg-indigo-600"}`}
                      style={{ width: `${(fi.dropoutShap / maxShap) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Extracted Decision Tree Early-Warning Rules
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Human-readable decision paths distilled from the unscaled CART Decision Tree (depth 4)
          </p>
          <div className="mt-4 max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
            {humanDecisionRules.map((rule, idx) => (
              <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      rule.prediction === "Dropout"
                        ? "bg-rose-100 text-rose-800"
                        : rule.prediction === "Enrolled"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    PREDICT: {rule.prediction}
                  </span>
                  <span className="font-mono text-[11px] text-slate-600">
                    {(rule.confidence * 100).toFixed(1)}% conf (n={rule.samples})
                  </span>
                </div>
                <div className="mt-2 font-mono text-[11px] leading-relaxed text-slate-700">
                  IF {rule.conditions.join(" AND ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
