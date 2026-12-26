import { cn } from "@/lib/utils";

interface TaskFlowLogoProps {
  className?: string;
}

export function TaskFlowLogo({ className }: TaskFlowLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-7 shrink-0", className)}
    >
      <rect width="32" height="32" rx="8" fill="#0F766E" />
      <rect x="6.5" y="7.5" width="5" height="17" rx="1.5" fill="#FFFFFF" />
      <rect x="13.5" y="7.5" width="5" height="11.5" rx="1.5" fill="#99F6E4" />
      <rect x="20.5" y="7.5" width="5" height="6.5" rx="1.5" fill="#5EEAD4" />
      <path
        d="M15.5 22.5L18.2 25L24.5 18.2"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
