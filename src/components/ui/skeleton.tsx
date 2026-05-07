import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton-pulse rounded-[6px] border border-[var(--border)] bg-[var(--surface-2)]", className)} />;
}
