import * as React from "react";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className = "", ...props }, ref) => (
  <input
    ref={ref}
    className={`w-full rounded-xl border border-[#E2D8C9] bg-white px-3.5 py-2.5 text-sm text-[#1C1612] placeholder:text-[#9D8F82] transition-all focus:border-[#E8501A] focus:outline-none focus:ring-3 focus:ring-[#E8501A]/15 disabled:bg-[#F5F0E8] disabled:text-[#8E8175] ${className}`}
    {...props}
  />
));

Input.displayName = "Input";
