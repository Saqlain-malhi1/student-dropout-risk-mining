"use client";

import { useMemo, useState } from "react";
import { Filter, GitMerge, Search } from "lucide-react";
import type { AssociationRuleItem, MiningResults } from "@/types/mining";

interface Props {
  data: MiningResults;
}

export function RulesTab({ data }: Props) {
  const [targetFilter, setTargetFilter] = useState<string>("ALL");
  const [minConfidence, setMinConfidence] = useState<number>(0.6);
  const [minLift, setMinLift] = useState<number>(1.3);
  const [keyword, setKeyword] = useState("");
  const [selectedRule, setSelectedRule] = useState<AssociationRuleItem | null>(
    data.associationRules.rules[0] ?? null
  );

  const { benchmark, rules } = data.associationRules;

  const filteredRules = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return rules.filter((r) => {
      if (targetFilter !== "ALL" && r.consequent !== targetFilter) return false;
      if (r.confidence < minConfidence) return false;
      if (r.lift < minLift) return false;
      if (q && !r.antecedents.some((a) => a.toLowerCase().includes(q)) && !r.consequent.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rules, targetFilter, minConfidence, minLift, keyword]);

  const maxSupport = Math.max(0.1, ...rules.map((r) => r.support));

  return (
    <div className="space-y-6">
      {/* Apriori vs FP-Growth Benchmark Banner */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Frequent Itemsets</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {benchmark.aprioriItemsets.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">Min support {(benchmark.minSupport * 100).toFixed(0)}%</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Rules Extracted</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {benchmark.totalRulesFound.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">Top {benchmark.outcomeRulesExported} high-lift outcome rules</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Apriori Runtime</div>
          <div className="mt-1 font-mono text-2xl font-bold text-indigo-700 tabular-nums">
            {benchmark.aprioriRuntimeMs} ms
          </div>
          <div className="mt-1 text-xs text-slate-500">Candidate-generation scan</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">FP-Growth Runtime</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {benchmark.fpGrowthRuntimeMs} ms
          </div>
          <div className="mt-1 text-xs text-slate-500">FP-Tree pattern mining</div>
        </div>
      </div>

      {/* Rule Filter Bar + Support/Confidence/Lift Bubble Plot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">Filter Mined Early-Warning Rules</h3>
          </div>

          <div className="mt-4 space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Search item (e.g. Tuition, Sem1_Grade, Debtor)..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-700">Target Consequent</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {["ALL", "Outcome=Dropout", "Outcome=Graduate", "Outcome=Enrolled"].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTargetFilter(t)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      targetFilter === t
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {t === "ALL" ? "All Targets" : t.replace("Outcome=", "")}
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-xs text-slate-700">
              <span className="flex justify-between font-semibold">
                <span>Minimum Confidence</span>
                <span className="font-mono text-indigo-700">{(minConfidence * 100).toFixed(0)}%</span>
              </span>
              <input
                type="range"
                min={0.55}
                max={0.98}
                step={0.01}
                value={minConfidence}
                onChange={(e) => setMinConfidence(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>

            <label className="block text-xs text-slate-700">
              <span className="flex justify-between font-semibold">
                <span>Minimum Lift</span>
                <span className="font-mono text-indigo-700">{minLift.toFixed(2)}x</span>
              </span>
              <input
                type="range"
                min={1.2}
                max={3.1}
                step={0.05}
                value={minLift}
                onChange={(e) => setMinLift(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>
          </div>

          {selectedRule ? (
            <div className="mt-5 rounded-lg border border-indigo-200 bg-indigo-50/50 p-4">
              <div className="font-mono text-[11px] font-bold text-indigo-700 uppercase">
                Selected Rule Details
              </div>
              <div className="mt-1.5 text-xs font-semibold text-slate-900">
                IF {selectedRule.antecedents.join(" AND ")} &rarr; {selectedRule.consequent}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono text-[11px] text-slate-700">
                <div>Support: {(selectedRule.support * 100).toFixed(2)}%</div>
                <div>Confidence: {(selectedRule.confidence * 100).toFixed(2)}%</div>
                <div>Lift: {selectedRule.lift}x</div>
                <div>Conviction: {selectedRule.conviction}</div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Support vs Confidence Scatter Plot */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Rule Significance Map (Support vs. Confidence, sized by Lift)
              </h3>
              <p className="text-xs text-slate-500">
                Showing {filteredRules.length} filtered rules — click any bubble to inspect its IF-THEN pattern
              </p>
            </div>
          </div>

          <svg viewBox="0 0 560 280" className="mt-4 h-auto w-full rounded-lg border border-slate-100 bg-slate-50/50">
            {[0.6, 0.7, 0.8, 0.9, 1.0].map((confTick) => {
              const y = 240 - ((confTick - 0.52) / 0.5) * 210;
              return (
                <g key={confTick}>
                  <line x1={50} x2={535} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <text x={42} y={y + 3} textAnchor="end" className="fill-slate-500 font-mono text-[10px]">
                    {(confTick * 100).toFixed(0)}%
                  </text>
                </g>
              );
            })}
            {filteredRules.map((r) => {
              const cx = 55 + (r.support / maxSupport) * 465;
              const cy = 240 - ((r.confidence - 0.52) / 0.5) * 210;
              const radius = Math.min(13, Math.max(4, r.lift * 3.5));
              const fill =
                r.consequent === "Outcome=Dropout"
                  ? "#e11d48"
                  : r.consequent === "Outcome=Graduate"
                  ? "#059669"
                  : "#d97706";
              const isSel = selectedRule?.id === r.id;
              return (
                <circle
                  key={r.id}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill={fill}
                  fillOpacity={isSel ? 0.95 : 0.65}
                  stroke={isSel ? "#0f172a" : "#ffffff"}
                  strokeWidth={isSel ? 2 : 0.8}
                  className="cursor-pointer transition-all"
                  onClick={() => setSelectedRule(r)}
                />
              );
            })}
            <text x="295" y="268" textAnchor="middle" className="fill-slate-500 text-[11px]">
              Rule Support (Share of 4,424 Students)
            </text>
          </svg>
        </div>
      </div>

      {/* IF-THEN Rules Cards Grid */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <GitMerge className="h-4 w-4 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Interpretable IF-THEN Rules ({filteredRules.length})
          </h3>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredRules.map((rule) => {
            const isDropout = rule.consequent === "Outcome=Dropout";
            return (
              <button
                key={rule.id}
                type="button"
                onClick={() => setSelectedRule(rule)}
                className={`rounded-xl border p-4 text-left transition ${
                  selectedRule?.id === rule.id
                    ? "border-indigo-400 bg-indigo-50/40 shadow-xs"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {rule.antecedents.map((ant) => (
                      <span
                        key={ant}
                        className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-800"
                      >
                        {ant}
                      </span>
                    ))}
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      isDropout
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : "border-emerald-200 bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {rule.consequent.replace("Outcome=", "THEN ")}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-4 border-t border-slate-100 pt-2.5 font-mono text-[11px] text-slate-600">
                  <span>
                    Support: <strong className="text-slate-900">{(rule.support * 100).toFixed(1)}%</strong>
                  </span>
                  <span>
                    Confidence: <strong className="text-slate-900">{(rule.confidence * 100).toFixed(1)}%</strong>
                  </span>
                  <span>
                    Lift: <strong className="text-indigo-700">{rule.lift}x</strong>
                  </span>
                  <span>
                    Conviction: <strong className="text-slate-900">{rule.conviction}</strong>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
