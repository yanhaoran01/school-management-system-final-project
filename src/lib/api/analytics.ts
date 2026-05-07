import { apiRequest } from "@/lib/api/client";

export interface DashboardData {
  metrics: {
    activeStudents: number;
    attendanceAlerts: number;
    pendingGradeAudits: number;
    pendingChanges: number;
    feeDueStudents: number;
    graduationAbnormal: number;
    avgGpa: number;
    graduationRate: number;
    employmentRate: number;
    attendanceRate: number;
  };
  departmentStats: Array<{ id: string; name: string; students: number; active: number; abnormal: number }>;
  statusStats: Array<{ name: string; status: string; value: number }>;
  attendanceTrend: Array<{ day: string; late: number; absent: number; leave: number }>;
  classRiskRank: Array<{ name: string; risk: number; counselor: string }>;
}

export function getDashboardAnalytics() {
  return apiRequest<DashboardData>("/analytics/dashboard");
}

export function getStudentStructureAnalytics() {
  return apiRequest<Array<{ id: string; name: string; students: number; active: number; abnormal: number }>>(
    "/analytics/student-structure"
  );
}

export function getGradesAnalytics() {
  return apiRequest<Array<{ range: string; value: number; conclusion: string }>>("/analytics/grades");
}

export function getAttendanceAnalytics() {
  return apiRequest<Array<{ day: string; late: number; absent: number; leave: number }>>("/analytics/attendance");
}

export function getGraduationAnalytics() {
  return apiRequest<Array<{ status: string; value: number }>>("/analytics/graduation");
}

export interface GraduationReviewRow {
  id: string;
  reviewId: string;
  batchName: string;
  name: string;
  department: string;
  major: string;
  className: string;
  credit: boolean;
  required: boolean;
  gpa: boolean;
  punishment: boolean;
  fee: boolean;
  dorm: boolean;
  library: boolean;
  internship: boolean;
  employment: boolean;
  status: string;
  updatedAt: string;
}

export function getGraduationReviews(q?: string) {
  return apiRequest<GraduationReviewRow[]>("/analytics/graduation-reviews", { query: { q } });
}

export function getDrilldownAnalytics(topic?: string) {
  return apiRequest<{ topic: string; items: Array<Record<string, unknown>> }>("/analytics/drilldown", {
    query: { topic }
  });
}
