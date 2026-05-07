import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";

export interface PermissionItem {
  id: string;
  code: string;
  name: string;
  module: string;
  action: string;
  riskLevel: number;
}

export interface RoleItem {
  id: string;
  code: string;
  name: string;
  description: string;
  isSystem?: boolean;
  permissions: PermissionItem[];
}

export interface SaveRolePayload {
  code?: string;
  name?: string;
  description?: string;
  permissionIds?: string[];
}

export function listRoles(query: { page?: number; pageSize?: number; q?: string } = {}) {
  return apiRequest<PagePayload<RoleItem>>("/roles", { query });
}

export function listPermissions(query: { page?: number; pageSize?: number; q?: string } = {}) {
  return apiRequest<PagePayload<PermissionItem>>("/permissions", { query });
}

export function getRolePermissionPreview(id: string) {
  return apiRequest<{
    role: { id: string; code: string; name: string };
    permissions: PermissionItem[];
    dataScopes: Array<{ id: string; scopeType: string; scopeValue: string | null }>;
    fieldPermissions: Array<{ id: string; fieldKey: string; canView: boolean; canEdit: boolean }>;
  }>(`/roles/${id}/permission-preview`);
}

export function createRole(payload: SaveRolePayload) {
  return apiRequest<RoleItem, SaveRolePayload>("/roles", {
    method: "POST",
    body: payload
  });
}

export function updateRole(id: string, payload: SaveRolePayload) {
  return apiRequest<RoleItem, SaveRolePayload>(`/roles/${id}`, {
    method: "PATCH",
    body: payload
  });
}

export function updateRolePermissions(id: string, permissionIds: string[]) {
  return apiRequest<unknown, { permissionIds: string[] }>(`/roles/${id}/permissions`, {
    method: "PATCH",
    body: { permissionIds }
  });
}

export function deleteRole(id: string) {
  return apiRequest<{ deleted: true }>(`/roles/${id}`, { method: "DELETE" });
}
