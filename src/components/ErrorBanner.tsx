import { AlertCircle, RotateCw } from 'lucide-react';

interface ErrorBannerProps {
  title: string;
  message: string;
  requestUrl: string;
  onRetry: () => void;
  compact?: boolean;
}

export function ErrorBanner({
  title,
  message,
  requestUrl,
  onRetry,
  compact = false,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-rose-200 bg-rose-50/70 text-rose-950 ${
        compact ? 'p-4' : 'p-6 sm:p-8'
      }`}
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="space-y-1">
            <h2 className={`${compact ? 'text-sm' : 'text-base'} font-semibold text-rose-900`}>
              {title}
            </h2>
            <p className="text-sm leading-relaxed text-rose-800">{message}</p>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-rose-800">요청 주소</p>
            <p className="break-all rounded-lg border border-rose-200/80 bg-white px-3 py-2 font-mono text-xs text-slate-800">
              {requestUrl}
            </p>
          </div>

          <div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-rose-700 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700 whitespace-nowrap shrink-0"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              다시 시도
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
