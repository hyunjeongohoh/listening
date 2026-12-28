import { useEffect, useState } from 'react';
import { ImageOff, RotateCw } from 'lucide-react';

interface ProblemImageProps {
  src: string;
  alt: string;
  maxHeightClass?: string;
}

export function ProblemImage({
  src,
  alt,
  maxHeightClass = 'max-h-[420px]',
}: ProblemImageProps) {
  const [hasError, setHasError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
        <div className="mx-auto flex max-w-md flex-col items-center gap-2.5">
          <ImageOff className="h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-800">그림 자료를 불러오지 못했습니다</p>
          <p className="w-full break-all rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-[11px] text-slate-600">
            {src}
          </p>
          <button
            type="button"
            onClick={() => {
              setHasError(false);
              setRetryToken((prev) => prev + 1);
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            다시 시도
          </button>
        </div>
      </div>
    );
  }

  return (
    <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white p-3">
      <img
        key={`${src}-${retryToken}`}
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setHasError(true)}
        className={`mx-auto w-auto ${maxHeightClass} rounded-lg object-contain`}
      />
    </figure>
  );
}
