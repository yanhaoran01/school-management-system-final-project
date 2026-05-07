import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";

export interface OrgListQuery {
  page?: number;
  pageSize?: number;
  q?: string;
  departmentId?: string;
  majorId?: string;
  entryYear?: number;
}

export interface OrgDepartmentItem {
  id: string;
  code: string;
  name: string;
  shortName: string | null;
  status: string;
  majorCount: number;
  classCount: number;
  teacherCount: number;
  studentCount: number;
  updatedAt: string;
}

export interface OrgMajorItem {
  id: string;
  code: string;
  name: string;
  degreeLevel: string | null;
  status: string;
  departmentId: string;
  departmentCode: string;
  departmentName: string;
  classCount: number;
  courseCount: number;
  studentCount: number;
  updatedAt: string;
}

export interface OrgClassItem {
  id: string;
  code: string;
  name: string;
  entryYear: number;
  status: string;
  departmentId: string;
  departmentName: string;
  majorId: string;
  majorName: string;
  counselorId: string | null;
  counselorName: string;
  studentCount: number;
  courseCount: number;
  updatedAt: string;
}

export function listOrgDepartments(query: OrgListQuery = {}) {
  return apiRequest<PagePayload<OrgDepartmentItem>>("/org/departments", { query: { ...query } });
}

export function listOrgMajors(query: OrgListQuery = {}) {
  return apiRequest<PagePayload<OrgMajorItem>>("/org/majors", { query: { ...query } });
}

export function listOrgClasses(query: OrgListQuery = {}) {
  return apiRequest<PagePayload<OrgClassItem>>("/org/classes", { query: { ...query } });
}
