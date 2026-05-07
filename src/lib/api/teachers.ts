import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";
import type { Teacher } from "@/types";

export interface ListTeachersQuery {
  page?: number;
  pageSize?: number;
  q?: string;
  departmentId?: string;
  isActive?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface TeacherOptions {
  departments: Array<{ id: string; code: string; name: string }>;
}

export interface SaveTeacherPayload {
  employeeNo?: string;
  name?: string;
  email?: string;
  phone?: string;
  title?: string;
  departmentId?: string;
  isActive?: boolean;
}

export function listTeachers(query: ListTeachersQuery = {}) {
  return apiRequest<PagePayload<Teacher>>("/teachers", { query: { ...query } });
}

export function getTeacherOptions() {
  return apiRequest<TeacherOptions>("/teachers/options");
}

export function createTeacher(payload: SaveTeacherPayload) {
  return apiRequest<Teacher, SaveTeacherPayload>("/teachers", {
    method: "POST",
    body: payload
  });
}

export function updateTeacher(id: string, payload: SaveTeacherPayload) {
  return apiRequest<Teacher, SaveTeacherPayload>(`/teachers/${id}`, {
    method: "PATCH",
    body: payload
  });
}

export function deleteTeacher(id: string) {
  return apiRequest<{ deleted: true }>(`/teachers/${id}`, { method: "DELETE" });
}
