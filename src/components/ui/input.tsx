import * as React from "react";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className = "", ...props }, ref) => (
  <input
    ref={ref}
    className={`w-full rounded-xl border border-[#D4D5D9] bg-white px-3.5 py-2.5 text-sm text-[#02060C] placeholder:text-[#93959F] transition-all focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/20 disabled:bg-[#F2F3F5] disabled:text-[#93959F] ${className}`}
    {...props}
  />
));

Input.displayName = "Input";
