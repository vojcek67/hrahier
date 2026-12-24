import assert from 'node:assert/strict';

// Minimal TypeScript-free logic check matching src/engine/* contracts
// Uses Node.js built-in TS type stripping? Keep pure JS mirror via direct import if supported,
// or import compiled/evaluated modules. Node 22 supports --experimental-strip-types or we test formulas directly.
import {
  BASE_POINTS,
  MAX_SPEED_BONUS,
  calculateAnswerPoints,
  calculateSpeedBonus,
  calculateStars,
} from '../src/engine/scoring.ts';
import { selectQuestions } from '../src/engine/questionSelector.ts';
import { skPlural, formatNumber } from '../src/utils/slovak.ts';
import { exportProgressCode, importProgressCode, createDefaultProgress } from '../src/engine/storage.ts';

// 1. Scoring rules: 90% base + 10% speed bonus, never punishing thinking
assert.equal(BASE_POINTS, 90);
assert.equal(MAX_SPEED_BONUS, 10);
assert.equal(calculateSpeedBonus(0), 10);
assert.equal(calculateSpeedBonus(2), 10);
assert.equal(calculateSpeedBonus(8.5), 5);
assert.equal(calculateSpeedBonus(15), 0);
assert.equal(calculateSpeedBonus(45), 0);

const fast = calculateAnswerPoints(true, 1.4);
assert.deepEqual(fast, { basePoints: 90, speedBonus: 10, totalPoints: 100 });

const slow = calculateAnswerPoints(true, 22);
assert.deepEqual(slow, { basePoints: 90, speedBonus: 0, totalPoints: 90 });

const wrong = calculateAnswerPoints(false, 0.5);
assert.deepEqual(wrong, { basePoints: 0, speedBonus: 0, totalPoints: 0 });

assert.equal(calculateStars(0, 10), 0);
assert.equal(calculateStars(3, 10), 1);
assert.equal(calculateStars(6, 10), 2);
assert.equal(calculateStars(9, 10), 3);

// 2. Non-repeating selector & category balance
const pool = Array.from({ length: 40 }, (_, i) => ({
  id: `q_${i}`,
  category: i % 2 === 0 ? 'cat_a' : 'cat_b',
  question: `Otázka ${i}?`,
  options: ['A', 'B', 'C', 'D'],
  correctIndex: 0,
  explanation: 'Vysvetlenie.',
}));

const round1 = selectQuestions(pool, 10, [], { rng: () => 0.42 });
assert.equal(round1.selected.length, 10);
assert.equal(new Set(round1.selected.map((q) => q.id)).size, 10);

const round2 = selectQuestions(pool, 10, round1.updatedRecentIds, { rng: () => 0.31 });
const overlap = round2.selected.filter((q) => round1.selected.some((r) => r.id === q.id));
assert.equal(overlap.length, 0, 'Druhé kolo nesmie obsahovať otázky z prvého kola');

// 3. Slovak pluralization & formatting
assert.equal(skPlural(1, 'bod', 'body', 'bodov'), '1 bod');
assert.equal(skPlural(2, 'bod', 'body', 'bodov'), '2 body');
assert.equal(skPlural(4, 'bod', 'body', 'bodov'), '4 body');
assert.equal(skPlural(5, 'bod', 'body', 'bodov'), '5 bodov');
assert.equal(skPlural(0, 'bod', 'body', 'bodov'), '0 bodov');
assert.equal(formatNumber(2000), '2 000');

// 4. UTF-8 safe progress export/import with Slovak diacritics
const prog = createDefaultProgress();
prog.playerName = 'Ľubko Šťastný';
prog.totalScore = 1234;
prog.unlockedFlags = { sk: { count: 2, firstUnlockedAt: '2026-12-24T12:00:00.000Z' } };
const code = exportProgressCode(prog);
assert.ok(code.startsWith('HRAHIER1:'));

const restored = importProgressCode(code);
assert.equal(restored.ok, true);
if (restored.ok) {
  assert.equal(restored.progress.playerName, 'Ľubko Šťastný');
  assert.equal(restored.progress.totalScore, 1234);
  assert.equal(restored.progress.unlockedFlags.sk.count, 2);
}

const bad = importProgressCode('NEPLATNY_KOD');
assert.equal(bad.ok, false);

console.log('✅ Všetky jednotkové testy herného enginu prešli úspešne!');
