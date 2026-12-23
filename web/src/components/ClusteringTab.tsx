"use client";

import { useMemo, useState } from "react";
import { GitBranch, Layers } from "lucide-react";
import type { MiningResults, ScatterPoint } from "@/types/mining";

interface Props {
  data: MiningResults;
}

const CLUSTER_COLORS: Record<number, { fill: string; badge: string; border: string }> = {
  0: { fill: "#e11d48", badge: "bg-rose-50 text-rose-700 border-rose-200", border: "border-rose-200" },
  1: { fill: "#d97706", badge: "bg-amber-50 text-amber-700 border-amber-200", border: "border-amber-200" },
  2: { fill: "#059669", badge: "bg-emerald-50 text-emerald-700 border-emerald-200", border: "border-emerald-200" },
};

export function ClusteringTab({ data }: Props) {
  const [selectedCluster, setSelectedCluster] = useState<number | "ALL">("ALL");
  const [outcomeFilter, setOutcomeFilter] = useState<string>("ALL");
  const [hoveredPoint, setHoveredPoint] = useState<ScatterPoint | null>(null);

  const { clustering } = data;

  const filteredPoints = useMemo(() => {
    return clustering.scatterPoints.filter((pt) => {
      if (selectedCluster !== "ALL" && pt.cluster !== selectedCluster) return false;
      if (outcomeFilter !== "ALL" && pt.target !== outcomeFilter) return false;
      return true;
    });
  }, [clustering.scatterPoints, selectedCluster, outcomeFilter]);

  // Compute SVG bounds for PCA scatter
  const bounds = useMemo(() => {
    const xs = clustering.scatterPoints.map((p) => p.x);
    const ys = clustering.scatterPoints.map((p) => p.y);
    return {
      minX: Math.min(...xs) - 0.3,
      maxX: Math.max(...xs) + 0.3,
      minY: Math.min(...ys) - 0.3,
      maxY: Math.max(...ys) + 0.3,
    };
  }, [clustering.scatterPoints]);

  // Compute SVG bounds for Elbow chart
  const elbow = clustering.elbowCurve;
  const maxInertia = Math.max(...elbow.map((e) => e.inertia));
  const minInertia = Math.min(...elbow.map((e) => e.inertia));
  const maxSil = Math.max(...elbow.map((e) => e.silhouette));
  const minSil = Math.min(...elbow.map((e) => e.silhouette));

  // Dendrogram bounds
  const dendroMaxY = Math.max(
    1,
    ...clustering.dendrogram.dcoord.flatMap((row) => row)
  );
  const dendroMaxX = Math.max(
    10,
    ...clustering.dendrogram.icoord.flatMap((row) => row)
  );

  return (
    <div className="space-y-6">
      {/* Top 3 Behavioral Cluster Persona Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {clustering.profiles.map((prof) => {
          const style = CLUSTER_COLORS[prof.clusterId] ?? CLUSTER_COLORS[1];
          return (
            <div
              key={prof.clusterId}
              className={`rounded-xl border bg-white p-5 shadow-xs ${style.border}`}
            >
              <div className="flex items-center justify-between">
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${style.badge}`}>
                  Cluster {prof.clusterId}
                </span>
                <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                  {prof.count} students ({prof.sharePct}%)
                </span>
              </div>
              <h3 className="mt-2.5 text-base font-bold text-slate-900">{prof.name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{prof.description}</p>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center text-xs">
                <div>
                  <div className="text-[10px] text-slate-500">Dropout</div>
                  <div className="font-mono font-bold text-rose-700">{prof.dropoutRatePct}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Enrolled</div>
                  <div className="font-mono font-bold text-amber-700">{prof.enrolledRatePct}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Graduate</div>
                  <div className="font-mono font-bold text-emerald-700">{prof.graduateRatePct}%</div>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Mean Semester Grade</span>
                  <span className="font-mono font-semibold text-slate-900">{prof.avgGrade} / 20</span>
                </div>
                <div className="flex justify-between">
                  <span>Sem 1 / Sem 2 Approval</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {(prof.avgSem1Approval * 100).toFixed(0)}% / {(prof.avgSem2Approval * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Tuition Up-To-Date / Debtor</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {prof.tuitionUpToDatePct}% / {prof.debtorPct}%
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive PCA Scatter Plot + Elbow/Silhouette Dual Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                2D PCA Behavioral Cluster Projection (n={filteredPoints.length})
              </h3>
              <p className="text-xs text-slate-500">
                PC1 ({(clustering.pcaExplainedVariance[0] * 100).toFixed(1)}% var) vs PC2 ({(clustering.pcaExplainedVariance[1] * 100).toFixed(1)}% var) — hover points to inspect records
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={String(selectedCluster)}
                onChange={(e) =>
                  setSelectedCluster(e.target.value === "ALL" ? "ALL" : Number(e.target.value))
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="ALL">All Clusters</option>
                {clustering.profiles.map((p) => (
                  <option key={p.clusterId} value={p.clusterId}>
                    Cluster {p.clusterId}: {p.name}
                  </option>
                ))}
              </select>
              <select
                value={outcomeFilter}
                onChange={(e) => setOutcomeFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="ALL">All Outcomes</option>
                <option value="Dropout">Dropout Only</option>
                <option value="Enrolled">Enrolled Only</option>
                <option value="Graduate">Graduate Only</option>
              </select>
            </div>
          </div>

          <div className="relative mt-4 rounded-lg border border-slate-100 bg-slate-50/50 p-2">
            <svg viewBox="0 0 600 340" className="h-auto w-full">
              {/* Grid lines */}
              {[0.25, 0.5, 0.75].map((t) => (
                <g key={t}>
                  <line
                    x1={40}
                    x2={580}
                    y1={20 + t * 290}
                    y2={20 + t * 290}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <line
                    y1={20}
                    y2={310}
                    x1={40 + t * 540}
                    x2={40 + t * 540}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                </g>
              ))}
              {filteredPoints.map((pt) => {
                const cx = 40 + ((pt.x - bounds.minX) / (bounds.maxX - bounds.minX)) * 540;
                const cy = 310 - ((pt.y - bounds.minY) / (bounds.maxY - bounds.minY)) * 290;
                const color = CLUSTER_COLORS[pt.cluster]?.fill ?? "#64748b";
                const active = hoveredPoint?.id === pt.id;
                return (
                  <circle
                    key={pt.id}
                    cx={cx}
                    cy={cy}
                    r={active ? 6.5 : 3.4}
                    fill={color}
                    fillOpacity={active ? 1 : 0.68}
                    stroke={active ? "#0f172a" : "#ffffff"}
                    strokeWidth={active ? 1.5 : 0.5}
                    className="cursor-pointer transition-all"
                    onMouseEnter={() => setHoveredPoint(pt)}
                  />
                );
              })}
              <text x="300" y="334" textAnchor="middle" className="fill-slate-500 text-[11px]">
                Principal Component 1 (Academic Engagement & Approval)
              </text>
            </svg>

            {hoveredPoint ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs shadow-xs">
                <div className="font-semibold text-slate-900">
                  Student #{hoveredPoint.id} &middot; {hoveredPoint.clusterName}
                </div>
                <div className="flex flex-wrap gap-3 font-mono text-[11px] text-slate-600">
                  <span>Outcome: {hoveredPoint.target}</span>
                  <span>Sem1/2: {hoveredPoint.sem1Grade}/{hoveredPoint.sem2Grade}</span>
                  <span>Approval: {(hoveredPoint.approvalRatio * 100).toFixed(0)}%</span>
                  <span>Age: {hoveredPoint.age}</span>
                  <span>Tuition: {hoveredPoint.tuitionUpToDate ? "OK" : "Overdue"}</span>
                </div>
              </div>
            ) : (
              <div className="mt-2 px-2 text-[11px] text-slate-400">
                Hover over any student point above to inspect their semester grades, approval ratio, and financial status.
              </div>
            )}
          </div>
        </div>

        {/* Elbow & Silhouette Evaluation Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">Elbow Inertia & Silhouette Curve (k=2..8)</h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Validates cluster separation and compactness across K-Means vs. Hierarchical Ward clustering
          </p>

          <svg viewBox="0 0 420 220" className="mt-4 h-auto w-full">
            {[0, 0.5, 1].map((t) => (
              <line
                key={t}
                x1={45}
                x2={380}
                y1={20 + t * 165}
                y2={20 + t * 165}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
              />
            ))}
            {/* Inertia line (Indigo) */}
            <polyline
              fill="none"
              stroke="#4f46e5"
              strokeWidth="2.5"
              points={elbow
                .map((e, i) => {
                  const x = 55 + (i / (elbow.length - 1)) * 315;
                  const y =
                    185 -
                    ((e.inertia - minInertia) / Math.max(1, maxInertia - minInertia)) * 155;
                  return `${x},${y}`;
                })
                .join(" ")}
            />
            {/* Silhouette line (Emerald) */}
            <polyline
              fill="none"
              stroke="#059669"
              strokeWidth="2.5"
              points={elbow
                .map((e, i) => {
                  const x = 55 + (i / (elbow.length - 1)) * 315;
                  const y =
                    185 -
                    ((e.silhouette - minSil) / Math.max(0.01, maxSil - minSil)) * 155;
                  return `${x},${y}`;
                })
                .join(" ")}
            />
            {elbow.map((e, i) => {
              const x = 55 + (i / (elbow.length - 1)) * 315;
              const yi =
                185 -
                ((e.inertia - minInertia) / Math.max(1, maxInertia - minInertia)) * 155;
              const ys =
                185 -
                ((e.silhouette - minSil) / Math.max(0.01, maxSil - minSil)) * 155;
              return (
                <g key={e.k}>
                  <circle cx={x} cy={yi} r={e.k === 3 ? 5 : 3.5} fill="#4f46e5" />
                  <circle cx={x} cy={ys} r={e.k === 3 ? 5 : 3.5} fill="#059669" />
                  <text x={x} y={206} textAnchor="middle" className="fill-slate-600 font-mono text-[11px]">
                    k={e.k}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="mt-2 flex items-center justify-center gap-6 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-indigo-700">
              <span className="h-2 w-4 rounded bg-indigo-600" /> Inertia (WCSS)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <span className="h-2 w-4 rounded bg-emerald-600" /> Silhouette Score
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left font-mono text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1.5">k</th>
                  <th className="py-1.5">Inertia</th>
                  <th className="py-1.5">Silhouette</th>
                  <th className="py-1.5">Calinski-H</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {elbow.map((row) => (
                  <tr key={row.k} className={row.k === 3 ? "bg-indigo-50/70 font-bold" : ""}>
                    <td className="py-1.5">{row.k}</td>
                    <td className="py-1.5">{row.inertia.toLocaleString()}</td>
                    <td className="py-1.5">{row.silhouette.toFixed(4)}</td>
                    <td className="py-1.5">{row.calinskiHarabasz.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Ward Hierarchical Dendrogram */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-indigo-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Hierarchical Clustering Dendrogram (Ward Linkage)
              </h3>
              <p className="text-xs text-slate-500">
                Agglomerative merge hierarchy across 36 behavioral student prototypes; Ward Silhouette ={" "}
                <span className="font-mono font-semibold text-slate-800">
                  {clustering.hierarchicalSilhouette.toFixed(4)}
                </span>{" "}
                vs. K-Means Silhouette ={" "}
                <span className="font-mono font-semibold text-slate-800">
                  {clustering.kmeansSilhouette.toFixed(4)}
                </span>
              </p>
            </div>
          </div>
        </div>

        <svg viewBox="0 0 800 220" className="mt-4 h-auto w-full rounded-lg border border-slate-100 bg-slate-50/40">
          {clustering.dendrogram.icoord.map((xs, idx) => {
            const ys = clustering.dendrogram.dcoord[idx];
            const mapX = (val: number) => 30 + (val / dendroMaxX) * 740;
            const mapY = (val: number) => 195 - (val / dendroMaxY) * 170;
            const pathD = `M ${mapX(xs[0])} ${mapY(ys[0])} L ${mapX(xs[1])} ${mapY(ys[1])} L ${mapX(xs[2])} ${mapY(ys[2])} L ${mapX(xs[3])} ${mapY(ys[3])}`;
            const isTopMerge = Math.max(...ys) > dendroMaxY * 0.45;
            return (
              <path
                key={idx}
                d={pathD}
                fill="none"
                stroke={isTopMerge ? "#4f46e5" : "#64748b"}
                strokeWidth={isTopMerge ? 2 : 1.3}
              />
            );
          })}
          <line
            x1={25}
            x2={775}
            y1={195 - 0.48 * 170}
            y2={195 - 0.48 * 170}
            stroke="#e11d48"
            strokeDasharray="5 4"
            strokeWidth="1.2"
          />
          <text x={35} y={195 - 0.48 * 170 - 6} className="fill-rose-600 font-mono text-[10px] font-semibold">
            3-Cluster Ward Cut Threshold
          </text>
        </svg>
      </div>
    </div>
  );
}
