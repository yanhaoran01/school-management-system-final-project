import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";
import type { Student } from "@/types";

export interface ListStudentsQuery {
  page?: number;
  pageSize?: number;
  q?: string;
  departmentId?: string;
  majorId?: string;
  classId?: string;
  status?: string;
  entryYear?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface StudentGradeItem {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  courseName: string;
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

export interface StudentAttendanceItem {
  id: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  className: string;
  courseName: string;
  teacher: string;
  time: string;
  sessionStartAt?: string;
  sessionEndAt?: string;
  place: string;
  expected: number;
  present: number;
  leave: number;
  late: number;
  absent: number;
  method: string;
  status: string;
  checkInTime: string;
  remark: string;
}

export interface StudentRiskItem {
  id: string;
  tag: string;
  level: string;
  source?: string | null;
  detectedAt: string;
}

export interface AuditLogItem {
  id: string;
  action: string;
  createdAt: string;
  details?: unknown;
}

export interface StudentOptionItem {
  id: string;
  code?: string;
  employeeNo?: string;
  name: string;
  departmentId?: string;
  majorId?: string;
  entryYear?: number;
  title?: string | null;
}

export interface StudentOptions {
  departments: StudentOptionItem[];
  majors: StudentOptionItem[];
  classes: StudentOptionItem[];
  counselors: StudentOptionItem[];
  statuses: Array<{ value: string; label: string }>;
  genders: Array<{ value: string; label: string }>;
}

export interface SaveStudentPayload {
  studentNo?: string;
  name?: string;
  gender?: "MALE" | "FEMALE" | "OTHER";
  idCard?: string;
  phone?: string;
  address?: string;
  nation?: string;
  politics?: string;
  departmentId?: string;
  majorId?: string;
  classId?: string;
  counselorId?: string;
  entryYear?: number;
  status?: "ENROLLED" | "SUSPENDED" | "DROPPED" | "GRADUATED";
  archiveCompletion?: number;
  gpa?: number;
  credits?: number;
  feeDue?: number;
}

export interface UpdateStudentSelfPayload {
  phone?: string;
  address?: string;
  emergencyContact?: string;
  dormInfo?: string;
  nation?: string;
  politics?: string;
}

export function listStudents(query: ListStudentsQuery = {}) {
  return apiRequest<PagePayload<Student>>("/students", { query: { ...query } });
}

export function getStudentOptions() {
  return apiRequest<StudentOptions>("/students/options");
}

export function createStudent(payload: SaveStudentPayload) {
  return apiRequest<Student, SaveStudentPayload>("/students", {
    method: "POST",
    body: payload
  });
}

export function getStudentProfile(id: string, revealSensitive = false) {
  return apiRequest<Student>(`/students/${id}/profile`, {
    query: { revealSensitive: revealSensitive ? "true" : undefined }
  });
}

export function getStudent(id: string, revealSensitive = false) {
  return apiRequest<Student>(`/students/${id}`, {
    query: { revealSensitive: revealSensitive ? "true" : undefined }
  });
}

export function updateStudent(id: string, payload: SaveStudentPayload) {
  return apiRequest<Student, SaveStudentPayload>(`/students/${id}`, {
    method: "PATCH",
    body: payload
  });
}

export function updateStudentSelfProfile(id: string, payload: UpdateStudentSelfPayload) {
  return apiRequest<Student, UpdateStudentSelfPayload>(`/students/${id}/self-profile`, {
    method: "PATCH",
    body: payload
  });
}

export function deleteStudent(id: string) {
  return apiRequest<{ deleted: true }>(`/students/${id}`, { method: "DELETE" });
}

export function getStudentGrades(id: string) {
  return apiRequest<StudentGradeItem[]>(`/students/${id}/grades`);
}

export function getStudentAttendance(id: string) {
  return apiRequest<StudentAttendanceItem[]>(`/students/${id}/attendance`);
}

export function getStudentRisks(id: string) {
  return apiRequest<StudentRiskItem[]>(`/students/${id}/risks`);
}

export function getStudentAuditLogs(id: string, query: Pick<ListStudentsQuery, "page" | "pageSize"> = {}) {
  return apiRequest<PagePayload<AuditLogItem>>(`/students/${id}/audit-logs`, { query });
}
