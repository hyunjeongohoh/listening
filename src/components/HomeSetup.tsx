import { ArrowRight } from 'lucide-react';
import { formatItemMeta, resolveMediaUrl } from '../lib/bank';
import type {
  DifficultyFilter,
  GradeFilter,
  ListeningItem,
} from '../types/listening';
import { AudioPlayer } from './AudioPlayer';
import { ProblemImage } from './ProblemImage';

interface HomeSetupProps {
  sourceLabel: string;
  allItems: ListeningItem[];
  filteredItems: ListeningItem[];
  gradeFilter: GradeFilter;
  difficultyFilter: DifficultyFilter;
  onChangeGrade: (grade: GradeFilter) => void;
  onChangeDifficulty: (difficulty: DifficultyFilter) => void;
  onStartPractice: () => void;
}

const GRADE_OPTIONS: Array<{ value: GradeFilter; label: string }> = [
  { value: 'all', label: '전체 학년' },
  { value: 1, label: '고1' },
  { value: 2, label: '고2' },
];

const DIFFICULTY_OPTIONS: Array<{ value: DifficultyFilter; label: string }> = [
  { value: 'all', label: '전체 난이도' },
  { value: '하', label: '하' },
  { value: '상', label: '상' },
];

export function HomeSetup({
  sourceLabel,
  allItems,
  filteredItems,
  gradeFilter,
  difficultyFilter,
  onChangeGrade,
  onChangeDifficulty,
  onStartPractice,
}: HomeSetupProps) {
  const firstItem = filteredItems[0] ?? null;

  const gradeCount = (value: GradeFilter) =>
    allItems.filter(
      (item) =>
        (value === 'all' || item.grade === value) &&
        (difficultyFilter === 'all' || item.difficulty === difficultyFilter),
    ).length;

  const difficultyCount = (value: DifficultyFilter) =>
    allItems.filter(
      (item) =>
        (gradeFilter === 'all' || item.grade === gradeFilter) &&
        (value === 'all' || item.difficulty === value),
    ).length;

  const sessionSize = Math.min(10, filteredItems.length);
  const firstItemImageCount = filteredItems.filter((item) => item.image !== null).length;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
      <div className="mb-8 max-w-2xl space-y-2.5">
        <p className="text-sm font-medium text-blue-700">{sourceLabel}</p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          학년과 난이도를 선택하고 10문항 듣기 연습을 시작하세요
        </h1>
        <p className="text-[15px] leading-relaxed text-slate-600">
          연습을 시작할 때마다 선택한 조건에서 서로 다른 문항을 새로 섞어 출제합니다. 16·17번처럼 음원을 공유하는 문항은 한 세트에 하나만 뽑습니다.
        </p>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Left: Practice Configuration */}
        <section
          aria-labelledby="setup-heading"
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-5"
        >
          <div className="space-y-7">
            <div className="space-y-1">
              <h2 id="setup-heading" className="text-lg font-semibold text-slate-900">
                연습 설정
              </h2>
              <p className="text-sm text-slate-500">
                전체 <span className="font-mono tabular-nums text-slate-700">{allItems.length}</span>문항 중 연습할 범위를 고르세요.
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-800">학년 선택</p>
              <div
                className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1"
                role="group"
                aria-label="학년 선택"
              >
                {GRADE_OPTIONS.map((option) => {
                  const active = gradeFilter === option.value;
                  const count = gradeCount(option.value);
                  return (
                    <button
                      key={String(option.value)}
                      type="button"
                      onClick={() => onChangeGrade(option.value)}
                      aria-pressed={active}
                      className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg px-2 py-2 text-sm transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                        active
                          ? 'bg-white font-semibold text-slate-900 shadow-xs'
                          : 'font-medium text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{option.label}</span>
                      <span className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-800">난이도 선택</p>
              <div
                className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1"
                role="group"
                aria-label="난이도 선택"
              >
                {DIFFICULTY_OPTIONS.map((option) => {
                  const active = difficultyFilter === option.value;
                  const count = difficultyCount(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => onChangeDifficulty(option.value)}
                      aria-pressed={active}
                      className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg px-2 py-2 text-sm transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                        active
                          ? 'bg-white font-semibold text-slate-900 shadow-xs'
                          : 'font-medium text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{option.label}</span>
                      <span className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-4 border-t border-slate-100 pt-6">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500">선택된 문항 수</p>
                <p className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-bold tabular-nums tracking-tight text-slate-900">
                    {filteredItems.length}
                  </span>
                  <span className="text-sm font-medium text-slate-600">문항</span>
                </p>
              </div>
              <div className="text-right text-xs leading-relaxed text-slate-500 tabular-nums">
                <p>
                  한 세트 <strong className="font-semibold text-slate-800">{sessionSize}문항</strong> 출제
                </p>
                <p>
                  그림·표 포함 <span className="font-mono text-slate-700">{firstItemImageCount}</span>문항
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartPractice}
              disabled={filteredItems.length === 0}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-[15px] font-semibold text-white transition-colors duration-150 hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap"
            >
              연습 시작
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Right: Connection Check Preview (First matching item's original.question + audio player) */}
        <section
          aria-labelledby="preview-heading"
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7"
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
              <h2 id="preview-heading" className="text-lg font-semibold text-slate-900">
                선택된 첫 문항 미리보기
              </h2>
              <span className="text-xs text-slate-500">연결 확인용 음원만 불러옵니다</span>
            </div>

            {firstItem ? (
              <div className="space-y-5">
                <p className="text-xs text-slate-500 tabular-nums">
                  {formatItemMeta(firstItem)}
                </p>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-blue-700">원문 발문</p>
                  <p className="text-lg font-semibold leading-snug text-slate-900 sm:text-xl">
                    {firstItem.original.question}
                  </p>
                </div>

                <AudioPlayer
                  src={resolveMediaUrl(firstItem.audio)}
                  label={`${firstItem.id} 음원 재생기`}
                />

                {firstItem.image && (
                  <ProblemImage
                    src={resolveMediaUrl(firstItem.image)}
                    alt={`${firstItem.year}년 ${firstItem.month}월 고${firstItem.grade} ${firstItem.number}번 문항 자료`}
                    maxHeightClass="max-h-56"
                  />
                )}
              </div>
            ) : (
              <div className="py-12 text-center">
                <p className="text-sm text-slate-600">
                  선택한 학년과 난이도에 해당하는 문항이 없습니다.
                </p>
              </div>
            )}
          </div>

          {firstItem && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <span>
                문항 ID <span className="font-mono text-slate-700">{firstItem.id}</span>
              </span>
              <span>원문·변형 문제 및 대본은 연습 시작 후 확인할 수 있습니다</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
