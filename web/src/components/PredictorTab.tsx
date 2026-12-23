"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Sliders,
  Sparkles,
  UserCheck,
} from "lucide-react";
import type { MiningResults } from "@/types/mining";

interface Props {
  data: MiningResults;
}

interface FormState {
  applicationOrder: number;
  daytimeAttendance: number;
  prevQualGrade: number;
  admissionGrade: number;
  displaced: number;
  specialNeeds: number;
  debtor: number;
  tuitionUpToDate: number;
  gender: number;
  scholarshipHolder: number;
  ageAtEnrollment: number;
  international: number;
  sem1Credited: number;
  sem1Enrolled: number;
  sem1Evaluations: number;
  sem1Approved: number;
  sem1Grade: number;
  sem1WithoutEval: number;
  sem2Credited: number;
  sem2Enrolled: number;
  sem2Evaluations: number;
  sem2Approved: number;
  sem2Grade: number;
  sem2WithoutEval: number;
  unemploymentRate: number;
  inflationRate: number;
  gdp: number;
}

interface PredictionResult {
  predictedOutcome: string;
  riskTier: "Critical Risk" | "Elevated Watch" | "Low Risk";
  dropoutProbability: number;
  probabilities: Array<{ label: string; probability: number }>;
  cluster: {
    clusterId: number;
    clusterName: string;
    distances: Array<{ clusterId: number; clusterName: string; distance: number }>;
  };
  derivedMetrics: {
    sem1ApprovalRatio: number;
    sem2ApprovalRatio: number;
    overallApprovalRatio: number;
    gradeTrend: number;
    meanGrade: number;
    financialRiskIndex: number;
  };
  drivers: Array<{
    feature: string;
    rawValue: number;
    impact: number;
    absImpact: number;
    direction: string;
  }>;
  matchedRules: Array<{
    id: string;
    antecedents: string[];
    consequent: string;
    confidence: number;
    lift: number;
  }>;
  recommendations: string[];
}

interface BatchScoredRow {
  id: string;
  predictedOutcome: string;
  riskTier: string;
  dropoutProbability: number;
  cluster: { clusterName: string };
}

const DEFAULT_FORM: FormState = {
  applicationOrder: 1,
  daytimeAttendance: 1,
  prevQualGrade: 132,
  admissionGrade: 126.5,
  displaced: 1,
  specialNeeds: 0,
  debtor: 0,
  tuitionUpToDate: 1,
  gender: 0,
  scholarshipHolder: 0,
  ageAtEnrollment: 20,
  international: 0,
  sem1Credited: 0,
  sem1Enrolled: 6,
  sem1Evaluations: 7,
  sem1Approved: 5,
  sem1Grade: 12.6,
  sem1WithoutEval: 0,
  sem2Credited: 0,
  sem2Enrolled: 6,
  sem2Evaluations: 7,
  sem2Approved: 5,
  sem2Grade: 12.9,
  sem2WithoutEval: 0,
  unemploymentRate: 10.8,
  inflationRate: 1.4,
  gdp: 1.74,
};

const SAMPLE_COHORT_CSV = `id,sem1Enrolled,sem1Approved,sem1Grade,sem2Enrolled,sem2Approved,sem2Grade,tuitionUpToDate,debtor,scholarshipHolder,ageAtEnrollment,admissionGrade
STU-1001,6,1,9.5,6,0,0.0,0,1,0,26,115.0
STU-1002,6,6,14.8,6,6,15.2,1,0,1,19,142.0
STU-1003,6,4,11.8,6,3,10.5,1,0,0,22,124.0
STU-1004,5,0,0.0,5,0,0.0,0,1,0,31,118.5
STU-1005,7,7,15.4,7,7,15.8,1,0,1,18,151.0
STU-1006,6,3,10.9,6,2,9.8,0,0,0,24,121.0`;

export function PredictorTab({ data }: Props) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [loadedTruth, setLoadedTruth] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);

  // Batch CSV scorer state
  const [csvInput, setCsvInput] = useState(SAMPLE_COHORT_CSV);
  const [batchResults, setBatchResults] = useState<BatchScoredRow[]>([]);
  const [batchLoading, setBatchLoading] = useState(false);

  const runPrediction = async (payload: FormState) => {
    setLoading(true);
    try {
      const resp = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (resp.ok) {
        const json = await resp.json();
        setResult(json.result);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runPrediction(DEFAULT_FORM);
  }, []);

  const updateField = (key: keyof FormState, val: number) => {
    const next = { ...form, [key]: val };
    setForm(next);
    setLoadedTruth(null);
    void runPrediction(next);
  };

  const loadSampleStudent = (idx: number) => {
    const s = data.classification.sampleStudents[idx];
    if (!s) return;
    const f = s.features as Record<string, number>;
    const mapped: FormState = {
      applicationOrder: f["Application order"] ?? 1,
      daytimeAttendance: f["Daytime/evening attendance"] ?? 1,
      prevQualGrade: f["Previous qualification (grade)"] ?? 130,
      admissionGrade: f["Admission grade"] ?? 125,
      displaced: f["Displaced"] ?? 0,
      specialNeeds: f["Educational special needs"] ?? 0,
      debtor: f["Debtor"] ?? 0,
      tuitionUpToDate: f["Tuition fees up to date"] ?? 1,
      gender: f["Gender"] ?? 0,
      scholarshipHolder: f["Scholarship holder"] ?? 0,
      ageAtEnrollment: f["Age at enrollment"] ?? 20,
      international: f["International"] ?? 0,
      sem1Credited: f["Curricular units 1st sem (credited)"] ?? 0,
      sem1Enrolled: f["Curricular units 1st sem (enrolled)"] ?? 6,
      sem1Evaluations: f["Curricular units 1st sem (evaluations)"] ?? 6,
      sem1Approved: f["Curricular units 1st sem (approved)"] ?? 5,
      sem1Grade: f["Curricular units 1st sem (grade)"] ?? 12,
      sem1WithoutEval: f["Curricular units 1st sem (without evaluations)"] ?? 0,
      sem2Credited: f["Curricular units 2nd sem (credited)"] ?? 0,
      sem2Enrolled: f["Curricular units 2nd sem (enrolled)"] ?? 6,
      sem2Evaluations: f["Curricular units 2nd sem (evaluations)"] ?? 6,
      sem2Approved: f["Curricular units 2nd sem (approved)"] ?? 5,
      sem2Grade: f["Curricular units 2nd sem (grade)"] ?? 12,
      sem2WithoutEval: f["Curricular units 2nd sem (without evaluations)"] ?? 0,
      unemploymentRate: f["Unemployment rate"] ?? 10.8,
      inflationRate: f["Inflation rate"] ?? 1.4,
      gdp: f["GDP"] ?? 1.74,
    };
    setForm(mapped);
    setLoadedTruth(s.actualOutcome);
    void runPrediction(mapped);
  };

  const handleBatchScore = async () => {
    const lines = csvInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return;
    const headers = lines[0].split(",").map((h) => h.trim());
    const students = lines.slice(1).map((line) => {
      const cells = line.split(",").map((c) => c.trim());
      const obj: Record<string, unknown> = {};
      headers.forEach((h, i) => {
        const val = cells[i] ?? "";
        const num = Number(val);
        obj[h] = h === "id" || Number.isNaN(num) ? val : num;
      });
      return obj;
    });

    setBatchLoading(true);
    try {
      const resp = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ students }),
      });
      if (resp.ok) {
        const json = await resp.json();
        setBatchResults(json.results ?? []);
      }
    } finally {
      setBatchLoading(false);
    }
  };

  const exportBatchCsv = () => {
    if (batchResults.length === 0) return;
    const rows = [
      "id,predicted_outcome,risk_tier,dropout_probability,behavioral_cluster",
      ...batchResults.map(
        (r) =>
          `${r.id},${r.predictedOutcome},${r.riskTier},${r.dropoutProbability},"${r.cluster.clusterName}"`
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "scored-student-risk-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const tierStyle =
    result?.riskTier === "Critical Risk"
      ? "border-rose-200 bg-rose-50 text-rose-800"
      : result?.riskTier === "Elevated Watch"
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : "border-emerald-200 bg-emerald-50 text-emerald-800";

  return (
    <div className="space-y-6">
      {/* Real UCI Student Preset Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Load Real Held-Out UCI Student Profiles
            </h2>
            <p className="text-xs text-slate-500">
              Test live ensemble inference against actual labeled records from the 4,424-student corpus
            </p>
          </div>
          {loadedTruth ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800">
              <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
              Ground Truth Outcome: {loadedTruth}
            </span>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {data.classification.sampleStudents.slice(0, 12).map((s, idx) => {
            const badgeColor =
              s.actualOutcome === "Dropout"
                ? "border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100"
                : s.actualOutcome === "Enrolled"
                ? "border-amber-200 bg-amber-50/70 text-amber-700 hover:bg-amber-100"
                : "border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100";
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => loadSampleStudent(idx)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${badgeColor}`}
              >
                Record #{s.id} ({s.actualOutcome})
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Simulator Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Input Controls */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-indigo-600" />
              <h3 className="text-base font-semibold text-slate-900">Student Academic & Socioeconomic Profile</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setForm(DEFAULT_FORM);
                setLoadedTruth(null);
                void runPrediction(DEFAULT_FORM);
              }}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Reset Defaults
            </button>
          </div>

          {/* 1st & 2nd Semester Performance */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3.5 space-y-3">
              <div className="text-xs font-bold tracking-wide text-slate-700 uppercase">1st Semester Curriculars</div>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Units Enrolled</span>
                  <span className="font-mono font-semibold text-slate-900">{form.sem1Enrolled}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={14}
                  value={form.sem1Enrolled}
                  onChange={(e) => updateField("sem1Enrolled", Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Units Approved</span>
                  <span className="font-mono font-semibold text-slate-900">{form.sem1Approved}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={14}
                  value={form.sem1Approved}
                  onChange={(e) => updateField("sem1Approved", Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Mean Grade (0-20)</span>
                  <span className="font-mono font-semibold text-slate-900">{form.sem1Grade.toFixed(1)}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={0.2}
                  value={form.sem1Grade}
                  onChange={(e) => updateField("sem1Grade", Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Evaluations / Without Eval</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {form.sem1Evaluations} / {form.sem1WithoutEval}
                  </span>
                </span>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={form.sem1Evaluations}
                    onChange={(e) => updateField("sem1Evaluations", Number(e.target.value))}
                    className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={form.sem1WithoutEval}
                    onChange={(e) => updateField("sem1WithoutEval", Number(e.target.value))}
                    className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs"
                  />
                </div>
              </label>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3.5 space-y-3">
              <div className="text-xs font-bold tracking-wide text-slate-700 uppercase">2nd Semester Curriculars</div>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Units Enrolled</span>
                  <span className="font-mono font-semibold text-slate-900">{form.sem2Enrolled}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={14}
                  value={form.sem2Enrolled}
                  onChange={(e) => updateField("sem2Enrolled", Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Units Approved</span>
                  <span className="font-mono font-semibold text-slate-900">{form.sem2Approved}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={14}
                  value={form.sem2Approved}
                  onChange={(e) => updateField("sem2Approved", Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Mean Grade (0-20)</span>
                  <span className="font-mono font-semibold text-slate-900">{form.sem2Grade.toFixed(1)}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={0.2}
                  value={form.sem2Grade}
                  onChange={(e) => updateField("sem2Grade", Number(e.target.value))}
                  className="mt-1 w-full accent-indigo-600"
                />
              </label>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Evaluations / Without Eval</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {form.sem2Evaluations} / {form.sem2WithoutEval}
                  </span>
                </span>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={form.sem2Evaluations}
                    onChange={(e) => updateField("sem2Evaluations", Number(e.target.value))}
                    className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={form.sem2WithoutEval}
                    onChange={(e) => updateField("sem2WithoutEval", Number(e.target.value))}
                    className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs"
                  />
                </div>
              </label>
            </div>
          </div>

          {/* Financial & Demographic Controls */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="block text-xs text-slate-600">
              <span>Age at Enrollment</span>
              <input
                type="number"
                min={17}
                max={65}
                value={form.ageAtEnrollment}
                onChange={(e) => updateField("ageAtEnrollment", Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900"
              />
            </label>
            <label className="block text-xs text-slate-600">
              <span>Admission Grade</span>
              <input
                type="number"
                min={90}
                max={200}
                step={0.5}
                value={form.admissionGrade}
                onChange={(e) => updateField("admissionGrade", Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900"
              />
            </label>
            <label className="block text-xs text-slate-600">
              <span>Attendance Mode</span>
              <select
                value={form.daytimeAttendance}
                onChange={(e) => updateField("daytimeAttendance", Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-900"
              >
                <option value={1}>Daytime</option>
                <option value={0}>Evening</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { key: "tuitionUpToDate" as const, label: "Tuition Up-To-Date", activeGood: true },
              { key: "debtor" as const, label: "Debtor Account", activeGood: false },
              { key: "scholarshipHolder" as const, label: "Scholarship Holder", activeGood: true },
              { key: "displaced" as const, label: "Displaced Student", activeGood: true },
            ].map((toggle) => {
              const active = form[toggle.key] === 1;
              return (
                <button
                  key={toggle.key}
                  type="button"
                  onClick={() => updateField(toggle.key, active ? 0 : 1)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                    active
                      ? toggle.activeGood
                        ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                        : "border-rose-300 bg-rose-50 text-rose-800"
                      : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  <div>{toggle.label}</div>
                  <div className="mt-0.5 font-mono text-[11px]">{active ? "YES" : "NO"}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Live Prediction, Cluster & SHAP Attribution */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-indigo-600" />
              <h3 className="text-base font-semibold text-slate-900">Real-Time Risk Assessment & XAI</h3>
            </div>
            {loading ? (
              <span className="font-mono text-xs text-slate-400">Scoring...</span>
            ) : result ? (
              <span className={`rounded-full border px-3 py-0.5 text-xs font-bold ${tierStyle}`}>
                {result.riskTier}
              </span>
            ) : null}
          </div>

          {result ? (
            <>
              {/* Outcome Probabilities + Behavioral Cluster */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase">
                    Predicted Outcome
                  </div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">
                    {result.predictedOutcome}
                  </div>
                  <div className="mt-3 space-y-2">
                    {result.probabilities.map((p) => {
                      const barCls =
                        p.label === "Dropout"
                          ? "bg-rose-600"
                          : p.label === "Enrolled"
                          ? "bg-amber-500"
                          : "bg-emerald-600";
                      return (
                        <div key={p.label}>
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-slate-700">{p.label}</span>
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              {(p.probability * 100).toFixed(1)}%
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full transition-all ${barCls}`}
                              style={{ width: `${p.probability * 100}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase">
                    K-Means Behavioral Segment
                  </div>
                  <div className="mt-1 text-base font-bold text-indigo-900">
                    {result.cluster.clusterName}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded bg-white px-2.5 py-1.5 border border-slate-200/70">
                      <div className="text-[10px] text-slate-500">Overall Approval</div>
                      <div className="font-mono font-bold text-slate-900">
                        {(result.derivedMetrics.overallApprovalRatio * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div className="rounded bg-white px-2.5 py-1.5 border border-slate-200/70">
                      <div className="text-[10px] text-slate-500">Grade Trend</div>
                      <div
                        className={`font-mono font-bold ${
                          result.derivedMetrics.gradeTrend < 0 ? "text-rose-700" : "text-emerald-700"
                        }`}
                      >
                        {result.derivedMetrics.gradeTrend >= 0 ? "+" : ""}
                        {result.derivedMetrics.gradeTrend}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 space-y-1 text-[11px] text-slate-500">
                    {result.cluster.distances.map((d) => (
                      <div key={d.clusterId} className="flex justify-between font-mono">
                        <span className="truncate pr-2">{d.clusterName}</span>
                        <span>d={d.distance.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Feature Attribution Waterfall */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span>Top Risk & Protective Drivers (Live Attribution)</span>
                  <span className="font-mono text-[11px] text-slate-400">Impact magnitude</span>
                </div>
                <div className="mt-2.5 space-y-2">
                  {result.drivers.slice(0, 6).map((drv) => {
                    const isRisk = drv.impact >= 0;
                    const widthPct = Math.min(100, Math.max(8, drv.absImpact * 140));
                    return (
                      <div key={drv.feature} className="grid grid-cols-12 items-center gap-2 text-xs">
                        <div className="col-span-5 truncate font-medium text-slate-700" title={drv.feature}>
                          {drv.feature}
                        </div>
                        <div className="col-span-5 flex items-center">
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${isRisk ? "bg-rose-500" : "bg-emerald-500"}`}
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                        <div
                          className={`col-span-2 text-right font-mono text-[11px] font-semibold tabular-nums ${
                            isRisk ? "text-rose-700" : "text-emerald-700"
                          }`}
                        >
                          {isRisk ? "+" : "-"}
                          {drv.absImpact.toFixed(3)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Triggered Association Rules + Recommendations */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Matched Association Rules ({result.matchedRules.length})</span>
                  </div>
                  {result.matchedRules.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">
                      No high-lift outcome rules triggered by this profile.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {result.matchedRules.slice(0, 3).map((r) => (
                        <li key={r.id} className="rounded bg-slate-50 p-2 text-[11px]">
                          <div className="font-mono text-slate-700">
                            IF {r.antecedents.join(" AND ")}
                          </div>
                          <div className="mt-1 flex items-center justify-between font-semibold">
                            <span
                              className={
                                r.consequent.includes("Dropout") ? "text-rose-700" : "text-emerald-700"
                              }
                            >
                              THEN {r.consequent}
                            </span>
                            <span className="font-mono text-slate-500">
                              Conf {(r.confidence * 100).toFixed(0)}% | Lift {r.lift}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    {result.riskTier === "Low Risk" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                    )}
                    <span>Advisor Intervention Plan</span>
                  </div>
                  <ul className="mt-2 space-y-2">
                    {result.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-slate-700">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Batch Cohort CSV Scorer */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">Batch Cohort CSV Risk Screening</h3>
              <p className="text-xs text-slate-500">
                Paste or edit student rows to score up to 200 students simultaneously via /api/predict and download advisor alerts
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleBatchScore}
              disabled={batchLoading}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {batchLoading ? "Scoring Cohort..." : "Run Batch Scoring"}
            </button>
            {batchResults.length > 0 ? (
              <button
                type="button"
                onClick={exportBatchCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <textarea
            value={csvInput}
            onChange={(e) => setCsvInput(e.target.value)}
            rows={6}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white lg:col-span-6"
          />

          <div className="overflow-x-auto rounded-lg border border-slate-200 lg:col-span-6">
            {batchResults.length === 0 ? (
              <div className="flex h-full min-h-36 items-center justify-center p-4 text-xs text-slate-400">
                Click &quot;Run Batch Scoring&quot; to classify all CSV rows live.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Student ID</th>
                    <th className="px-3 py-2 font-semibold">Prediction</th>
                    <th className="px-3 py-2 font-semibold">Dropout Prob</th>
                    <th className="px-3 py-2 font-semibold">Cluster</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batchResults.map((row) => (
                    <tr key={row.id}>
                      <td className="px-3 py-2 font-mono font-semibold text-slate-800">{row.id}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            row.predictedOutcome === "Dropout"
                              ? "bg-rose-100 text-rose-800"
                              : row.predictedOutcome === "Enrolled"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {row.predictedOutcome}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums">
                        {(row.dropoutProbability * 100).toFixed(1)}%
                      </td>
                      <td className="px-3 py-2 text-slate-600">{row.cluster.clusterName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
