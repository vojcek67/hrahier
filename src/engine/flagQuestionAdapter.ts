import type { FlagItem, OptionIndex, Question } from '../types';

function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getFlagSvgUrl(code: string): string {
  return `https://flagcdn.com/${code.toLowerCase()}.svg`;
}

export function getFlagPngFallbackUrl(code: string): string {
  return `https://flagcdn.com/w320/${code.toLowerCase()}.png`;
}

export function adaptFlagsToQuestions(
  flags: FlagItem[],
  rng: () => number = Math.random,
): Question[] {
  return flags.map((item) => {
    const sameContinent = flags.filter(
      (other) => other.code !== item.code && other.continent === item.continent,
    );
    const otherContinent = flags.filter(
      (other) => other.code !== item.code && other.continent !== item.continent,
    );

    const distractors = [
      ...shuffle(sameContinent, rng).slice(0, 2),
      ...shuffle(otherContinent, rng).slice(0, 1),
    ];

    if (distractors.length < 3) {
      const used = new Set([item.code, ...distractors.map((d) => d.code)]);
      for (const fallback of shuffle(flags, rng)) {
        if (distractors.length >= 3) break;
        if (!used.has(fallback.code)) {
          distractors.push(fallback);
          used.add(fallback.code);
        }
      }
    }

    const entries = shuffle(
      [
        { text: item.name, isCorrect: true },
        ...distractors.slice(0, 3).map((d) => ({ text: d.name, isCorrect: false })),
      ],
      rng,
    );

    const correctIndex = entries.findIndex((e) => e.isCorrect) as OptionIndex;

    return {
      id: `flag_${item.code}`,
      category: item.continent,
      question: 'Ktorej krajine patrí táto vlajka?',
      options: [entries[0].text, entries[1].text, entries[2].text, entries[3].text],
      correctIndex,
      explanation: `${item.name} (hlavné mesto: ${item.capital}) – ${item.fact}`,
      flagCode: item.code,
      media: {
        type: 'flag',
        code: item.code,
        src: getFlagSvgUrl(item.code),
        fallbackSrc: getFlagPngFallbackUrl(item.code),
        countryName: item.name,
      },
    };
  });
}
