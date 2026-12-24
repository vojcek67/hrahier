import type { OptionIndex, Question } from '../types';

function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function shuffleQuestionOptions(question: Question, rng: () => number = Math.random): Question {
  const indexed = question.options.map((text, idx) => ({
    text,
    isCorrect: idx === question.correctIndex,
  }));
  const shuffled = shuffleArray(indexed, rng);
  const newCorrectIndex = shuffled.findIndex((entry) => entry.isCorrect) as OptionIndex;
  return {
    ...question,
    options: [shuffled[0].text, shuffled[1].text, shuffled[2].text, shuffled[3].text],
    correctIndex: newCorrectIndex,
  };
}

export interface SelectionResult {
  selected: Question[];
  updatedRecentIds: string[];
}

export interface SelectOptions {
  rng?: () => number;
  shuffleOptions?: boolean;
  balanceCategories?: boolean;
}

function pickBalanced(pool: Question[], count: number, rng: () => number): Question[] {
  const buckets = new Map<string, Question[]>();
  for (const q of pool) {
    const list = buckets.get(q.category) ?? [];
    list.push(q);
    buckets.set(q.category, list);
  }
  for (const [key, list] of buckets.entries()) {
    buckets.set(key, shuffleArray(list, rng));
  }

  const keys = shuffleArray([...buckets.keys()], rng);
  const picked: Question[] = [];
  let round = 0;

  while (picked.length < count) {
    let addedInPass = false;
    for (const key of keys) {
      if (picked.length >= count) break;
      const list = buckets.get(key)!;
      if (round < list.length) {
        picked.push(list[round]);
        addedInPass = true;
      }
    }
    if (!addedInPass) break;
    round += 1;
  }

  return shuffleArray(picked, rng);
}

export function selectQuestions(
  pool: Question[],
  requestedCount: number,
  recentIds: string[],
  options: SelectOptions = {},
): SelectionResult {
  const rng = options.rng ?? Math.random;
  const shouldShuffleOptions = options.shuffleOptions ?? true;
  const shouldBalance = options.balanceCategories ?? true;

  const count = Math.min(requestedCount, pool.length);
  const recentSet = new Set(recentIds);
  const freshPool = pool.filter((q) => !recentSet.has(q.id));

  let chosen: Question[];
  if (freshPool.length >= count) {
    chosen = shouldBalance
      ? pickBalanced(freshPool, count, rng)
      : shuffleArray(freshPool, rng).slice(0, count);
  } else {
    chosen = [...shuffleArray(freshPool, rng)];
    const chosenIds = new Set(chosen.map((q) => q.id));
    const byId = new Map(pool.map((q) => [q.id, q]));

    // Refill using the oldest seen IDs first so questions never repeat immediately
    for (const oldId of recentIds) {
      if (chosen.length >= count) break;
      const item = byId.get(oldId);
      if (item && !chosenIds.has(item.id)) {
        chosen.push(item);
        chosenIds.add(item.id);
      }
    }
    if (chosen.length < count) {
      for (const item of shuffleArray(pool, rng)) {
        if (chosen.length >= count) break;
        if (!chosenIds.has(item.id)) {
          chosen.push(item);
          chosenIds.add(item.id);
        }
      }
    }
    chosen = shuffleArray(chosen, rng);
  }

  const finalQuestions = shouldShuffleOptions
    ? chosen.map((q) => shuffleQuestionOptions(q, rng))
    : chosen;

  const maxHistory = Math.max(count, Math.min(Math.floor(pool.length * 0.6), 300));
  const chosenIdSet = new Set(finalQuestions.map((q) => q.id));
  const filteredOld = recentIds.filter((id) => !chosenIdSet.has(id));
  const updatedRecentIds = [...filteredOld, ...finalQuestions.map((q) => q.id)].slice(-maxHistory);

  return {
    selected: finalQuestions,
    updatedRecentIds,
  };
}
