import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  formatItemMeta,
  getChoiceDisplay,
  resolveMediaUrl,
  toCircledNumber,
} from '../lib/bank';
import type {
  DifficultyFilter,
  GradeFilter,
  ListeningItem,
  PracticeQuestionKind,
} from '../types/listening';
import { AudioPlayer, type AudioPlayerHandle } from './AudioPlayer';
import { ProblemImage } from './ProblemImage';

export type QuestionOutcome = 'correct' | 'exhausted';

export interface SessionOutcome {
  outcome: QuestionOutcome;
  wrongCount: number;
  wrongChoices: number[];
}

interface PracticeWorkspaceProps {
  mode: PracticeQuestionKind;
  items: ListeningItem[];
  currentIndex: number;
  gradeFilter: GradeFilter;
  difficultyFilter: DifficultyFilter;
  outcomes: Record<string, SessionOutcome>;
  isReviewMode: boolean;
  pendingVariantCount?: number;
  onSelectIndex: (index: number) => void;
  onQuestionFinished: (
    itemId: string,
    outcome: QuestionOutcome,
    wrongCount: number,
    wrongChoices: number[],
  ) => void;
  onCompletePhase: () => void;
  onReturnToSummary: () => void;
  onRestartSession: () => void;
  onBackToSetup: () => void;
}

function formatSpeaker(speaker: string): string {
  if (speaker === 'M') return '남자';
  if (speaker === 'W') return '여자';
  return speaker;
}

const LEARNING_STAGES = [
  { step: 0, title: '기본 듣기 · 1.0배속', detail: '대본 없이 정상 속도로 듣습니다.' },
  {
    step: 1,
    title: '1차 오답 · 0.8배속',
    detail: '대본 없이 느린 속도로 처음부터 다시 듣습니다.',
  },
  {
    step: 2,
    title: '2차 오답 · 0.8배속 + 영어 대본',
    detail: '전체 영어 대본(남자/여자)을 보며 다시 듣습니다.',
  },
  {
    step: 3,
    title: '3차 오답 · 0.8배속 + 대본·해석',
    detail: '각 영어 문장 아래에 우리말 해석을 더해 다시 듣습니다.',
  },
  {
    step: 4,
    title: '완료 · 정답 또는 4차 오답',
    detail: '재생을 멈추고 오른쪽 해설을 엽니다.',
  },
];

export function PracticeWorkspace({
  mode,
  items,
  currentIndex,
  gradeFilter,
  difficultyFilter,
  outcomes,
  isReviewMode,
  pendingVariantCount = 0,
  onSelectIndex,
  onQuestionFinished,
  onCompletePhase,
  onReturnToSummary,
  onRestartSession,
  onBackToSetup,
}: PracticeWorkspaceProps) {
  const audioPlayerRef = useRef<AudioPlayerHandle | null>(null);

  // Per-question attempt state: fully reset on every item or phase change
  const [wrongChoices, setWrongChoices] = useState<number[]>([]);
  const [lastSelected, setLastSelected] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<QuestionOutcome | null>(null);

  const item = items[currentIndex];

  useEffect(() => {
    audioPlayerRef.current?.resetToNormal();
    setLastSelected(null);

    const saved = item ? outcomes[item.id] : undefined;
    if (saved) {
      setOutcome(saved.outcome);
      setWrongChoices(saved.wrongChoices);
    } else if (isReviewMode && item) {
      setOutcome('correct');
      setWrongChoices([]);
    } else {
      setOutcome(null);
      setWrongChoices([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, currentIndex, item?.id, isReviewMode]);

  if (!item) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-16 text-center">
        <p className="text-sm text-slate-600">표시할 문항이 없습니다.</p>
        <button
          type="button"
          onClick={onBackToSetup}
          className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap"
        >
          연습 설정으로 돌아가기
        </button>
      </div>
    );
  }

  const filterSummary = `${gradeFilter === 'all' ? '전체 학년' : `고${gradeFilter}`} · ${
    difficultyFilter === 'all' ? '전체 난이도' : `난이도 ${difficultyFilter}`
  }`;
  const modeLabel = mode === 'original' ? '기출 풀이' : '변형 복습';

  const finishedCount = items.filter((entry) =>
    Boolean(outcomes[entry.id]),
  ).length;
  const progressPercent =
    items.length > 0 ? Math.round((finishedCount / items.length) * 100) : 0;

  const block = mode === 'original' ? item.original : item.variant;
  const choices = block.choices;
  const hasCircledOnlyChoices = choices.every(
    (choice) => getChoiceDisplay(choice.number, choice.text).isCircledOnly,
  );
  const shouldShowImage = mode === 'original' && Boolean(item.image);
  const isLastItem = currentIndex === items.length - 1;

  const isFinished = outcome !== null;
  const wrongCount = wrongChoices.length;
  const currentStage = isFinished ? 4 : Math.min(wrongCount, 3);

  const showEnglishScript = isFinished || wrongCount >= 2;
  const showKoreanLines = isFinished || wrongCount >= 3;

  const correctChoice =
    choices.find((choice) => choice.number === block.answer) ?? null;
  const correctChoiceDisplay = correctChoice
    ? getChoiceDisplay(correctChoice.number, correctChoice.text)
    : null;

  // Strictly the wrong choices actually selected by the student in exact selection order
  const selectedWrongEntries = wrongChoices
    .map((num) => choices.find((choice) => choice.number === num))
    .filter((choice): choice is (typeof choices)[number] => Boolean(choice));

  const lastWrongChoice =
    !isFinished && lastSelected !== null
      ? choices.find((c) => c.number === lastSelected) ?? null
      : null;

  const handleChoiceClick = (choiceNumber: number) => {
    if (isFinished || wrongChoices.includes(choiceNumber)) {
      return;
    }

    const isCorrect = choiceNumber === block.answer;
    setLastSelected(choiceNumber);

    if (isCorrect) {
      audioPlayerRef.current?.pause();
      setOutcome('correct');
      onQuestionFinished(item.id, 'correct', wrongCount, wrongChoices);
      return;
    }

    const nextWrongChoices = [...wrongChoices, choiceNumber];
    const nextWrongCount = nextWrongChoices.length;
    setWrongChoices(nextWrongChoices);

    if (nextWrongCount >= 4) {
      audioPlayerRef.current?.pause();
      setOutcome('exhausted');
      onQuestionFinished(item.id, 'exhausted', nextWrongCount, nextWrongChoices);
      return;
    }

    // Wrong attempts 1, 2, 3: switch to 0.8x playbackRate and restart from beginning
    audioPlayerRef.current?.restartAtRate(0.8);
  };

  const handleReplayFullAudio = () => {
    audioPlayerRef.current?.restartAtRate(1.0);
  };

  const getStageBannerText = (): string | null => {
    if (isFinished) return null;
    if (wrongCount === 1) {
      return '1차 오답 · 대본 없이 0.8배속으로 처음부터 다시 듣습니다.';
    }
    if (wrongCount === 2) {
      return '2차 오답 · 0.8배속으로 다시 들으며 오른쪽에 영어 대본을 표시했습니다.';
    }
    if (wrongCount === 3) {
      return '3차 오답 · 0.8배속으로 다시 들으며 영어 대본 아래에 우리말 해석을 추가했습니다.';
    }
    return null;
  };

  const stageBannerText = getStageBannerText();

  const lastButtonLabel =
    mode === 'original' && pendingVariantCount > 0
      ? `변형 복습 시작 (${pendingVariantCount}문항)`
      : '결과 보기';

  return (
    <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8 sm:py-8">
      {/* Progress & Session Toolbar */}
      <div className="mb-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {isReviewMode ? (
              <button
                type="button"
                onClick={onReturnToSummary}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                결과 화면으로
              </button>
            ) : (
              <button
                type="button"
                onClick={onBackToSetup}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                설정으로
              </button>
            )}
            <span
              className="hidden h-4 w-px bg-slate-200 sm:inline-block"
              aria-hidden="true"
            />
            <span className="text-xs text-slate-600 sm:text-sm">
              {filterSummary} ·{' '}
              <strong className="font-semibold text-blue-700">{modeLabel}</strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600 tabular-nums whitespace-nowrap shrink-0">
              {modeLabel}{' '}
              <strong className="font-mono font-semibold text-slate-900">
                {finishedCount} / {items.length}
              </strong>
              <span className="ml-2 text-xs text-slate-500">
                ({progressPercent}%)
              </span>
            </span>

            <button
              type="button"
              onClick={onRestartSession}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              새 세트
            </button>
          </div>
        </div>

        {/* Linear progress bar + step indicators */}
        <div className="space-y-2.5">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${modeLabel} 진행도`}
          >
            <div
              className="h-full rounded-full bg-blue-700 transition-transform duration-200 ease-out origin-left"
              style={{
                transform: `scaleX(${items.length > 0 ? finishedCount / items.length : 0})`,
              }}
            />
          </div>

          <div
            className="grid grid-cols-5 gap-1.5 sm:grid-cols-10"
            role="group"
            aria-label="문항 번호 이동"
          >
            {items.map((entry, idx) => {
              const rec = outcomes[entry.id];
              const isCurrent = idx === currentIndex;
              const isDone = Boolean(rec);
              const canJump =
                isReviewMode ||
                isCurrent ||
                isDone ||
                idx === 0 ||
                Boolean(outcomes[items[idx - 1]?.id]);

              let cls = 'border-slate-200 bg-slate-50 text-slate-400';
              if (rec?.outcome === 'correct') {
                cls =
                  'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100';
              } else if (rec?.outcome === 'exhausted') {
                cls =
                  'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100';
              } else if (canJump) {
                cls =
                  'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
              }
              if (isCurrent) {
                cls = 'border-blue-700 bg-blue-700 font-semibold text-white';
              }

              return (
                <button
                  key={`${mode}-${entry.id}`}
                  type="button"
                  disabled={!canJump}
                  onClick={() => onSelectIndex(idx)}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`${modeLabel} ${idx + 1}번 문항`}
                  className={`flex min-h-[34px] items-center justify-center rounded-lg border font-mono text-xs tabular-nums transition-colors disabled:cursor-not-allowed ${cls}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split: Left Question & Audio / Right Step-by-Step Help & Post-Finish Explanation */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Question, Audio, Optional Image/Table (hidden in variant mode), Choices */}
        <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7">
          <div className="space-y-2 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
              <span>{formatItemMeta(item)}</span>
              <span className="font-mono font-medium text-slate-700">
                {modeLabel} {currentIndex + 1} / {items.length} · 오답 {wrongCount} / 4
              </span>
            </div>
            <h1 className="text-xl font-semibold leading-snug text-slate-900 sm:text-2xl">
              {block.question}
            </h1>
            {mode === 'variant' && (
              <p className="text-xs text-slate-500">
                첫 시도에서 틀린 문항의 변형 복습입니다. 같은 음원으로 새 질문에 답하세요.
              </p>
            )}
          </div>

          <AudioPlayer
            ref={audioPlayerRef}
            key={`${mode}-${item.id}`}
            src={resolveMediaUrl(item.audio)}
            label={`${modeLabel} ${item.id} 듣기 음원`}
          />

          {stageBannerText && (
            <div
              role="status"
              className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm font-medium text-blue-950"
            >
              {stageBannerText}
            </div>
          )}

          {/* Original image/table is strictly hidden during variant review */}
          {shouldShowImage && item.image && (
            <ProblemImage
              src={resolveMediaUrl(item.image)}
              alt={`${item.year}년 ${item.month}월 고${item.grade} ${item.number}번 그림·표 자료`}
            />
          )}

          {/* Choices in original order (never shuffled, no duplicate circled numbers, wrong disabled) */}
          <div className="space-y-3">
            <p className="text-xs font-medium text-slate-500">
              선택지 (틀린 보기는 비활성화되며 정답을 맞히거나 4차 오답 시 오른쪽 해설이 열립니다)
            </p>

            {hasCircledOnlyChoices ? (
              <div className="space-y-3">
                <div
                  className="grid grid-cols-5 gap-2"
                  role="group"
                  aria-label="번호 선택지"
                >
                  {choices.map((choice) => {
                    const display = getChoiceDisplay(choice.number, choice.text);
                    const isWrong = wrongChoices.includes(choice.number);
                    const isCorrectChoice =
                      isFinished && choice.number === block.answer;

                    let tileClass =
                      'border-slate-200 bg-white text-slate-800 hover:border-blue-400 hover:bg-blue-50/50';
                    if (isCorrectChoice) {
                      tileClass =
                        'border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold';
                    } else if (isWrong) {
                      tileClass =
                        'border-rose-200 bg-rose-50/70 text-rose-500 opacity-75';
                    } else if (isFinished) {
                      tileClass = 'border-slate-200 bg-slate-50 text-slate-400';
                    }

                    return (
                      <button
                        key={choice.number}
                        type="button"
                        disabled={isWrong || isFinished}
                        onClick={() => handleChoiceClick(choice.number)}
                        aria-label={`${choice.number}번 선택지${
                          isCorrectChoice
                            ? ' (정답)'
                            : isWrong
                              ? ' (오답 · 비활성화)'
                              : ''
                        }`}
                        className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl border text-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed ${tileClass}`}
                      >
                        <span>{display.badge}</span>
                        {isCorrectChoice && (
                          <span className="text-[11px] font-medium text-emerald-800">
                            정답
                          </span>
                        )}
                        {isWrong && !isCorrectChoice && (
                          <span className="text-[11px] font-medium text-rose-700">
                            오답
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {lastWrongChoice && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-sm text-rose-950"
                  >
                    <XCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p className="font-semibold text-rose-900">
                        {toCircledNumber(lastWrongChoice.number)} 오답입니다.
                      </p>
                      {lastWrongChoice.feedback && (
                        <p className="text-xs leading-relaxed text-rose-800">
                          {lastWrongChoice.feedback}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5" role="group" aria-label="선택지">
                {choices.map((choice) => {
                  const display = getChoiceDisplay(choice.number, choice.text);
                  const isWrong = wrongChoices.includes(choice.number);
                  const isCorrectChoice =
                    isFinished && choice.number === block.answer;

                  let buttonClass =
                    'border-slate-200 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/40';
                  let statusLabel: string | null = null;

                  if (isCorrectChoice) {
                    buttonClass =
                      'border-emerald-300 bg-emerald-50/70 text-emerald-950';
                    statusLabel = '정답';
                  } else if (isWrong) {
                    buttonClass =
                      'border-rose-200 bg-rose-50/50 text-rose-900/75';
                    statusLabel = '오답';
                  } else if (isFinished) {
                    buttonClass =
                      'border-slate-200 bg-slate-50/60 text-slate-500';
                  }

                  return (
                    <button
                      key={choice.number}
                      type="button"
                      disabled={isWrong || isFinished}
                      onClick={() => handleChoiceClick(choice.number)}
                      className={`flex min-h-[48px] w-full flex-col gap-1.5 rounded-xl border px-4 py-3 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed ${buttonClass}`}
                    >
                      <div className="flex w-full items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <span className="mt-px font-medium tabular-nums shrink-0">
                            {display.badge}
                          </span>
                          {!display.isCircledOnly && (
                            <span className="text-[15px] leading-snug">
                              {display.label}
                            </span>
                          )}
                        </div>

                        {statusLabel && (
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                              isCorrectChoice
                                ? 'text-emerald-800'
                                : 'text-rose-800'
                            }`}
                          >
                            {isCorrectChoice ? (
                              <CheckCircle2
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            ) : (
                              <XCircle
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            )}
                            {statusLabel}
                          </span>
                        )}
                      </div>

                      {!isFinished && isWrong && choice.feedback && (
                        <p className="pl-6 text-xs leading-relaxed text-slate-700">
                          {choice.feedback}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Compact completion status on left */}
          {isFinished && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${
                outcome === 'correct'
                  ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                  : 'border-rose-200 bg-rose-50/60 text-rose-900'
              }`}
            >
              {outcome === 'correct' ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="h-4 w-4 shrink-0 text-rose-700"
                  aria-hidden="true"
                />
              )}
              <span>
                {outcome === 'correct'
                  ? `정답입니다 (${toCircledNumber(block.answer)}) · 오른쪽에서 해설을 확인하세요.`
                  : `4차 오답 · 정답은 ${toCircledNumber(block.answer)}입니다. 오른쪽에서 해설을 확인하세요.`}
              </span>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <p className="text-xs text-slate-500">
              {isReviewMode
                ? '결과 화면에서 선택한 문항의 해설을 보고 있습니다.'
                : isFinished
                  ? isLastItem
                    ? mode === 'original' && pendingVariantCount > 0
                      ? `기출 완료 · 첫 시도 오답 ${pendingVariantCount}문항을 변형 문제로 1회 복습합니다.`
                      : '마지막 문항을 완료했습니다.'
                    : '다음 문항으로 이동하면 배속, 대본, 선택 기록이 초기화됩니다.'
                  : '정답을 맞히거나 4차 오답 시 오른쪽에 해설이 열립니다.'}
            </p>

            {isReviewMode ? (
              <button
                type="button"
                onClick={onReturnToSummary}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                결과 화면으로 돌아가기
              </button>
            ) : isLastItem ? (
              <button
                type="button"
                disabled={!isFinished}
                onClick={onCompletePhase}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0"
              >
                {lastButtonLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!isFinished}
                onClick={() => onSelectIndex(currentIndex + 1)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0"
              >
                다음 문항
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </article>

        {/* Right: Step-by-Step Help (before finish) & Full Explanation (only after finish) */}
        <aside
          aria-labelledby="help-heading"
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5"
        >
          {isFinished ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="space-y-0.5">
                  <h2
                    id="help-heading"
                    className="text-base font-semibold text-slate-900"
                  >
                    {mode === 'original' ? '기출 해설' : '변형 해설'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {outcome === 'correct'
                      ? wrongCount === 0
                        ? '한 번에 정답을 맞혔습니다'
                        : `${wrongCount + 1}번째 시도에 정답을 맞혔습니다`
                      : '4차 오답 후 해설이 공개되었습니다'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleReplayFullAudio}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Volume2
                    className="h-3.5 w-3.5 text-blue-700"
                    aria-hidden="true"
                  />
                  전체 음원 다시 듣기
                </button>
              </div>

              <section className="space-y-1.5">
                <h3 className="text-xs font-semibold text-slate-500">
                  대화 상황
                </h3>
                <p className="text-sm leading-relaxed text-slate-800">
                  {item.summary}
                </p>
              </section>

              <section className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <h3 className="text-xs font-semibold text-emerald-800">정답</h3>
                <p className="flex items-start gap-2 text-sm font-semibold text-emerald-950">
                  <span className="shrink-0 tabular-nums">
                    {correctChoiceDisplay?.badge ?? toCircledNumber(block.answer)}
                  </span>
                  {correctChoiceDisplay && !correctChoiceDisplay.isCircledOnly && (
                    <span className="leading-snug">
                      {correctChoiceDisplay.label}
                    </span>
                  )}
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-xs font-semibold text-slate-500">
                  근거 문장
                </h3>
                <div className="space-y-1.5 rounded-xl bg-slate-50 p-4">
                  <p className="text-sm font-medium leading-relaxed text-slate-900">
                    {block.evidence.en}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {block.evidence.ko}
                  </p>
                </div>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-xs font-semibold text-slate-500">
                  풀이 해설
                </h3>
                <p className="text-sm leading-relaxed text-slate-800">
                  {block.explanation}
                </p>
              </section>

              {/* Only wrong choices actually picked by student, strictly in selection order */}
              {selectedWrongEntries.length > 0 && (
                <section className="space-y-2.5 border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-semibold text-rose-800">
                    선택한 오답 ({selectedWrongEntries.length}개 · 선택 순서)
                  </h3>
                  <ul className="space-y-2.5">
                    {selectedWrongEntries.map((wrongChoice) => {
                      const wrongDisplay = getChoiceDisplay(
                        wrongChoice.number,
                        wrongChoice.text,
                      );
                      return (
                        <li
                          key={wrongChoice.number}
                          className="space-y-1 rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5"
                        >
                          <p className="flex items-start gap-2 text-sm font-medium text-rose-950">
                            <span className="shrink-0 tabular-nums">
                              {wrongDisplay.badge}
                            </span>
                            {!wrongDisplay.isCircledOnly && (
                              <span className="leading-snug">
                                {wrongDisplay.label}
                              </span>
                            )}
                          </p>
                          {wrongChoice.feedback && (
                            <p className="pl-6 text-xs leading-relaxed text-slate-700">
                              {wrongChoice.feedback}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              <section className="border-t border-slate-100 pt-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    전체 대본
                  </h3>
                  <span className="text-xs text-slate-500">영어 + 우리말 해석</span>
                </div>
                <div className="max-h-[360px] space-y-3 overflow-y-auto pr-1">
                  {item.script.map((line, idx) => (
                    <div
                      key={idx}
                      className="space-y-1 border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                    >
                      <p className="text-xs font-semibold text-slate-500">
                        {formatSpeaker(line.speaker)}
                      </p>
                      <p className="text-sm leading-relaxed text-slate-900">
                        {line.en}
                      </p>
                      <p className="text-xs leading-relaxed text-slate-600">
                        {line.ko}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : (
            <>
              <div className="space-y-1 border-b border-slate-100 pb-4">
                <h2
                  id="help-heading"
                  className="text-base font-semibold text-slate-900"
                >
                  단계별 도움
                </h2>
                <p className="text-xs leading-relaxed text-slate-500">
                  오답 횟수에 따라 배속과 대본 공개 범위가 자동으로 조정됩니다.
                </p>
              </div>

              <ol className="space-y-2 text-xs">
                {LEARNING_STAGES.map((stage) => {
                  const isActive = currentStage === stage.step;
                  const isPast = currentStage > stage.step;
                  return (
                    <li
                      key={stage.step}
                      className={`rounded-lg px-3 py-2.5 transition-colors ${
                        isActive
                          ? 'border border-blue-200 bg-blue-50/70 text-blue-950'
                          : isPast
                            ? 'text-slate-500'
                            : 'text-slate-400'
                      }`}
                    >
                      <p
                        className={`font-semibold ${
                          isActive
                            ? 'text-blue-800'
                            : isPast
                              ? 'text-slate-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {stage.title}
                      </p>
                      <p className="mt-0.5 leading-relaxed">{stage.detail}</p>
                    </li>
                  );
                })}
              </ol>

              <div className="border-t border-slate-100 pt-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    전체 대본
                  </h3>
                  <span className="text-xs text-slate-500">
                    {!showEnglishScript
                      ? '2차 오답 시 공개'
                      : showKoreanLines
                        ? '영어 + 우리말 해석'
                        : '영어 원문'}
                  </span>
                </div>

                {showEnglishScript ? (
                  <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
                    {item.script.map((line, idx) => (
                      <div
                        key={idx}
                        className="space-y-1 border-b border-slate-100 pb-3 last:border-b-0 last:pb-0"
                      >
                        <p className="text-xs font-semibold text-slate-500">
                          {formatSpeaker(line.speaker)}
                        </p>
                        <p className="text-sm leading-relaxed text-slate-900">
                          {line.en}
                        </p>
                        {showKoreanLines && (
                          <p className="text-xs leading-relaxed text-slate-600">
                            {line.ko}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl bg-slate-50 px-4 py-3.5 text-xs leading-relaxed text-slate-600">
                    {wrongCount === 0
                      ? '먼저 1.0배속 정상 속도로 대본 없이 들어 보세요.'
                      : '첫 오답 단계에서는 대본 없이 0.8배속으로 다시 듣습니다. 한 번 더 틀리면 전체 영어 대본이 열립니다.'}
                  </p>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
