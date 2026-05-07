import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";

export interface AuditLogRecord {
  id: string;
  action: string;
  actorId?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  details?: Record<string, unknown> | null;
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
  path?: string | null;
  method?: string | null;
  createdAt: string;
  updatedAt: string;
}

export function listAuditLogs(query: { page?: number; pageSize?: number; q?: string } = {}) {
  return apiRequest<PagePayload<AuditLogRecord>>("/audit-logs", { query });
}
