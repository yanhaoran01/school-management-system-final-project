import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";
import type { Course, CourseScheduleInfo } from "@/types";

export interface ListCoursesQuery {
  page?: number;
  pageSize?: number;
  q?: string;
  courseType?: string;
  status?: string;
  departmentId?: string;
  classId?: string;
  termId?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface CourseStudentItem {
  id: string;
  name: string;
  department: string;
  major: string;
  className: string;
  selectedAt: string;
}

export interface CourseConflictItem {
  id: string;
  code: string;
  name: string;
  reason: string;
}

export interface SaveCoursePayload {
  courseCode?: string;
  name?: string;
  courseType?: "REQUIRED" | "ELECTIVE" | "PRACTICE";
  credit?: number;
  hours?: number;
  capacity?: number;
  status?: "NORMAL" | "FULL" | "CONFLICT" | "UNASSIGNED_TEACHER" | "DISABLED";
  departmentId?: string;
  majorId?: string;
  termId?: string;
  primaryTeacherId?: string;
  description?: string;
  schedules?: CourseScheduleInfo[];
}

export function listCourses(query: ListCoursesQuery = {}) {
  return apiRequest<PagePayload<Course>>("/courses", { query: { ...query } });
}

export function getCourse(id: string) {
  return apiRequest<Course>(`/courses/${id}`);
}

export function createCourse(payload: SaveCoursePayload) {
  return apiRequest<Course, SaveCoursePayload>("/courses", {
    method: "POST",
    body: payload
  });
}

export function updateCourse(id: string, payload: SaveCoursePayload) {
  return apiRequest<Course, SaveCoursePayload>(`/courses/${id}`, {
    method: "PATCH",
    body: payload
  });
}

export function deleteCourse(id: string) {
  return apiRequest<{ deleted: true }>(`/courses/${id}`, { method: "DELETE" });
}

export function getCourseStudents(id: string, query: Pick<ListCoursesQuery, "page" | "pageSize"> = {}) {
  return apiRequest<PagePayload<CourseStudentItem>>(`/courses/${id}/students`, { query });
}

export function getCourseConflicts(id: string) {
  return apiRequest<CourseConflictItem[]>(`/courses/${id}/conflicts`);
}
