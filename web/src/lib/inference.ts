import liveModelData from "@/data/live-model.json";
import miningResults from "@/data/mining-results.json";

export interface StudentInput {
  applicationOrder: number;
  daytimeAttendance: number; // 1 = Daytime, 0 = Evening
  prevQualGrade: number;
  admissionGrade: number;
  displaced: number;
  specialNeeds: number;
  debtor: number;
  tuitionUpToDate: number;
  gender: number; // 1 = Male, 0 = Female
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

interface TreeNode {
  f?: number;
  t?: number;
  l?: TreeNode;
  r?: TreeNode;
  p?: number[];
}

interface LiveClassificationModel {
  featureNames: string[];
  classNames: string[];
  scalerMeans: number[];
  scalerScales: number[];
  rfTrees: TreeNode[];
  featureImportanceWeights: Array<{
    feature: string;
    weight: number;
    corr: number;
  }>;
}

interface LiveClusterModel {
  featureNames: string[];
  means: number[];
  scales: number[];
  centroids: number[][];
  clusterNames: string[];
}

const clfModel = liveModelData.classification as LiveClassificationModel;
const clusterModel = liveModelData.clustering as LiveClusterModel;

function traverseTree(node: TreeNode, x: number[]): number[] {
  let curr = node;
  while (curr.p === undefined) {
    const fIdx = curr.f ?? 0;
    const thresh = curr.t ?? 0;
    curr = x[fIdx] <= thresh ? (curr.l as TreeNode) : (curr.r as TreeNode);
  }
  return curr.p;
}

export function buildFeatureRecord(input: StudentInput): Record<string, number> {
  const s1Enr = Math.max(input.sem1Enrolled, 0);
  const s2Enr = Math.max(input.sem2Enrolled, 0);
  const totEnr = s1Enr + s2Enr;

  const sem1Approval = s1Enr > 0 ? Math.min(1, Math.max(0, input.sem1Approved / s1Enr)) : 0;
  const sem2Approval = s2Enr > 0 ? Math.min(1, Math.max(0, input.sem2Approved / s2Enr)) : 0;
  const overallApproval =
    totEnr > 0 ? Math.min(1, Math.max(0, (input.sem1Approved + input.sem2Approved) / totEnr)) : 0;
  const gradeTrend = input.sem2Grade - input.sem1Grade;
  const meanGrade = (input.sem1Grade + input.sem2Grade) / 2;
  const evalComp =
    totEnr > 0
      ? Math.min(3, Math.max(0, (input.sem1Evaluations + input.sem2Evaluations) / totEnr))
      : 0;
  const financialRisk = input.debtor + (1 - input.tuitionUpToDate);

  return {
    "Application order": input.applicationOrder,
    "Daytime/evening attendance": input.daytimeAttendance,
    "Previous qualification (grade)": input.prevQualGrade,
    "Admission grade": input.admissionGrade,
    "Displaced": input.displaced,
    "Educational special needs": input.specialNeeds,
    "Debtor": input.debtor,
    "Tuition fees up to date": input.tuitionUpToDate,
    "Gender": input.gender,
    "Scholarship holder": input.scholarshipHolder,
    "Age at enrollment": input.ageAtEnrollment,
    "International": input.international,
    "Curricular units 1st sem (credited)": input.sem1Credited,
    "Curricular units 1st sem (enrolled)": input.sem1Enrolled,
    "Curricular units 1st sem (evaluations)": input.sem1Evaluations,
    "Curricular units 1st sem (approved)": input.sem1Approved,
    "Curricular units 1st sem (grade)": input.sem1Grade,
    "Curricular units 1st sem (without evaluations)": input.sem1WithoutEval,
    "Curricular units 2nd sem (credited)": input.sem2Credited,
    "Curricular units 2nd sem (enrolled)": input.sem2Enrolled,
    "Curricular units 2nd sem (evaluations)": input.sem2Evaluations,
    "Curricular units 2nd sem (approved)": input.sem2Approved,
    "Curricular units 2nd sem (grade)": input.sem2Grade,
    "Curricular units 2nd sem (without evaluations)": input.sem2WithoutEval,
    "Unemployment rate": input.unemploymentRate,
    "Inflation rate": input.inflationRate,
    "GDP": input.gdp,
    "Sem1 Approval Ratio": sem1Approval,
    "Sem2 Approval Ratio": sem2Approval,
    "Overall Approval Ratio": overallApproval,
    "Semester Grade Trend": gradeTrend,
    "Mean Semester Grade": meanGrade,
    "Eval Completion Ratio": evalComp,
    "Financial Risk Index": financialRisk,
  };
}

export function predictStudentRisk(input: StudentInput) {
  const featMap = buildFeatureRecord(input);
  const rawVec = clfModel.featureNames.map((name) => featMap[name] ?? 0);
  const scaledVec = rawVec.map((val, i) => {
    const sc = clfModel.scalerScales[i] || 1;
    return (val - clfModel.scalerMeans[i]) / sc;
  });

  // Evaluate Random Forest ensemble
  const sums = [0, 0, 0];
  for (const tree of clfModel.rfTrees) {
    const probs = traverseTree(tree, scaledVec);
    for (let c = 0; c < probs.length; c++) {
      sums[c] += probs[c];
    }
  }
  const nTrees = clfModel.rfTrees.length || 1;
  const probabilities = clfModel.classNames.map((label, idx) => ({
    label,
    probability: Number((sums[idx] / nTrees).toFixed(4)),
  }));

  const sorted = [...probabilities].sort((a, b) => b.probability - a.probability);
  const predictedOutcome = sorted[0].label;
  const dropoutProb = probabilities.find((p) => p.label === "Dropout")?.probability ?? 0;

  let riskTier: "Critical Risk" | "Elevated Watch" | "Low Risk" = "Low Risk";
  if (dropoutProb >= 0.55 || predictedOutcome === "Dropout") {
    riskTier = "Critical Risk";
  } else if (dropoutProb >= 0.28 || predictedOutcome === "Enrolled") {
    riskTier = "Elevated Watch";
  }

  // Assign nearest K-Means behavioral cluster
  const cVec = clusterModel.featureNames.map((name, i) => {
    const sc = clusterModel.scales[i] || 1;
    return ((featMap[name] ?? 0) - clusterModel.means[i]) / sc;
  });
  let bestClusterIdx = 0;
  let bestDist = Infinity;
  const clusterDistances = clusterModel.centroids.map((centroid, cIdx) => {
    let d2 = 0;
    for (let j = 0; j < cVec.length; j++) {
      const diff = cVec[j] - centroid[j];
      d2 += diff * diff;
    }
    const dist = Math.sqrt(d2);
    if (dist < bestDist) {
      bestDist = dist;
      bestClusterIdx = cIdx;
    }
    return {
      clusterId: cIdx,
      clusterName: clusterModel.clusterNames[cIdx],
      distance: Number(dist.toFixed(3)),
    };
  });

  // Live directional risk drivers (aligned with TreeSHAP feature importance)
  const drivers = clfModel.featureImportanceWeights
    .map((fw) => {
      const idx = clfModel.featureNames.indexOf(fw.feature);
      const z = scaledVec[idx] ?? 0;
      const impact = z * fw.corr * fw.weight;
      return {
        feature: fw.feature,
        rawValue: Number((rawVec[idx] ?? 0).toFixed(3)),
        impact: Number(impact.toFixed(4)),
        absImpact: Math.abs(impact),
        direction: impact >= 0 ? "Increases Dropout Risk" : "Protective Factor",
      };
    })
    .sort((a, b) => b.absImpact - a.absImpact)
    .slice(0, 8);

  // Check active discretized flags for Apriori/FP-Growth rule matching
  const activeTokens = new Set<string>();
  if (featMap["Sem1 Approval Ratio"] < 0.5) activeTokens.add("Sem1_Approval=Low(<50%)");
  else if (featMap["Sem1 Approval Ratio"] < 0.85) activeTokens.add("Sem1_Approval=Mid(50-85%)");
  else activeTokens.add("Sem1_Approval=High(>=85%)");

  if (featMap["Sem2 Approval Ratio"] < 0.5) activeTokens.add("Sem2_Approval=Low(<50%)");
  else if (featMap["Sem2 Approval Ratio"] >= 0.85) activeTokens.add("Sem2_Approval=High(>=85%)");

  if (input.sem1Grade < 10) activeTokens.add("Sem1_Grade=Zero/Fail(<10)");
  else if (input.sem1Grade < 13.5) activeTokens.add("Sem1_Grade=Passing(10-13.5)");
  else activeTokens.add("Sem1_Grade=High(>=13.5)");

  if (input.sem2Grade < 10) activeTokens.add("Sem2_Grade=Zero/Fail(<10)");
  else if (input.sem2Grade >= 13.5) activeTokens.add("Sem2_Grade=High(>=13.5)");

  if (featMap["Semester Grade Trend"] < -1.0) activeTokens.add("Grade_Trend=Declining(<-1)");
  if (input.tuitionUpToDate === 0) activeTokens.add("Tuition_Fees=Overdue");
  else activeTokens.add("Tuition_Fees=UpToDate");
  if (input.debtor === 1) activeTokens.add("Debtor=Yes");
  if (input.scholarshipHolder === 1) activeTokens.add("Scholarship=Yes");
  else activeTokens.add("Scholarship=No");
  if (input.ageAtEnrollment >= 24) activeTokens.add("Age_Tier=Mature(>=24)");
  else if (input.ageAtEnrollment < 21) activeTokens.add("Age_Tier=Traditional(<21)");
  if (input.daytimeAttendance === 0) activeTokens.add("Attendance=Evening");

  const matchedRules = miningResults.associationRules.rules
    .filter((r) => r.antecedents.every((ant) => activeTokens.has(ant)))
    .slice(0, 6);

  // Advisor recommendations
  const recommendations: string[] = [];
  if (input.tuitionUpToDate === 0 || input.debtor === 1) {
    recommendations.push(
      "Initiate financial aid counseling and structured tuition installment plan immediately."
    );
  }
  if (featMap["Sem1 Approval Ratio"] < 0.6 || featMap["Sem2 Approval Ratio"] < 0.6) {
    recommendations.push(
      "Assign mandatory faculty tutoring and reduce next-semester credit load to stabilize course pass ratio."
    );
  }
  if (featMap["Semester Grade Trend"] < -1.5) {
    recommendations.push(
      "Schedule mid-term academic check-in to address sharp second-semester grade deceleration."
    );
  }
  if (input.sem1WithoutEval + input.sem2WithoutEval > 0) {
    recommendations.push(
      "Follow up on missed internal evaluations to diagnose attendance or engagement barriers."
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      "Student exhibits resilient progression; maintain standard advising cadence and honors/scholarship eligibility tracking."
    );
  }

  return {
    predictedOutcome,
    riskTier,
    dropoutProbability: dropoutProb,
    probabilities,
    cluster: {
      clusterId: bestClusterIdx,
      clusterName: clusterModel.clusterNames[bestClusterIdx],
      distances: clusterDistances,
    },
    derivedMetrics: {
      sem1ApprovalRatio: Number(featMap["Sem1 Approval Ratio"].toFixed(3)),
      sem2ApprovalRatio: Number(featMap["Sem2 Approval Ratio"].toFixed(3)),
      overallApprovalRatio: Number(featMap["Overall Approval Ratio"].toFixed(3)),
      gradeTrend: Number(featMap["Semester Grade Trend"].toFixed(2)),
      meanGrade: Number(featMap["Mean Semester Grade"].toFixed(2)),
      financialRiskIndex: featMap["Financial Risk Index"],
    },
    drivers,
    matchedRules,
    recommendations,
  };
}
