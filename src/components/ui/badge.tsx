import * as React from "react";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "brand" | "outline" | "dark";
}

const variants: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-[#F2F3F5] text-[#3D4152]",
  success: "bg-[#E8F8F1] text-[#117A53] border border-[#C1EBD9]",
  warning: "bg-[#FFF5E8] text-[#B85A00] border border-[#FCD9B3]",
  danger: "bg-[#FEF2F2] text-[#C81E1E] border border-[#FBD5D5]",
  brand: "bg-[#FFF3EA] text-[#D85F00] border border-[#FED3B0]",
  outline: "border border-[#E2E4E9] text-[#3D4152] bg-white",
  dark: "bg-[#02060C] text-white",
};

export function Badge({
  className = "",
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-bold tracking-[0.01em] ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
