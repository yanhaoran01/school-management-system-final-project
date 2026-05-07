import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { guardedClick } from "@/lib/runtime-guard";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[6px] text-[13px] font-semibold transition-[background,color,border,opacity,transform,box-shadow] duration-180 hover:-translate-y-px active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--foreground)] disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variant: {
        default: "bg-[var(--foreground)] text-[var(--card)] hover:shadow-[0_10px_24px_-18px_var(--foreground)]",
        secondary: "border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--surface-2)]",
        ghost: "text-[var(--ink-soft)] hover:bg-[var(--surface-2)]",
        outline: "border border-[var(--foreground)] bg-transparent text-[var(--foreground)] hover:bg-[var(--foreground)] hover:text-[var(--card)]",
        destructive: "bg-[var(--accent)] text-white hover:shadow-[0_10px_24px_-18px_var(--accent)]"
      },
      size: {
        default: "h-9 px-3",
        sm: "h-8 px-2.5 text-[12px]",
        lg: "h-10 px-4",
        icon: "h-9 w-9"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = "button", onClick, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const safeOnClick = guardedClick(onClick, "按钮操作失败，请重试");
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...(asChild ? { ...props, onClick: safeOnClick } : { type, onClick: safeOnClick, ...props })} />;
  }
);
Button.displayName = "Button";

export { buttonVariants };
