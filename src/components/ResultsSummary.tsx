import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { formatItemMeta } from '../lib/bank';
import type {
  DifficultyFilter,
  GradeFilter,
  ListeningItem,
} from '../types/listening';
import type { SessionOutcome } from './PracticeWorkspace';

interface ResultsSummaryProps {
  originalItems: ListeningItem[];
  variantItems: ListeningItem[];
  originalOutcomes: Record<string, SessionOutcome>;
  variantOutcomes: Record<string, SessionOutcome>;
  gradeFilter: GradeFilter;
  difficultyFilter: DifficultyFilter;
  onReviewOriginal: (index: number) => void;
  onReviewVariant: (index: number) => void;
  onStartNewSet: () => void;
  onBackToSetup: () => void;
}

interface StageBreakdown {
  stage1: number; // 0 wrong + correct
  stage2: number; // 1 wrong + correct
  stage3: number; // 2 wrong + correct
  stage4: number; // 3 wrong + correct
  revealed: number; // 4th wrong (exhausted)
  total: number;
}

function computeBreakdown(
  items: ListeningItem[],
  outcomes: Record<string, SessionOutcome>,
): StageBreakdown {
  let stage1 = 0;
  let stage2 = 0;
  let stage3 = 0;
  let stage4 = 0;
  let revealed = 0;

  for (const item of items) {
    const rec = outcomes[item.id];
    if (!rec) continue;
    if (rec.outcome === 'exhausted') {
      revealed += 1;
    } else if (rec.wrongCount === 0) {
      stage1 += 1;
    } else if (rec.wrongCount === 1) {
      stage2 += 1;
    } else if (rec.wrongCount === 2) {
      stage3 += 1;
    } else {
      stage4 += 1;
    }
  }

  return {
    stage1,
    stage2,
    stage3,
    stage4,
    revealed,
    total: stage1 + stage2 + stage3 + stage4 + revealed,
  };
}

function getOutcomeBadge(rec?: SessionOutcome): {
  label: string;
  toneClass: string;
  isSuccess: boolean;
} {
  if (!rec) {
    return { label: '미완료', toneClass: 'text-slate-500', isSuccess: false };
  }
  if (rec.outcome === 'exhausted') {
    return {
      label: '정답 공개 (4차 오답)',
      toneClass: 'text-rose-700',
      isSuccess: false,
    };
  }
  const stageNum = rec.wrongCount + 1;
  return {
    label: `${stageNum}단계 해결`,
    toneClass: rec.wrongCount === 0 ? 'text-emerald-700' : 'text-slate-700',
    isSuccess: true,
  };
}

function BreakdownGrid({
  breakdown,
  expectedTotal,
  title,
}: {
  breakdown: StageBreakdown;
  expectedTotal: number;
  title: string;
}) {
  const isBalanced = breakdown.total === expectedTotal;

  const rows = [
    { label: '1단계 해결 (첫 시도)', value: breakdown.stage1 },
    { label: '2단계 해결 (1차 오답 후)', value: breakdown.stage2 },
    { label: '3단계 해결 (2차 오답 후)', value: breakdown.stage3 },
    { label: '4단계 해결 (3차 오답 후)', value: breakdown.stage4 },
    { label: '정답 공개 (4차 오답)', value: breakdown.revealed },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <span
          className={`text-xs font-medium tabular-nums ${
            isBalanced ? 'text-emerald-800' : 'text-amber-800'
          }`}
        >
          합계 <strong className="font-mono">{breakdown.total}</strong> /{' '}
          <span className="font-mono">{expectedTotal}</span>
          {isBalanced ? ' · 일치' : ' · 불일치'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {rows.map((row) => (
          <div
            key={row.label}
            className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3"
          >
            <p className="text-[11px] leading-snug text-slate-500">
              {row.label}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {row.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ResultsSummary({
  originalItems,
  variantItems,
  originalOutcomes,
  variantOutcomes,
  gradeFilter,
  difficultyFilter,
  onReviewOriginal,
  onReviewVariant,
  onStartNewSet,
  onBackToSetup,
}: ResultsSummaryProps) {
  const filterSummary = `${gradeFilter === 'all' ? '전체 학년' : `고${gradeFilter}`} · ${
    difficultyFilter === 'all' ? '전체 난이도' : `난이도 ${difficultyFilter}`
  }`;

  const originalBreakdown = computeBreakdown(originalItems, originalOutcomes);
  const variantBreakdown = computeBreakdown(variantItems, variantOutcomes);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-8 sm:px-8 sm:py-12">
      {/* Header & Top Actions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-blue-700">
              {filterSummary} · 최종 결과
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              기출 {originalItems.length}문항 세트 결과
            </h1>
            <p className="text-sm text-slate-600">
              {variantItems.length === 0
                ? '모든 기출 문항을 1단계에서 해결해 변형 복습을 생략했습니다.'
                : `첫 시도에서 틀린 ${variantItems.length}문항의 변형 복습까지 마쳤습니다.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onStartNewSet}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              새 세트 시작
            </button>
            <button
              type="button"
              onClick={onBackToSetup}
              className="inline-flex min-h-[42px] items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              설정으로
            </button>
          </div>
        </div>

        {/* Original (기출) stage breakdown */}
        <div className="mt-6">
          <BreakdownGrid
            title="기출 단계별 결과"
            breakdown={originalBreakdown}
            expectedTotal={originalItems.length}
          />
        </div>

        {/* Original items review list */}
        <div className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
          {originalItems.map((entry, idx) => {
            const badge = getOutcomeBadge(originalOutcomes[entry.id]);
            return (
              <div
                key={`orig-${entry.id}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs text-slate-500 tabular-nums">
                    <span className="font-mono font-semibold text-slate-700">
                      {idx + 1}.
                    </span>{' '}
                    {formatItemMeta(entry)}
                  </p>
                  <p className="truncate text-sm font-medium text-slate-900">
                    {entry.original.question}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${badge.toneClass}`}
                  >
                    {badge.isSuccess ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {badge.label}
                  </span>

                  <button
                    type="button"
                    onClick={() => onReviewOriginal(idx)}
                    className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    해설 보기
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Variant (변형 복습) separate results section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="space-y-1 border-b border-slate-100 pb-4">
          <h2 className="text-lg font-semibold text-slate-900">
            변형 복습 결과
          </h2>
          <p className="text-xs text-slate-500">
            기출 결과와 별도로 집계됩니다. 첫 시도에서 틀린 항목만 각 1회씩 복습합니다.
          </p>
        </div>

        {variantItems.length === 0 ? (
          <p className="mt-5 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-600">
            모든 기출 문항을 첫 시도에 맞혀 변형 복습 대상 문항이 없습니다.
          </p>
        ) : (
          <>
            <div className="mt-5">
              <BreakdownGrid
                title="변형 단계별 결과"
                breakdown={variantBreakdown}
                expectedTotal={variantItems.length}
              />
            </div>

            <div className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
              {variantItems.map((entry, idx) => {
                const badge = getOutcomeBadge(variantOutcomes[entry.id]);
                return (
                  <div
                    key={`var-${entry.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs text-slate-500 tabular-nums">
                        <span className="font-mono font-semibold text-slate-700">
                          {idx + 1}.
                        </span>{' '}
                        {formatItemMeta(entry)}
                      </p>
                      <p className="truncate text-sm font-medium text-slate-900">
                        {entry.variant.question}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${badge.toneClass}`}
                      >
                        {badge.isSuccess ? (
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        )}
                        {badge.label}
                      </span>

                      <button
                        type="button"
                        onClick={() => onReviewVariant(idx)}
                        className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                      >
                        해설 보기
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
