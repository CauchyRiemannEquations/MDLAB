import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-9 w-full rounded-xl border border-[#cdd9e5] bg-white px-3 py-1.5 text-sm text-[#131b2e] shadow-2xs transition-colors placeholder:text-[#7f8c9a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#cce5ff] focus-visible:border-[#006194] disabled:cursor-not-allowed disabled:bg-[#f2f6fa] disabled:opacity-60",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[84px] w-full rounded-xl border border-[#cdd9e5] bg-white px-3.5 py-2.5 text-sm text-[#131b2e] shadow-2xs transition-colors placeholder:text-[#7f8c9a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#cce5ff] focus-visible:border-[#006194] disabled:cursor-not-allowed disabled:bg-[#f2f6fa] disabled:opacity-60",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export function Badge({
  className,
  variant = "default",
  children,
}: {
  className?: string;
  variant?: "default" | "indigo" | "teal" | "amber" | "emerald" | "rose";
  children: React.ReactNode;
}) {
  const styles: Record<string, string> = {
    default: "bg-[#eef4f9] text-[#3f4850] border-[#d5e0ea]",
    indigo: "bg-[#cce5ff]/60 text-[#004b73] border-[#93ccff]/60",
    teal: "bg-[#71f8e4]/40 text-[#005048] border-[#4fdbc8]/60",
    amber: "bg-[#ffdcc0]/55 text-[#6b3b00] border-[#ffb875]/60",
    emerald: "bg-[#d1fae5]/70 text-[#065f46] border-[#6ee7b7]/60",
    rose: "bg-[#ffdad6]/70 text-[#93000a] border-[#ffb4ab]/60",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
