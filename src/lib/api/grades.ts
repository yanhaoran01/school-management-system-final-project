import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";

export interface GradeItem {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  courseCode: string;
  courseName: string;
  credit: number;
  teacher: string;
  regular: number;
  midterm: number;
  final: number;
  experiment: number;
  total: number;
  gpa: number;
  passed: boolean;
  status: string;
  note: string;
}

export interface ReviewRequestItem {
  id: string;
  requestNo: string;
  courseName: string;
  courseCode: string;
  teacher: string;
  studentCount: number;
  entered: number;
  missing: number;
  abnormal: number;
  submittedAt: string;
  status: string;
}

export interface GradeComponentItem {
  id: string;
  name: string;
  weight: number;
  orderNo: number;
  isRequired: boolean;
}

export interface GradeListQuery {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: string;
  studentId?: string;
  courseId?: string;
}

export function listGrades(query: GradeListQuery = {}) {
  return apiRequest<PagePayload<GradeItem>>("/grades", { query: { ...query } });
}

export function batchSaveGrades(payload: {
  records: Array<{
    studentId: string;
    courseId: string;
    regularScore?: number;
    midtermScore?: number;
    finalScore?: number;
    experimentScore?: number;
    remarks?: string;
  }>;
}) {
  return apiRequest<{ saved: number }, typeof payload>("/grades/batch-save", {
    method: "POST",
    body: payload
  });
}

export function submitGradeReview(payload: { courseId: string; summary?: string }) {
  return apiRequest<unknown, typeof payload>("/grades/submit-review", {
    method: "POST",
    body: payload
  });
}

export function getGradeComponents(courseId: string) {
  return apiRequest<GradeComponentItem[]>("/grades/components", { query: { courseId } });
}

export function saveGradeComponents(
  courseId: string,
  payload: { components: Array<{ name: string; weight: number; orderNo: number; isRequired?: boolean }> }
) {
  return apiRequest<GradeComponentItem[], typeof payload>(`/grades/components/${courseId}`, {
    method: "PUT",
    body: payload
  });
}

export function listGradeReviewRequests(query: GradeListQuery = {}) {
  return apiRequest<PagePayload<ReviewRequestItem>>("/grades/review-requests", { query: { ...query } });
}

export function approveReviewRequest(id: string, payload: { comment?: string }) {
  return apiRequest<{ status: string }, { comment?: string }>(`/grades/review-requests/${id}/approve`, {
    method: "POST",
    body: payload
  });
}

export function rejectReviewRequest(id: string, payload: { comment?: string }) {
  return apiRequest<{ status: string }, { comment?: string }>(`/grades/review-requests/${id}/reject`, {
    method: "POST",
    body: payload
  });
}

export function publishReviewRequest(id: string, payload: { comment?: string }) {
  return apiRequest<{ published: boolean }, { comment?: string }>(`/grades/review-requests/${id}/publish`, {
    method: "POST",
    body: payload
  });
}

export function getTranscript(studentId: string) {
  return apiRequest<{
    student: {
      studentNo: string;
      name: string;
      department: string;
      major: string;
      className: string;
    };
    records: GradeItem[];
    summary: { credits: number; averageGpa: number };
  }>(`/grades/transcript/${studentId}`);
}
