import { NextResponse } from "next/server";
import { predictStudentRisk, type StudentInput } from "@/lib/inference";

function coerceStudentInput(raw: Record<string, unknown>): StudentInput {
  const num = (key: string, fallback: number) => {
    const val = Number(raw[key]);
    return Number.isFinite(val) ? val : fallback;
  };
  return {
    applicationOrder: num("applicationOrder", 1),
    daytimeAttendance: num("daytimeAttendance", 1),
    prevQualGrade: num("prevQualGrade", 130),
    admissionGrade: num("admissionGrade", 125),
    displaced: num("displaced", 1),
    specialNeeds: num("specialNeeds", 0),
    debtor: num("debtor", 0),
    tuitionUpToDate: num("tuitionUpToDate", 1),
    gender: num("gender", 0),
    scholarshipHolder: num("scholarshipHolder", 0),
    ageAtEnrollment: num("ageAtEnrollment", 20),
    international: num("international", 0),
    sem1Credited: num("sem1Credited", 0),
    sem1Enrolled: num("sem1Enrolled", 6),
    sem1Evaluations: num("sem1Evaluations", 6),
    sem1Approved: num("sem1Approved", 5),
    sem1Grade: num("sem1Grade", 12.5),
    sem1WithoutEval: num("sem1WithoutEval", 0),
    sem2Credited: num("sem2Credited", 0),
    sem2Enrolled: num("sem2Enrolled", 6),
    sem2Evaluations: num("sem2Evaluations", 6),
    sem2Approved: num("sem2Approved", 5),
    sem2Grade: num("sem2Grade", 12.5),
    sem2WithoutEval: num("sem2WithoutEval", 0),
    unemploymentRate: num("unemploymentRate", 11.1),
    inflationRate: num("inflationRate", 1.4),
    gdp: num("gdp", 1.74),
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (Array.isArray(body?.students)) {
      const batch = body.students.slice(0, 200).map((row: Record<string, unknown>, i: number) => ({
        index: i,
        id: row.id ?? `STU-${i + 1}`,
        ...predictStudentRisk(coerceStudentInput(row)),
      }));
      return NextResponse.json({ mode: "batch", count: batch.length, results: batch });
    }
    const input = coerceStudentInput((body ?? {}) as Record<string, unknown>);
    return NextResponse.json({ mode: "single", result: predictStudentRisk(input) });
  } catch (err) {
    console.error("Prediction error:", err);
    return NextResponse.json(
      { error: "Invalid student payload for risk prediction." },
      { status: 400 }
    );
  }
}
