import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-white shadow-sm hover:brightness-105 disabled:opacity-60",
  secondary: "bg-white text-ink border border-line hover:bg-violet-50 disabled:opacity-60",
  ghost: "text-violet hover:bg-violet-50 disabled:opacity-60",
  danger: "bg-white text-bad border border-bad-bg hover:bg-bad-bg disabled:opacity-60",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:cursor-not-allowed",
        size === "sm" && "h-9 px-4 text-sm",
        size === "md" && "h-11 px-5 text-[15px]",
        size === "lg" && "h-12 px-6 text-base",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
