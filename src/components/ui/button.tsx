import * as React from "react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-[#E8501A] text-white hover:bg-[#C93F10] active:scale-[0.99] disabled:bg-[#E8501A]/40 shadow-[0_1px_2px_rgba(232,80,26,0.28),0_6px_16px_-6px_rgba(232,80,26,0.45)]",
  secondary:
    "bg-[#1C1612] text-[#FAF7F2] hover:bg-[#2E251F] active:scale-[0.99] disabled:bg-[#1C1612]/35 shadow-sm",
  outline:
    "border border-[#DFD5C7] bg-white text-[#1C1612] hover:bg-[#FAF7F2] hover:border-[#CBBDA9] disabled:text-[#A39689] shadow-[0_1px_2px_rgba(28,22,18,0.04)]",
  danger:
    "bg-[#B91C1C] text-white hover:bg-[#991B1B] active:scale-[0.99] disabled:bg-red-300 shadow-sm",
  ghost:
    "text-[#5C5147] hover:bg-[#EFE8DD] hover:text-[#1C1612] disabled:text-[#B5A89B]",
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "px-3 py-1.5 text-xs rounded-lg",
  md: "px-4 py-2 text-sm rounded-xl",
  lg: "px-5 py-2.5 text-sm rounded-xl",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = "",
      variant = "primary",
      size = "md",
      type = "button",
      ...props
    },
    ref
  ) => (
    <button
      ref={ref}
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 font-semibold tracking-[-0.01em] transition-all duration-150 cursor-pointer disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#E8501A]/35 focus:ring-offset-1 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    />
  )
);

Button.displayName = "Button";
