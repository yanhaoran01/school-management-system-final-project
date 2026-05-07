import { apiRequest } from "@/lib/api/client";
import type { PagePayload } from "@/lib/api/types";

export type NotificationPriorityCode = "NORMAL" | "IMPORTANT" | "URGENT";
export type NotificationStatusCode = "DRAFT" | "PUBLISHED" | "REVOKED";

export interface NotificationItem {
  id: string;
  noticeNo: string;
  title: string;
  content: string;
  scope: string;
  priority: NotificationPriorityCode;
  status: NotificationStatusCode;
  publisher: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  receiverCount: number;
  readCount: number;
  unreadCount: number;
  readRate: number;
  canManage: boolean;
  hasRead: boolean;
}

export interface NotificationSummary {
  total: number;
  urgent: number;
  important: number;
  normal: number;
  draft: number;
  published: number;
  revoked: number;
  delivered: number;
  read: number;
  unread: number;
  readRate: number;
}

export interface NotificationReadExportRow {
  noticeNo: string;
  title: string;
  scope: string;
  priority: NotificationPriorityCode;
  status: NotificationStatusCode;
  publishedAt: string | null;
  receiverName: string;
  receiverEmail: string;
  receiverRoles: string;
  deliveryStatus: string;
  deliveredAt: string | null;
  readAt: string | null;
  readStatus: "READ" | "UNREAD";
}

export function listNotifications(
  query: { page?: number; pageSize?: number; q?: string; priority?: NotificationPriorityCode; status?: NotificationStatusCode; scope?: string } = {}
) {
  return apiRequest<PagePayload<NotificationItem>>("/notifications", { query });
}

export function getNotificationSummary(
  query: { q?: string; priority?: NotificationPriorityCode; status?: NotificationStatusCode; scope?: string } = {}
) {
  return apiRequest<NotificationSummary>("/notifications/summary", { query });
}

export function publishNotification(payload: {
  title: string;
  content: string;
  scope: string;
  priority: NotificationPriorityCode;
  targetRoles?: string[];
}) {
  return apiRequest<NotificationItem, typeof payload>("/notifications", { method: "POST", body: payload });
}

export function pushNotification(id: string, payload: { targetRoles?: string[] } = {}) {
  return apiRequest<{ notificationId: string; pushed: number; targetRoles: string[] }, typeof payload>(`/notifications/${id}/push`, {
    method: "POST",
    body: payload
  });
}

export function markNotificationRead(id: string) {
  return apiRequest<NotificationItem>(`/notifications/${id}/read`, { method: "POST" });
}

export function exportNotificationReads(
  query: { q?: string; priority?: NotificationPriorityCode; status?: NotificationStatusCode; scope?: string } = {}
) {
  return apiRequest<NotificationReadExportRow[]>("/notifications/reads/export", { query });
}
