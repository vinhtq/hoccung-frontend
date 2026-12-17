/* eslint-disable @next/next/no-img-element */
export function Logo({ white = false, className = "h-9" }: { white?: boolean; className?: string }) {
  return (
    <img
      src={white ? "/brand/hoccung-horizontal-white.svg" : "/brand/hoccung-horizontal-color.svg"}
      alt="Học cùng"
      className={className}
    />
  );
}

export function Mark({ className = "h-8 w-8" }: { className?: string }) {
  return <img src="/brand/hoccung-mark-color.svg" alt="" aria-hidden className={className} />;
}
