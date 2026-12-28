import type {
  BankResponse,
  DifficultyFilter,
  GradeFilter,
  ListeningItem,
} from '../types/listening';

export const BANK_DATA_BASE_URL = 'https://guil-listening-2026.pages.dev/data/';
export const BANK_JSON_URL = new URL('bank.json', BANK_DATA_BASE_URL).href;
export const SOURCE_ZIP_URL = 'https://guil-listening-2026.pages.dev/listenup-2026.zip';

export function resolveMediaUrl(path: string): string {
  return new URL(path, BANK_DATA_BASE_URL).href;
}

export class BankFetchError extends Error {
  readonly requestUrl: string;

  constructor(message: string, requestUrl: string) {
    super(message);
    this.name = 'BankFetchError';
    this.requestUrl = requestUrl;
  }
}

export async function fetchListeningBank(signal?: AbortSignal): Promise<BankResponse> {
  let response: Response;

  try {
    response = await fetch(BANK_JSON_URL, {
      method: 'GET',
      signal,
      headers: {
        Accept: 'application/json',
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    const reason = err instanceof Error && err.message ? err.message : '네트워크 연결을 확인해 주세요.';
    throw new BankFetchError(`문제은행 데이터를 불러오지 못했습니다. (${reason})`, BANK_JSON_URL);
  }

  if (!response.ok) {
    throw new BankFetchError(
      `서버 응답 오류가 발생했습니다. (HTTP ${response.status})`,
      BANK_JSON_URL,
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new BankFetchError('응답을 JSON 형식으로 해석하지 못했습니다.', BANK_JSON_URL);
  }

  if (
    !data ||
    typeof data !== 'object' ||
    !Array.isArray((data as { items?: unknown }).items)
  ) {
    throw new BankFetchError('문제은행 데이터에 items 배열이 없습니다.', BANK_JSON_URL);
  }

  const parsed = data as BankResponse;
  return parsed;
}

export function filterListeningItems(
  items: ListeningItem[],
  gradeFilter: GradeFilter,
  difficultyFilter: DifficultyFilter,
): ListeningItem[] {
  return items.filter((item) => {
    const matchesGrade = gradeFilter === 'all' || item.grade === gradeFilter;
    const matchesDifficulty =
      difficultyFilter === 'all' || item.difficulty === difficultyFilter;
    return matchesGrade && matchesDifficulty;
  });
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatItemMeta(item: ListeningItem): string {
  return `${item.year}년 ${item.month}월 · 고${item.grade} · ${item.number}번 · ${item.type} · 난이도 ${item.difficulty}`;
}

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
const LEADING_CIRCLED_REGEX = /^[①②③④⑤⑥⑦⑧⑨⑩]\s*/;

export function toCircledNumber(num: number): string {
  return CIRCLED[num - 1] ?? `${num}.`;
}

export interface ChoiceDisplay {
  badge: string;
  label: string;
  isCircledOnly: boolean;
}

export function getChoiceDisplay(number: number, rawText: string): ChoiceDisplay {
  const trimmed = rawText.trim();
  const badge = toCircledNumber(number);
  const label = trimmed.replace(LEADING_CIRCLED_REGEX, '').trim();
  return {
    badge,
    label,
    isCircledOnly: label.length === 0,
  };
}

function shuffleArray<T>(input: T[]): T[] {
  const copy = [...input];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffles candidates freshly and selects up to `targetCount` items with unique IDs.
 * Prefers unique `audio` paths so paired items (e.g., 16 & 17 sharing audio) appear at most once per set.
 */
export function pickPracticeSet(
  candidates: ListeningItem[],
  targetCount = 10,
): ListeningItem[] {
  if (candidates.length === 0 || targetCount <= 0) return [];

  const shuffled = shuffleArray(candidates);
  const selected: ListeningItem[] = [];
  const usedIds = new Set<string>();
  const usedAudios = new Set<string>();

  // First pass: enforce both unique ID and unique audio
  for (const item of shuffled) {
    if (selected.length >= targetCount) break;
    if (usedIds.has(item.id) || usedAudios.has(item.audio)) continue;
    usedIds.add(item.id);
    usedAudios.add(item.audio);
    selected.push(item);
  }

  // Fallback pass: if unique audios were fewer than targetCount, fill with remaining unique IDs
  if (selected.length < targetCount) {
    for (const item of shuffled) {
      if (selected.length >= targetCount) break;
      if (usedIds.has(item.id)) continue;
      usedIds.add(item.id);
      selected.push(item);
    }
  }

  return selected;
}
