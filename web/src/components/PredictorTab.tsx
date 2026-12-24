"use client";

import { useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Sliders, UserCheck } from "lucide-react";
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
  };
  drivers: Array<{
    feature: string;
    rawValue: number;
    impact: number;
    absImpact: number;
    direction: string;
  }>;
  recommendations: string[];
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

export function PredictorTab({ data }: Props) {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [loadedTruth, setLoadedTruth] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);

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
    void runPrediction(DEFAULT_FORM);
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

  const tierStyle =
    result?.riskTier === "Critical Risk"
      ? "border-rose-300 bg-rose-50 text-rose-800"
      : result?.riskTier === "Elevated Watch"
      ? "border-amber-300 bg-amber-50 text-amber-800"
      : "border-emerald-300 bg-emerald-50 text-emerald-800";

  return (
    <div className="space-y-6">
      {/* Quick Student Presets */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Quick Student Profiles</h2>
            <p className="text-xs text-slate-500">
              Select a sample student or adjust the academic and financial indicators below.
            </p>
          </div>
          {loadedTruth ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 font-mono text-xs font-semibold text-indigo-700">
              <UserCheck className="h-3.5 w-3.5" />
              Actual Outcome: {loadedTruth}
            </span>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {data.classification.sampleStudents.slice(0, 6).map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => loadSampleStudent(idx)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800"
            >
              Student #{s.id} ({s.actualOutcome})
            </button>
          ))}
        </div>
      </div>

      {/* Main Two-Column Predictor */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Key Indicators */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-indigo-600" />
              <h3 className="text-base font-semibold text-slate-900">Student Indicators</h3>
            </div>
            <span className="font-mono text-xs text-slate-400">
              {loading ? "Scoring..." : "Live Inference"}
            </span>
          </div>

          {/* Academic Progress */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>1st Sem Grade (0-20)</span>
                <span className="font-mono text-indigo-600">{form.sem1Grade.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={0.2}
                value={form.sem1Grade}
                onChange={(e) => updateField("sem1Grade", Number(e.target.value))}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </label>

            <label className="block text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>1st Sem Approved Units</span>
                <span className="font-mono text-indigo-600">{form.sem1Approved}</span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={1}
                value={form.sem1Approved}
                onChange={(e) => updateField("sem1Approved", Number(e.target.value))}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </label>

            <label className="block text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>2nd Sem Grade (0-20)</span>
                <span className="font-mono text-indigo-600">{form.sem2Grade.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={0.2}
                value={form.sem2Grade}
                onChange={(e) => updateField("sem2Grade", Number(e.target.value))}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </label>

            <label className="block text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>2nd Sem Approved Units</span>
                <span className="font-mono text-indigo-600">{form.sem2Approved}</span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={1}
                value={form.sem2Approved}
                onChange={(e) => updateField("sem2Approved", Number(e.target.value))}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </label>

            <label className="block text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>Admission Grade</span>
                <span className="font-mono text-indigo-600">{form.admissionGrade.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={95}
                max={190}
                step={0.5}
                value={form.admissionGrade}
                onChange={(e) => updateField("admissionGrade", Number(e.target.value))}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </label>

            <label className="block text-xs">
              <div className="flex justify-between font-medium text-slate-700">
                <span>Age at Enrollment</span>
                <span className="font-mono text-indigo-600">{form.ageAtEnrollment} yrs</span>
              </div>
              <input
                type="range"
                min={17}
                max={55}
                step={1}
                value={form.ageAtEnrollment}
                onChange={(e) => updateField("ageAtEnrollment", Number(e.target.value))}
                className="mt-1.5 w-full accent-indigo-600"
              />
            </label>
          </div>

          {/* Financial Status Toggles */}
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
              <span>Tuition Paid</span>
              <input
                type="checkbox"
                checked={form.tuitionUpToDate === 1}
                onChange={(e) => updateField("tuitionUpToDate", e.target.checked ? 1 : 0)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
              <span>Debtor Status</span>
              <input
                type="checkbox"
                checked={form.debtor === 1}
                onChange={(e) => updateField("debtor", e.target.checked ? 1 : 0)}
                className="h-4 w-4 accent-rose-600"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
              <span>Scholarship</span>
              <input
                type="checkbox"
                checked={form.scholarshipHolder === 1}
                onChange={(e) => updateField("scholarshipHolder", e.target.checked ? 1 : 0)}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
          </div>
        </div>

        {/* Right: Live Prediction Output */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-indigo-600" />
              <h3 className="text-base font-semibold text-slate-900">Risk Prediction Output</h3>
            </div>
            {result ? (
              <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${tierStyle}`}>
                {result.riskTier}
              </span>
            ) : null}
          </div>

          {result ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-medium text-slate-500">Predicted Outcome</div>
                  <div className="mt-1 flex items-center gap-2 text-2xl font-bold text-slate-900">
                    {result.predictedOutcome === "Dropout" ? (
                      <AlertTriangle className="h-5 w-5 text-rose-600" />
                    ) : (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    )}
                    <span>{result.predictedOutcome}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Profile: <span className="font-semibold text-slate-700">{result.cluster.clusterName}</span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-medium text-slate-500">Dropout Probability</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-rose-600 tabular-nums">
                    {(result.dropoutProbability * 100).toFixed(1)}%
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${
                        result.dropoutProbability >= 0.55
                          ? "bg-rose-600"
                          : result.dropoutProbability >= 0.3
                          ? "bg-amber-500"
                          : "bg-emerald-600"
                      }`}
                      style={{ width: `${Math.min(100, result.dropoutProbability * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Outcome Probabilities */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">Outcome Distribution</div>
                {result.probabilities.map((p) => (
                  <div key={p.label} className="text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>{p.label}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {(p.probability * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          p.label === "Dropout"
                            ? "bg-rose-500"
                            : p.label === "Enrolled"
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${p.probability * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Top Risk Drivers */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-xs font-semibold text-slate-800">Top Key Drivers</div>
                <div className="mt-2 space-y-1.5">
                  {result.drivers.slice(0, 4).map((d) => (
                    <div key={d.feature} className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2 text-slate-700">{d.feature}</span>
                      <span
                        className={`shrink-0 font-mono text-[11px] font-semibold ${
                          d.impact > 0 ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        {d.impact > 0 ? "+" : ""}
                        {d.impact.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommendations */}
              {result.recommendations.length > 0 ? (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
                  <div className="text-xs font-semibold text-indigo-900">Advisor Action Plan</div>
                  <ul className="mt-1.5 space-y-1">
                    {result.recommendations.slice(0, 3).map((rec, i) => (
                      <li key={i} className="text-xs leading-relaxed text-slate-700">
                        &bull; {rec}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
