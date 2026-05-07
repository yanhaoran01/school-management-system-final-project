import type { MouseEvent } from "react";
import { toast } from "sonner";

let lastRuntimeMessage = "";
let lastRuntimeAt = 0;

export function getErrorMessage(error: unknown, fallback = "操作失败，请稍后重试") {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return fallback;
}

export function reportRuntimeError(error: unknown, fallback?: string) {
  const message = getErrorMessage(error, fallback);
  const now = Date.now();

  if (message === lastRuntimeMessage && now - lastRuntimeAt < 1200) return;
  lastRuntimeMessage = message;
  lastRuntimeAt = now;

  console.error("Handled UI runtime error", error);
  toast.error(message);
}

export function runSafeAction(action: () => void | Promise<void>, fallback?: string) {
  try {
    const result = action();
    if (result && typeof (result as Promise<void>).catch === "function") {
      void (result as Promise<void>).catch((error) => reportRuntimeError(error, fallback));
    }
  } catch (error) {
    reportRuntimeError(error, fallback);
  }
}

export function guardedClick<TElement extends HTMLElement>(
  handler: ((event: MouseEvent<TElement>) => void | Promise<void>) | undefined,
  fallback?: string
) {
  if (!handler) return undefined;

  return (event: MouseEvent<TElement>) => {
    runSafeAction(() => handler(event), fallback);
  };
}
