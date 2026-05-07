import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-5",
  {
    variants: {
      variant: {
        default: "border-[#D6D6D0] bg-white text-[#2E2E2A]",
        red: "border-[#D71920]/25 bg-[#D71920]/8 text-[#D71920]",
        black: "border-[#111111] bg-[#111111] text-white",
        muted: "border-[#E5E5E0] bg-[#F4F4F0] text-[#6F6F68]",
        warning: "border-[#8C5A00]/25 bg-[#FFF5D8] text-[#7A4B00]",
        success: "border-[#0E6B3C]/20 bg-[#E9F7EF] text-[#0E6B3C]"
      }
    },
    defaultVariants: {
      variant: "default"
    }
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
