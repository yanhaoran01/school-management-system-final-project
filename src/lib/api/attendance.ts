import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";
import type { StudentAttendanceItem } from "@/lib/api/students";

export interface AttendanceSessionItem {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  teacher: string;
  sessionDate: string;
  startAt: string;
  endAt: string;
  time: string;
  periodLabel: string;
  place: string;
  expected: number;
  present: number;
  normal: number;
  leave: number;
  late: number;
  absent: number;
  abnormal: number;
  method: string;
  status: string;
  qrIssuedAt?: string | null;
  qrExpiresAt?: string | null;
  qrActive: boolean;
}

export interface AttendanceDetail {
  session: AttendanceSessionItem;
  records: StudentAttendanceItem[];
}

export interface AttendanceQrToken {
  sessionId: string;
  token: string;
  payload: string;
  targetUrl?: string;
  qrSvg: string;
  issuedAt: string;
  expiresAt: string;
  refreshIntervalSec: number;
}

export interface AttendanceSummary {
  sessions: number;
  expected: number;
  present: number;
  normal: number;
  leave: number;
  late: number;
  absent: number;
  abnormal: number;
}

export interface AttendanceAnomalyExportRow {
  studentId: string;
  studentName: string;
  className: string;
  courseName: string;
  teacher: string;
  time: string;
  place: string;
  status: string;
  checkInTime: string;
  remark: string;
}

export interface LeaveRequestItem {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  department: string;
  counselor: string;
  sessionId: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  teacher: string;
  time: string;
  leaveTime: string;
  leaveStartAt: string;
  leaveEndAt: string;
  place: string;
  reason: string;
  status: string;
  statusLabel: string;
  approver: string;
  appliedAt: string;
  approvedAt: string;
  rejectedReason: string;
}

export function listAttendanceSessions(query: { page?: number; pageSize?: number; q?: string; sessionDate?: string; status?: string } = {}) {
  return apiRequest<PagePayload<AttendanceSessionItem>>("/attendance/sessions", { query });
}

export function getAttendanceSummary(query: { q?: string; sessionDate?: string; status?: string } = {}) {
  return apiRequest<AttendanceSummary>("/attendance/summary", { query });
}

export function exportAttendanceAnomalies(query: { q?: string; sessionDate?: string; status?: string } = {}) {
  return apiRequest<AttendanceAnomalyExportRow[]>("/attendance/anomalies/export", { query });
}

export function getAttendanceSession(id: string) {
  return apiRequest<AttendanceDetail>(`/attendance/sessions/${id}`);
}

export function issueAttendanceQr(id: string) {
  const origin = typeof window === "undefined" ? undefined : window.location.origin;
  return apiRequest<AttendanceQrToken, { origin?: string }>(`/attendance/sessions/${id}/qr`, {
    method: "POST",
    body: { origin }
  });
}

export function updateAttendanceRecord(
  id: string,
  payload: { status: "NORMAL" | "LATE" | "LEAVE" | "ABSENT"; checkInTime?: string; reason: string }
) {
  return apiRequest<StudentAttendanceItem, typeof payload>(`/attendance/records/${id}`, {
    method: "PATCH",
    body: payload
  });
}

export function listLeaveRequests(query: { page?: number; pageSize?: number; q?: string; status?: string } = {}) {
  return apiRequest<PagePayload<LeaveRequestItem>>("/attendance/leave-requests", { query });
}

export function listMyLeaveRequests(studentId?: string) {
  return apiRequest<LeaveRequestItem[]>("/attendance/leave-requests/my", { query: { studentId } });
}

export function createLeaveRequest(payload: { sessionId: string; reason: string; startAt?: string; endAt?: string; studentId?: string }) {
  return apiRequest<LeaveRequestItem, typeof payload>("/attendance/leave-requests", {
    method: "POST",
    body: payload
  });
}

export function submitLeaveRequestAction(id: string, payload: { action: "APPROVE" | "REJECT"; comment?: string }) {
  return apiRequest<LeaveRequestItem, typeof payload>(`/attendance/leave-requests/${id}/action`, {
    method: "PATCH",
    body: payload
  });
}
