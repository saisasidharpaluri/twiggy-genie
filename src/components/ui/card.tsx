import * as React from "react";

export function Card({
  className = "",
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-2xl border border-[#E9E1D5] bg-white shadow-[0_1px_2px_rgba(28,22,18,0.03),0_10px_28px_-18px_rgba(28,22,18,0.16)] ${className}`}
      {...props}
    />
  );
}
