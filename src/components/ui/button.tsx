import * as React from "react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost" | "success";
  size?: "sm" | "md" | "lg";
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-[#FC8019] text-white hover:bg-[#E46E0D] active:scale-[0.98] disabled:bg-[#FC8019]/40 shadow-[0_2px_8px_rgba(252,128,25,0.28)]",
  secondary:
    "bg-[#02060C] text-white hover:bg-[#1E222B] active:scale-[0.98] disabled:bg-[#02060C]/35 shadow-xs",
  success:
    "bg-[#1BA672] text-white hover:bg-[#158B5F] active:scale-[0.98] disabled:bg-[#1BA672]/40 shadow-[0_2px_8px_rgba(27,166,114,0.25)]",
  outline:
    "border border-[#D4D5D9] bg-white text-[#02060C] hover:bg-[#F6F6F8] hover:border-[#B5B7BE] disabled:text-[#93959F]",
  danger:
    "bg-[#DC2626] text-white hover:bg-[#B91C1C] active:scale-[0.98] disabled:bg-red-300",
  ghost:
    "text-[#3D4152] hover:bg-[#F0F1F4] hover:text-[#02060C] disabled:text-[#A9ABB2]",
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
      className={`inline-flex items-center justify-center gap-1.5 font-bold tracking-[-0.01em] transition-all duration-150 cursor-pointer disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#FC8019]/35 focus:ring-offset-1 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    />
  )
);

Button.displayName = "Button";
