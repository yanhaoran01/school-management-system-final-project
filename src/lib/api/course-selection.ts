import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";
import type { Course } from "@/types";

export interface SelectionBatch {
  id: string;
  batchCode: string;
  name: string;
  startAt: string;
  endAt: string;
  dropDeadline?: string | null;
  maxCredits: number;
  status: string;
}

export interface SelectionRule {
  id: string;
  ruleKey: string;
  ruleValue: string;
  description?: string | null;
}

export interface ScheduleItem {
  enrollmentId: string;
  courseId: string;
  code: string;
  name: string;
  teacher: string;
  credit: number;
  schedules: Array<{
    weekday: number;
    startPeriod: number;
    endPeriod: number;
    place: string;
    weekPattern?: string | null;
    weekStart?: number | null;
    weekEnd?: number | null;
  }>;
  selectedAt: string;
}

export function listSelectionBatches() {
  return apiRequest<SelectionBatch[]>("/course-selection/batches");
}

export function listSelectionRules(batchId?: string) {
  return apiRequest<SelectionRule[]>("/course-selection/rules", { query: { batchId } });
}

export function listAvailableCourses(query: Record<string, string | number | undefined> = {}) {
  return apiRequest<PagePayload<Course>>("/course-selection/available-courses", { query });
}

export function listMySchedule(studentId?: string) {
  return apiRequest<ScheduleItem[]>("/course-selection/my-schedule", { query: { studentId } });
}

export function enrollCourse(payload: { batchId: string; studentId: string; courseId: string }) {
  return apiRequest<{ enrolled: boolean; enrollmentId: string }, typeof payload>("/course-selection/enroll", {
    method: "POST",
    body: payload
  });
}

export function dropCourse(payload: { batchId: string; studentId: string; courseId: string; reason?: string }) {
  return apiRequest<{ dropped: boolean }, typeof payload>("/course-selection/drop", {
    method: "POST",
    body: payload
  });
}

export const listCourseSelectionBatches = listSelectionBatches;
export const listCourseSelectionRules = listSelectionRules;
