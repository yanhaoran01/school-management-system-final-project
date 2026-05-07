import { apiRequest } from "@/lib/api/client";

export type DailyModuleKey = "rewards" | "dorms" | "fees" | "internships";

export interface DailySummaryItem {
  label: string;
  value: string | number;
  tone?: "black" | "red" | "muted";
}

export interface DailyRecordItem {
  id: string;
  title: string;
  owner: string;
  target: string;
  status: string;
  amount?: string;
  updatedAt: string;
  note: string;
}

export interface DailyModuleData {
  summaries: DailySummaryItem[];
  rows: DailyRecordItem[];
}

export function getDailyModule(module: DailyModuleKey, query: { page?: number; pageSize?: number; q?: string } = {}) {
  return apiRequest<DailyModuleData>(`/daily/${module}`, { query });
}

export function exportDailyModule(module: DailyModuleKey, query: { q?: string } = {}) {
  return apiRequest<DailyRecordItem[]>(`/daily/${module}/export`, { query });
}
