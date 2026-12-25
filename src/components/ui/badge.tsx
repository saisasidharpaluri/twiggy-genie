import * as React from "react";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "brand" | "outline" | "dark";
}

const variants: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-[#F3EDE3] text-[#5C5147]",
  success: "bg-[#ECF7F1] text-[#145C3B] border border-[#C6E8D5]",
  warning: "bg-[#FEF6E7] text-[#9A5207] border border-[#F5DCB0]",
  danger: "bg-[#FEF2F2] text-[#B42318] border border-[#F8CACA]",
  brand: "bg-[#FFF1EB] text-[#C93F10] border border-[#F9CBB7]",
  outline: "border border-[#E5DCCF] text-[#5C5147] bg-white",
  dark: "bg-[#1C1612] text-[#FAF7F2]",
};

export function Badge({
  className = "",
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.01em] ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
