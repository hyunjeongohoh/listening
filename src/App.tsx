import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { ErrorBanner } from './components/ErrorBanner';
import { HomeSetup } from './components/HomeSetup';
import {
  PracticeWorkspace,
  type QuestionOutcome,
  type SessionOutcome,
} from './components/PracticeWorkspace';
import { ResultsSummary } from './components/ResultsSummary';
import {
  BANK_JSON_URL,
  BankFetchError,
  SOURCE_ZIP_URL,
  fetchListeningBank,
  filterListeningItems,
  pickPracticeSet,
} from './lib/bank';
import type {
  BankResponse,
  DifficultyFilter,
  GradeFilter,
  ListeningItem,
  PracticeQuestionKind,
} from './types/listening';

type AppView = 'setup' | 'practice';
type SessionPhase = 'original' | 'variant' | 'summary';

const SESSION_SIZE = 10;

export default function App() {
  const [bank, setBank] = useState<BankResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<{
    message: string;
    requestUrl: string;
  } | null>(null);

  const [view, setView] = useState<AppView>('setup');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [difficultyFilter, setDifficultyFilter] =
    useState<DifficultyFilter>('all');

  const [phase, setPhase] = useState<SessionPhase>('original');
  const [originalItems, setOriginalItems] = useState<ListeningItem[]>([]);
  const [variantItems, setVariantItems] = useState<ListeningItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Strictly separated records for original vs variant
  const [originalOutcomes, setOriginalOutcomes] = useState<
    Record<string, SessionOutcome>
  >({});
  const [variantOutcomes, setVariantOutcomes] = useState<
    Record<string, SessionOutcome>
  >({});

  const [reviewTarget, setReviewTarget] = useState<{
    mode: PracticeQuestionKind;
    index: number;
  } | null>(null);

  const loadBankData = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setFetchError(null);

    try {
      const data = await fetchListeningBank(signal);
      setBank(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (err instanceof BankFetchError) {
        setFetchError({
          message: err.message,
          requestUrl: err.requestUrl,
        });
      } else {
        setFetchError({
          message:
            '문제은행 데이터를 불러오는 중 알 수 없는 오류가 발생했습니다.',
          requestUrl: BANK_JSON_URL,
        });
      }
      setBank(null);
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadBankData(controller.signal);
    return () => controller.abort();
  }, [loadBankData]);

  const filteredItems = useMemo(() => {
    if (!bank) return [];
    return filterListeningItems(bank.items, gradeFilter, difficultyFilter);
  }, [bank, gradeFilter, difficultyFilter]);

  const startFreshSession = useCallback(() => {
    if (filteredItems.length === 0) return;
    const picked = pickPracticeSet(filteredItems, SESSION_SIZE);
    setOriginalItems(picked);
    setVariantItems([]);
    setOriginalOutcomes({});
    setVariantOutcomes({});
    setCurrentIndex(0);
    setPhase('original');
    setReviewTarget(null);
    setView('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [filteredItems]);

  const handleChangeGrade = (grade: GradeFilter) => {
    setGradeFilter(grade);
    setOriginalItems([]);
    setVariantItems([]);
    setOriginalOutcomes({});
    setVariantOutcomes({});
    setCurrentIndex(0);
    setPhase('original');
    setReviewTarget(null);
  };

  const handleChangeDifficulty = (difficulty: DifficultyFilter) => {
    setDifficultyFilter(difficulty);
    setOriginalItems([]);
    setVariantItems([]);
    setOriginalOutcomes({});
    setVariantOutcomes({});
    setCurrentIndex(0);
    setPhase('original');
    setReviewTarget(null);
  };

  const handleOriginalFinished = useCallback(
    (
      itemId: string,
      outcome: QuestionOutcome,
      wrongCount: number,
      wrongChoices: number[],
    ) => {
      setOriginalOutcomes((prev) => {
        if (prev[itemId]) return prev;
        return {
          ...prev,
          [itemId]: { outcome, wrongCount, wrongChoices },
        };
      });
    },
    [],
  );

  const handleVariantFinished = useCallback(
    (
      itemId: string,
      outcome: QuestionOutcome,
      wrongCount: number,
      wrongChoices: number[],
    ) => {
      setVariantOutcomes((prev) => {
        if (prev[itemId]) return prev;
        return {
          ...prev,
          [itemId]: { outcome, wrongCount, wrongChoices },
        };
      });
    },
    [],
  );

  // Items missed on the first attempt of the original phase (each exactly once)
  const missedOriginalItems = useMemo(() => {
    return originalItems.filter((item) => {
      const rec = originalOutcomes[item.id];
      return rec && (rec.wrongCount > 0 || rec.outcome === 'exhausted');
    });
  }, [originalItems, originalOutcomes]);

  const handleCompleteOriginalPhase = () => {
    if (missedOriginalItems.length === 0) {
      // All solved on the first try — skip variant review entirely
      setVariantItems([]);
      setPhase('summary');
    } else {
      // Review each missed original item exactly once using its variant block
      setVariantItems(missedOriginalItems);
      setVariantOutcomes({});
      setCurrentIndex(0);
      setPhase('variant');
    }
    setReviewTarget(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteVariantPhase = () => {
    // Never loop infinitely — always advance straight to final summary
    setPhase('summary');
    setReviewTarget(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectIndex = (index: number) => {
    const activeLength =
      phase === 'variant' ? variantItems.length : originalItems.length;
    if (index < 0 || index >= activeLength) return;
    setCurrentIndex(index);
    setReviewTarget(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F7F9] text-slate-900">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 sm:px-8">
          <button
            type="button"
            onClick={() => setView('setup')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
          >
            영어 듣기 정복
          </button>

          <nav className="hidden items-center gap-6 text-sm font-medium sm:flex">
            <button
              type="button"
              onClick={() => setView('setup')}
              className={`whitespace-nowrap shrink-0 border-b-2 py-1 transition-colors ${
                view === 'setup'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              연습 설정
            </button>
            <button
              type="button"
              onClick={() => {
                if (originalItems.length > 0) {
                  setView('practice');
                } else {
                  startFreshSession();
                }
              }}
              disabled={!bank || filteredItems.length === 0}
              className={`whitespace-nowrap shrink-0 border-b-2 py-1 transition-colors disabled:opacity-40 ${
                view === 'practice'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              문항 연습
            </button>
          </nav>

          <div className="shrink-0">
            {view === 'setup' ? (
              <button
                type="button"
                onClick={startFreshSession}
                disabled={!bank || filteredItems.length === 0}
                className="min-h-[38px] rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap shrink-0"
              >
                연습 시작
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setView('setup')}
                className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                첫 화면
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {isLoading && (
          <div className="mx-auto flex max-w-2xl flex-col items-center justify-center gap-3 px-5 py-24 text-center">
            <Loader2
              className="h-6 w-6 animate-spin text-blue-700"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-slate-800">
              문제은행 데이터를 불러오는 중입니다
            </p>
            <p className="break-all font-mono text-xs text-slate-500">
              {BANK_JSON_URL}
            </p>
          </div>
        )}

        {!isLoading && fetchError && (
          <div className="mx-auto max-w-2xl px-5 py-16">
            <ErrorBanner
              title="문제은행 연결에 실패했습니다"
              message={fetchError.message}
              requestUrl={fetchError.requestUrl}
              onRetry={() => void loadBankData()}
            />
          </div>
        )}

        {!isLoading && !fetchError && bank && view === 'setup' && (
          <HomeSetup
            sourceLabel={bank.source}
            allItems={bank.items}
            filteredItems={filteredItems}
            gradeFilter={gradeFilter}
            difficultyFilter={difficultyFilter}
            onChangeGrade={handleChangeGrade}
            onChangeDifficulty={handleChangeDifficulty}
            onStartPractice={startFreshSession}
          />
        )}

        {!isLoading && !fetchError && bank && view === 'practice' && (
          <>
            {reviewTarget ? (
              <PracticeWorkspace
                mode={reviewTarget.mode}
                items={
                  reviewTarget.mode === 'original' ? originalItems : variantItems
                }
                currentIndex={reviewTarget.index}
                gradeFilter={gradeFilter}
                difficultyFilter={difficultyFilter}
                outcomes={
                  reviewTarget.mode === 'original'
                    ? originalOutcomes
                    : variantOutcomes
                }
                isReviewMode
                onSelectIndex={(idx) =>
                  setReviewTarget({ mode: reviewTarget.mode, index: idx })
                }
                onQuestionFinished={() => {}}
                onCompletePhase={() => setReviewTarget(null)}
                onReturnToSummary={() => {
                  setReviewTarget(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onRestartSession={startFreshSession}
                onBackToSetup={() => setView('setup')}
              />
            ) : phase === 'summary' ? (
              <ResultsSummary
                originalItems={originalItems}
                variantItems={variantItems}
                originalOutcomes={originalOutcomes}
                variantOutcomes={variantOutcomes}
                gradeFilter={gradeFilter}
                difficultyFilter={difficultyFilter}
                onReviewOriginal={(idx) => {
                  setReviewTarget({ mode: 'original', index: idx });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onReviewVariant={(idx) => {
                  setReviewTarget({ mode: 'variant', index: idx });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onStartNewSet={startFreshSession}
                onBackToSetup={() => setView('setup')}
              />
            ) : phase === 'original' ? (
              <PracticeWorkspace
                mode="original"
                items={originalItems}
                currentIndex={currentIndex}
                gradeFilter={gradeFilter}
                difficultyFilter={difficultyFilter}
                outcomes={originalOutcomes}
                isReviewMode={false}
                pendingVariantCount={missedOriginalItems.length}
                onSelectIndex={handleSelectIndex}
                onQuestionFinished={handleOriginalFinished}
                onCompletePhase={handleCompleteOriginalPhase}
                onReturnToSummary={() => setPhase('summary')}
                onRestartSession={startFreshSession}
                onBackToSetup={() => setView('setup')}
              />
            ) : (
              <PracticeWorkspace
                mode="variant"
                items={variantItems}
                currentIndex={currentIndex}
                gradeFilter={gradeFilter}
                difficultyFilter={difficultyFilter}
                outcomes={variantOutcomes}
                isReviewMode={false}
                onSelectIndex={handleSelectIndex}
                onQuestionFinished={handleVariantFinished}
                onCompletePhase={handleCompleteVariantPhase}
                onReturnToSummary={() => setPhase('summary')}
                onRestartSession={startFreshSession}
                onBackToSetup={() => setView('setup')}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-5 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-8">
          <p>{bank?.source ?? '영어 듣기 정복'}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>데이터 주소: {BANK_JSON_URL}</span>
            <a
              href={SOURCE_ZIP_URL}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-slate-300 underline-offset-2 transition-colors hover:text-slate-800 whitespace-nowrap"
            >
              원본 ZIP 확인
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
