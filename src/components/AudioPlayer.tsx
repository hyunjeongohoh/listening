import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatTime } from '../lib/bank';
import { ErrorBanner } from './ErrorBanner';

export interface AudioPlayerHandle {
  restartAtRate: (rate: number) => void;
  pause: () => void;
  resetToNormal: () => void;
}

interface AudioPlayerProps {
  src: string;
  label?: string;
  compact?: boolean;
  /** Displayed externally when stage dictates speed; internal audio.playbackRate stays synced */
  forcedRateLabel?: number | null;
}

const SPEED_OPTIONS = [0.8, 1.0, 1.2, 1.5];

export const AudioPlayer = forwardRef<AudioPlayerHandle, AudioPlayerProps>(
  function AudioPlayer(
    { src, label = '듣기 음원 재생기', compact = false, forcedRateLabel = null },
    ref,
  ) {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const pendingPlayRateRef = useRef<number | null>(null);

    const [reloadToken, setReloadToken] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [playbackRate, setPlaybackRate] = useState(1.0);
    const [isLooping, setIsLooping] = useState(false);
    const [autoplayBlocked, setAutoplayBlocked] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
        audio.playbackRate = 1.0;
      }
      pendingPlayRateRef.current = null;
      setIsPlaying(false);
      setIsLoading(true);
      setCurrentTime(0);
      setDuration(0);
      setPlaybackRate(1.0);
      setAutoplayBlocked(false);
      setErrorMessage(null);
    }, [src, reloadToken]);

    useEffect(() => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.playbackRate = playbackRate;
    }, [playbackRate, src, reloadToken]);

    useEffect(() => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.loop = isLooping;
    }, [isLooping, src, reloadToken]);

    const playFromStartAtRate = (rate: number) => {
      setPlaybackRate(rate);
      setAutoplayBlocked(false);
      setErrorMessage(null);

      const audio = audioRef.current;
      if (!audio) {
        pendingPlayRateRef.current = rate;
        return;
      }

      try {
        audio.pause();
        audio.playbackRate = rate;
        audio.currentTime = 0;
        setCurrentTime(0);
      } catch {
        // Ignore seek errors before metadata is loaded
        pendingPlayRateRef.current = rate;
      }

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            pendingPlayRateRef.current = null;
            setAutoplayBlocked(false);
            setIsPlaying(true);
          })
          .catch((err: unknown) => {
            const name = err instanceof DOMException ? err.name : '';
            if (name === 'AbortError') {
              return;
            }
            setIsPlaying(false);
            if (name === 'NotAllowedError') {
              setAutoplayBlocked(true);
            } else {
              // On slow network or blocked autoplay fallback, show retry button
              setAutoplayBlocked(true);
            }
          });
      }
    };

    useImperativeHandle(ref, () => ({
      restartAtRate(rate: number) {
        playFromStartAtRate(rate);
      },
      pause() {
        pendingPlayRateRef.current = null;
        setAutoplayBlocked(false);
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
        }
        setIsPlaying(false);
      },
      resetToNormal() {
        pendingPlayRateRef.current = null;
        setAutoplayBlocked(false);
        setPlaybackRate(1.0);
        setCurrentTime(0);
        setIsPlaying(false);
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.playbackRate = 1.0;
          try {
            audio.currentTime = 0;
          } catch {
            // Ignore before metadata
          }
        }
      },
    }));

    const handleTogglePlay = async () => {
      const audio = audioRef.current;
      if (!audio || errorMessage) return;

      if (isPlaying) {
        audio.pause();
        return;
      }

      setAutoplayBlocked(false);
      try {
        audio.playbackRate = playbackRate;
        await audio.play();
      } catch {
        setIsPlaying(false);
        setAutoplayBlocked(true);
      }
    };

    const handleSeek = (nextTime: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const clamped = Math.max(0, Math.min(duration || 0, nextTime));
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    };

    const handleSkip = (deltaSeconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const max = duration || audio.duration || 0;
      const next = Math.max(0, Math.min(max, audio.currentTime + deltaSeconds));
      audio.currentTime = next;
      setCurrentTime(next);
    };

    const handleRetryLoad = () => {
      setReloadToken((prev) => prev + 1);
    };

    const progressPercent =
      duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

    if (errorMessage) {
      return (
        <ErrorBanner
          title="음원을 불러오지 못했습니다"
          message={errorMessage}
          requestUrl={src}
          onRetry={handleRetryLoad}
          compact
        />
      );
    }

    const activeRateText = (forcedRateLabel ?? playbackRate).toFixed(1);

    return (
      <div
        className={`rounded-xl border border-slate-200 bg-slate-50/80 ${
          compact ? 'p-4' : 'p-5'
        }`}
        aria-label={label}
      >
        {/* Only the active item's audio element is mounted; metadata loads without preloading other items */}
        <audio
          key={`${src}-${reloadToken}`}
          ref={audioRef}
          src={src}
          preload="metadata"
          onLoadStart={() => setIsLoading(true)}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            setDuration(Number.isFinite(el.duration) ? el.duration : 0);
            el.playbackRate = pendingPlayRateRef.current ?? playbackRate;
            el.loop = isLooping;
            setIsLoading(false);

            if (pendingPlayRateRef.current !== null) {
              const rate = pendingPlayRateRef.current;
              pendingPlayRateRef.current = null;
              el.currentTime = 0;
              el.playbackRate = rate;
              const p = el.play();
              if (p && typeof p.catch === 'function') {
                p.catch(() => setAutoplayBlocked(true));
              }
            }
          }}
          onCanPlay={() => setIsLoading(false)}
          onWaiting={() => setIsLoading(true)}
          onPlaying={() => {
            setIsLoading(false);
            setIsPlaying(true);
            setAutoplayBlocked(false);
          }}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onError={() => {
            setIsLoading(false);
            setIsPlaying(false);
            setAutoplayBlocked(false);
            setErrorMessage('선택한 문항의 음원 파일에 접근하지 못했습니다.');
          }}
        />

        <div className="flex flex-col gap-3.5">
          {autoplayBlocked && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-amber-900">
                <VolumeX className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  브라우저 정책으로 자동 재생이 차단되었습니다. 버튼을 눌러{' '}
                  <strong className="font-mono">{activeRateText}×</strong> 배속으로 다시 들어 보세요.
                </span>
              </div>
              <button
                type="button"
                onClick={() => playFromStartAtRate(playbackRate)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-800 whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                다시 듣기
              </button>
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? '음원 일시정지' : '음원 재생'}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-700 text-white transition-colors duration-150 hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              {isPlaying ? (
                <Pause className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Play className="ml-0.5 h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 truncate">
                  <Volume2
                    className="h-3.5 w-3.5 shrink-0 text-slate-500"
                    aria-hidden="true"
                  />
                  {isLoading && !isPlaying
                    ? '음원 준비 중'
                    : isPlaying
                      ? `재생 중 · ${playbackRate.toFixed(1)}×`
                      : `대기 · ${playbackRate.toFixed(1)}×`}
                </span>
                <span className="font-mono tabular-nums text-slate-600 whitespace-nowrap shrink-0">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 0}
                step={0.1}
                value={duration > 0 ? currentTime : 0}
                onChange={(e) => handleSeek(Number(e.target.value))}
                disabled={duration <= 0}
                aria-label="재생 위치 이동"
                className="audio-scrubber w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                style={{
                  background: `linear-gradient(to right, #1d4ed8 0%, #1d4ed8 ${progressPercent}%, #cbd5e1 ${progressPercent}%, #cbd5e1 100%)`,
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => playFromStartAtRate(playbackRate)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-200/70 whitespace-nowrap shrink-0"
                aria-label="처음부터 다시 듣기"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                다시 듣기
              </button>
              <button
                type="button"
                onClick={() => handleSkip(-5)}
                disabled={duration <= 0}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-200/70 disabled:opacity-40 whitespace-nowrap shrink-0"
                aria-label="5초 뒤로"
              >
                -5초
              </button>
              <button
                type="button"
                onClick={() => handleSkip(5)}
                disabled={duration <= 0}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-200/70 disabled:opacity-40 whitespace-nowrap shrink-0"
                aria-label="5초 앞으로"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                +5초
              </button>
              <button
                type="button"
                onClick={() => setIsLooping((prev) => !prev)}
                aria-pressed={isLooping}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                  isLooping
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                반복
              </button>
            </div>

            <div
              className="flex items-center gap-1 rounded-lg bg-slate-200/60 p-0.5"
              role="group"
              aria-label="재생 속도"
            >
              {SPEED_OPTIONS.map((rate) => {
                const active = Math.abs(playbackRate - rate) < 0.01;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    aria-pressed={active}
                    className={`min-h-[30px] rounded-md px-2 py-1 font-mono text-xs tabular-nums transition-colors duration-150 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white font-medium text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {rate.toFixed(1)}×
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  },
);
