import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function printableValue(value: unknown) {
  if (value === undefined || value === null) return "";
  return String(value);
}

export function maskIdCard(value: unknown) {
  const text = printableValue(value);
  if (!text) return "--";
  if (text.length <= 8) return "********";
  return text.replace(/^(.{4}).+(.{4})$/, "$1**********$2");
}

export function maskPhone(value: unknown) {
  const text = printableValue(value);
  if (!text) return "--";
  if (/^\d{11}$/.test(text)) return text.replace(/^(\d{3})\d{4}(\d{4})$/, "$1****$2");
  if (text.length <= 4) return "****";
  return `${text.slice(0, 3)}****${text.slice(-2)}`;
}

export function maskAddress(value: unknown) {
  const text = printableValue(value);
  if (!text) return "--";
  if (text.length <= 8) return "********";
  return `${text.slice(0, 6)}********${text.slice(-2)}`;
}

export function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

export function calcGradePoint(total: number) {
  if (total >= 90) return 4.0;
  if (total >= 85) return 3.7;
  if (total >= 80) return 3.3;
  if (total >= 75) return 3.0;
  if (total >= 70) return 2.7;
  if (total >= 65) return 2.3;
  if (total >= 60) return 2.0;
  return 0;
}
