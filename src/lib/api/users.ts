import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";
import type { RoleItem } from "@/lib/api/roles-permissions";

export interface UserItem {
  id: string;
  email: string;
  name: string;
  isActive: boolean;
  departmentId?: string | null;
  classId?: string | null;
  teacherId?: string | null;
  studentId?: string | null;
  parentStudentId?: string | null;
  avatarUrl?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
  department?: { id: string; code: string; name: string } | null;
  class?: { id: string; code: string; name: string } | null;
  teacher?: { id: string; employeeNo: string; name: string; email: string } | null;
  student?: { id: string; studentNo: string; name: string } | null;
  parentStudent?: { id: string; studentNo: string; name: string } | null;
  roles: RoleItem[];
}

export interface SaveUserPayload {
  email?: string;
  password?: string;
  name?: string;
  isActive?: boolean;
  departmentId?: string | null;
  classId?: string | null;
  teacherId?: string | null;
  studentId?: string | null;
  parentStudentId?: string | null;
  avatarUrl?: string | null;
  roleIds?: string[];
}

export interface UserAccessPreview {
  account: {
    id: string;
    email: string;
    name: string;
    isActive: boolean;
    lastLoginAt?: string | null;
    createdAt: string;
    updatedAt: string;
    binding: string;
    department?: { id: string; code: string; name: string } | null;
    class?: { id: string; code: string; name: string } | null;
    teacher?: { id: string; employeeNo: string; name: string; email: string } | null;
    student?: { id: string; studentNo: string; name: string } | null;
    parentStudent?: { id: string; studentNo: string; name: string } | null;
  };
  roles: Array<{ id: string; code: string; name: string; description?: string | null; isSystem?: boolean }>;
  permissions: Array<{ id: string; code: string; name: string; module: string; action: string; riskLevel: number }>;
  dataScopes: Array<{
    id: string;
    roleCode: string;
    scopeType: string;
    scopeValue?: string | null;
    department?: { id: string; code: string; name: string } | null;
    major?: { id: string; code: string; name: string } | null;
    class?: { id: string; code: string; name: string } | null;
  }>;
  visibleAreas: Array<{ label: string; path: string; allowed: boolean }>;
  security: {
    successfulLoginCount: number;
    failedLoginCount: number;
    lastLoginAt?: string | null;
    challengeRequired: boolean;
  };
}

export function listUsers(query: { page?: number; pageSize?: number; q?: string } = {}) {
  return apiRequest<PagePayload<UserItem>>("/users", { query });
}

export function getUserAccessPreview(id: string) {
  return apiRequest<UserAccessPreview>(`/users/${id}/access-preview`);
}

export function createUser(payload: SaveUserPayload) {
  return apiRequest<UserItem, SaveUserPayload>("/users", {
    method: "POST",
    body: payload
  });
}

export function updateUser(id: string, payload: SaveUserPayload) {
  return apiRequest<UserItem, SaveUserPayload>(`/users/${id}`, {
    method: "PATCH",
    body: payload
  });
}

export function deleteUser(id: string) {
  return apiRequest<{ deleted: true }>(`/users/${id}`, { method: "DELETE" });
}
