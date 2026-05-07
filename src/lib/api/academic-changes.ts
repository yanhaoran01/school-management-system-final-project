import type { ApprovalRecord, Student } from "@/types";
import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";

export type AcademicChangeItem = ApprovalRecord & {
  uuid: string;
  statusCode: string;
  student: Student;
};

export function listAcademicChanges(query: { page?: number; pageSize?: number; q?: string } = {}) {
  return apiRequest<PagePayload<AcademicChangeItem>>("/academic-changes", { query });
}

export function listStudentAcademicChanges(id: string, query: { page?: number; pageSize?: number } = {}) {
  return apiRequest<PagePayload<AcademicChangeItem>>(`/academic-changes/student/${id}`, { query });
}

export function submitAcademicChangeAction(
  id: string,
  payload: { action: "通过" | "驳回" | "转交" | "撤销"; comment?: string }
) {
  return apiRequest<AcademicChangeItem, typeof payload>(`/academic-changes/${id}/action`, {
    method: "PATCH",
    body: payload
  });
}
