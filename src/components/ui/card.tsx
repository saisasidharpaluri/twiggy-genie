import * as React from "react";

export function Card({
  className = "",
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-2xl border border-[#E9EAEE] bg-white shadow-[0_1px_2px_rgba(2,6,12,0.03),0_6px_20px_-10px_rgba(2,6,12,0.08)] ${className}`}
      {...props}
    />
  );
}
