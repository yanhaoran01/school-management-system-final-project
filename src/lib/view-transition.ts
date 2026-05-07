import type { MouseEvent } from "react";
import { flushSync } from "react-dom";
import { preloadRoute } from "@/lib/route-preload";
import { reportRuntimeError } from "@/lib/runtime-guard";

let transitionRunning = false;
const ROUTE_PRELOAD_TIMEOUT_MS = 300;

function timeout(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function shouldReduceMotion() {
  if (typeof document === "undefined") return true;
  return document.documentElement.dataset.motion === "reduced";
}

function commitViewUpdate(update: () => void) {
  try {
    flushSync(update);
  } catch (error) {
    reportRuntimeError(error, "页面切换失败，请重试");
  }
}

export function runViewTransition(update: () => void) {
  if (
    typeof document === "undefined" ||
    typeof document.startViewTransition !== "function" ||
    shouldReduceMotion() ||
    transitionRunning
  ) {
    commitViewUpdate(update);
    return;
  }

  try {
    transitionRunning = true;
    document.documentElement.classList.add("is-view-transitioning");
    const transition = document.startViewTransition(() => {
      commitViewUpdate(update);
    });

    void transition.finished
      .catch((error) => {
        console.warn("View transition finished with a fallback.", error);
      })
      .finally(() => {
        transitionRunning = false;
        document.documentElement.classList.remove("is-view-transitioning");
      });
  } catch (error) {
    transitionRunning = false;
    document.documentElement.classList.remove("is-view-transitioning");
    commitViewUpdate(update);
    console.warn("View transition fell back to a normal update.", error);
  }
}

export async function runRouteTransition(path: string, update: () => void) {
  try {
    await Promise.race([preloadRoute(path), timeout(ROUTE_PRELOAD_TIMEOUT_MS)]);
  } catch {
    // Keep navigation responsive if a preload request fails; React Router/Suspense will handle the real load.
  }
  runViewTransition(update);
}

export function isPlainNavigationClick(event: MouseEvent<HTMLElement>) {
  return event.button === 0 && !event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey;
}
