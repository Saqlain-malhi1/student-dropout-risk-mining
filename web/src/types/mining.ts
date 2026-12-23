import miningResultsRaw from "@/data/mining-results.json";

export type MiningResults = typeof miningResultsRaw;

export interface ClusterProfile {
  clusterId: number;
  name: string;
  description: string;
  count: number;
  sharePct: number;
  dropoutRatePct: number;
  enrolledRatePct: number;
  graduateRatePct: number;
  avgSem1Approval: number;
  avgSem2Approval: number;
  avgGrade: number;
  avgAdmissionGrade: number;
  avgAge: number;
  debtorPct: number;
  tuitionUpToDatePct: number;
  scholarshipPct: number;
}

export interface ScatterPoint {
  id: number;
  x: number;
  y: number;
  cluster: number;
  clusterName: string;
  target: string;
  sem1Grade: number;
  sem2Grade: number;
  approvalRatio: number;
  age: number;
  tuitionUpToDate: number;
  debtor: number;
}

export interface AssociationRuleItem {
  id: string;
  antecedents: string[];
  consequent: string;
  support: number;
  confidence: number;
  lift: number;
  leverage: number;
  conviction: number;
}

export interface ModelBenchmark {
  model: string;
  accuracy: number;
  macroF1: number;
  weightedF1: number;
  dropoutRecall: number;
  dropoutPrecision: number;
  dropoutF1: number;
  macroRocAuc: number;
  dropoutRocAuc: number;
  avgFoldTimeSec: number;
  confusionMatrix: number[][];
  perClassMetrics: Array<{
    className: string;
    precision: number;
    recall: number;
    f1: number;
  }>;
  dropoutRocCurve: Array<{ fpr: number; tpr: number }>;
}

export interface HumanDecisionRule {
  conditions: string[];
  prediction: string;
  samples: number;
  confidence: number;
  classDistribution: Record<string, number>;
}
