import { Moon, Sparkles, Sun, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts/ThemeContext";
import { Button } from "@/components/ui/button";
import { runViewTransition } from "@/lib/view-transition";

export function ThemeToggle() {
  const { theme, appearance, setAppearance, toggleTheme } = useTheme();
  const dark = theme === "dark";
  const glass = appearance === "glass";
  return (
    <div className={cn("theme-toggle flex items-center gap-1 border border-[var(--border)] bg-[var(--card)] p-1 shadow-sm", glass ? "rounded-full" : "rounded-[8px]")}>
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label={dark ? "切换到日间模式" : "切换到夜间模式"}
        onClick={() => runViewTransition(toggleTheme)}
        className={cn(
          "theme-toggle-button relative h-8 w-8 overflow-hidden border-0 bg-transparent",
          glass ? "rounded-full" : "rounded-[6px]",
          dark && "is-active"
        )}
      >
        <span
          className={cn(
            "absolute inset-1 rounded-full border border-dashed border-[var(--border)] transition-transform duration-300",
            dark ? "rotate-45 scale-90" : "rotate-0 scale-100"
          )}
        />
        {dark ? <Moon className="relative h-4 w-4 text-[var(--accent)]" /> : <Sun className="relative h-4 w-4" />}
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="icon"
        aria-label={glass ? "切换到经典界面风格" : "切换到清瓷墨白界面风格"}
        onClick={() => runViewTransition(() => setAppearance(glass ? "classic" : "glass"))}
        className={cn(
          "theme-toggle-button relative h-8 w-8 overflow-hidden border-0 bg-transparent",
          glass ? "rounded-full" : "rounded-[6px]",
          glass && "is-active"
        )}
      >
        <span className={cn("theme-toggle-glow absolute inset-0 opacity-0 transition-opacity", glass && "opacity-100")} />
        <Sparkles className="relative h-4 w-4" />
      </Button>
    </div>
  );
}

export function NothingSignal({
  label,
  value,
  tone = "default"
}: {
  label: string;
  value: string | number;
  tone?: "default" | "red";
}) {
  return (
    <div className="nothing-signal grid min-w-[112px] gap-0.5 rounded-[8px] border border-[var(--border)] bg-[var(--card)] p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black tracking-normal text-[var(--muted)]">{label}</span>
        <span className={cn("h-1.5 w-1.5 rounded-full", tone === "red" ? "bg-[var(--accent)]" : "bg-[var(--foreground)]")} />
      </div>
      <b className="font-mono-num text-[18px] leading-none text-[var(--foreground)]">{value}</b>
    </div>
  );
}

export function NothingStatusRail({
  items
}: {
  items: Array<{ label: string; value: string | number; red?: boolean }>;
}) {
  return (
    <div className="nothing-rail flex flex-wrap items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--card)] p-2">
      <div className="grid h-9 w-9 place-items-center rounded-[6px] bg-[var(--foreground)] text-[var(--card)]">
        <Zap className="h-4 w-4" />
      </div>
      {items.map((item) => (
        <NothingSignal key={item.label} label={item.label} value={item.value} tone={item.red ? "red" : "default"} />
      ))}
    </div>
  );
}

export function NothingDivider({ label }: { label: string }) {
  return (
    <div className="my-1 grid grid-cols-[auto_1fr] items-center gap-3 text-[10px] font-black tracking-normal text-[var(--muted)]">
      <span>{label}</span>
      <span className="h-px bg-[repeating-linear-gradient(90deg,var(--border)_0_4px,transparent_4px_8px)]" />
    </div>
  );
}
