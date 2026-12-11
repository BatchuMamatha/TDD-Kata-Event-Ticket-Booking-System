import { AlertCircle } from 'lucide-react';

interface ErrorBannerProps {
  message: string | null;
  className?: string;
}

export function ErrorBanner({ message, className = '' }: ErrorBannerProps) {
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className={`flex items-center gap-2 rounded-xl border-2 border-[var(--ink)] bg-[#ffe4ec] px-4 py-3 text-sm font-semibold text-[#9d0b3a] ${className}`}
    >
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
