import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FACTS_PATH = path.join(__dirname, 'data', 'school_facts.json');
const OUT_PATH = path.join(ROOT, 'public', 'data', 'school_questions.json');
const TARGET_TOTAL = 2000;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(20260202);

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pick(arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function pickUnique(arr, count, excludeSet = new Set()) {
  const pool = arr.filter((item) => !excludeSet.has(String(item).trim().toLowerCase()));
  return shuffle(pool).slice(0, count);
}

function norm(str) {
  return String(str).trim().replace(/\s+/g, ' ').toLowerCase();
}

function skPlural(n, one, few, many) {
  const abs = Math.abs(n);
  if (abs === 1) return `${n} ${one}`;
  if (abs >= 2 && abs <= 4) return `${n} ${few}`;
  return `${n} ${many}`;
}

class BankBuilder {
  constructor() {
    this.items = [];
    this.seenQuestions = new Set();
    this.categoryCounts = {};
  }

  add(category, question, correctAnswer, wrongAnswers, explanation, maxForCat = Infinity) {
    if (this.count(category) >= maxForCat) return false;
    const q = String(question).trim().replace(/\s+/g, ' ');
    const exp = String(explanation).trim().replace(/\s+/g, ' ');
    const ans = String(correctAnswer).trim();
    if (!q || !exp || !ans) return false;

    const qKey = norm(q);
    if (this.seenQuestions.has(qKey)) return false;

    const optionSet = new Set([norm(ans)]);
    const uniqueWrong = [];
    for (const w of wrongAnswers) {
      const ws = String(w ?? '').trim();
      if (!ws) continue;
      const wk = norm(ws);
      if (optionSet.has(wk)) continue;
      optionSet.add(wk);
      uniqueWrong.push(ws);
      if (uniqueWrong.length === 3) break;
    }
    if (uniqueWrong.length < 3) return false;

    const targetIndex = this.items.length % 4;
    const shuffledWrong = shuffle(uniqueWrong);
    const options = [];
    let wi = 0;
    for (let i = 0; i < 4; i += 1) {
      options.push(i === targetIndex ? ans : shuffledWrong[wi++]);
    }

    this.seenQuestions.add(qKey);
    this.items.push({
      id: `school_${String(this.items.length + 1).padStart(4, '0')}`,
      category,
      question: q,
      options,
      correctIndex: targetIndex,
      explanation: exp,
    });
    this.categoryCounts[category] = (this.categoryCounts[category] || 0) + 1;
    return true;
  }

  count(category) {
    return this.categoryCounts[category] || 0;
  }
}

function makeNumericWrongs(answer, minVal = 0, maxVal = 150) {
  const candidates = [
    answer + 1,
    answer - 1,
    answer + 2,
    answer - 2,
    answer + 10,
    answer - 10,
    answer + 3,
    answer - 3,
    answer + 5,
    answer - 5,
    answer + 4,
    answer - 4,
    answer + 11,
    answer - 9,
  ].filter((v) => v >= minVal && v <= maxVal && v !== answer);
  return shuffle([...new Set(candidates)]).slice(0, 5).map(String);
}

function generateMath(bank, target) {
  const cat = 'matematika';
  const startCount = bank.count(cat);

  // 1. Geometry & measurements (~35)
  const geoFacts = [
    ['Koľko strán má trojuholník?', '3', ['4', '5', '6'], 'Trojuholník má presne 3 strany a 3 vrcholy.'],
    ['Koľko vrcholov má štvorec?', '4', ['3', '5', '6'], 'Štvorec má 4 rohy (vrcholy) a 4 rovnako dlhé strany.'],
    ['Koľko strán má obdĺžnik?', '4', ['3', '5', '8'], 'Obdĺžnik má 4 strany, pričom protiľahlé sú rovnako dlhé.'],
    ['Koľko strán má päťuholník?', '5', ['4', '6', '7'], 'Názov päťuholník prezrádza, že má presne 5 strán.'],
    ['Koľko strán má šesťuholník?', '6', ['4', '5', '8'], 'Aj včelí plást má tvar šesťuholníka so 6 stranami.'],
    ['Koľko vrcholov má osemuholník?', '8', ['6', '7', '10'], 'Osemuholník má 8 strán a 8 vrcholov.'],
    ['Ktorý tvar nemá žiadny roh ani rovnú stranu?', 'kruh', ['štvorec', 'trojuholník', 'obdĺžnik'], 'Kruh je úplne okrúhly a nemá žiadne vrcholy.'],
    ['Koľko stien má hracia kocka?', '6', ['4', '8', '12'], 'Na kocke nájdeš čísla od 1 po 6, lebo má 6 štvorcových stien.'],
    ['Koľko vrcholov má kocka?', '8', ['4', '6', '12'], 'Kocka má 4 vrcholy hore a 4 dole, spolu 8.'],
    ['Koľko hrán má kocka?', '12', ['6', '8', '10'], 'Kocka má 12 rovnako dlhých hrán.'],
    ['Ktoré teleso vyzerá ako futbalová lopta?', 'guľa', ['kocka', 'ihlan', 'kváder'], 'Lopta, pomaranč aj naša Zem majú tvar gule.'],
    ['Ktoré teleso vyzerá ako krabica od topánok?', 'kváder', ['guľa', 'valec', 'kužeľ'], 'Kváder má obdĺžnikové steny ako tehla alebo kniha.'],
    ['Ktoré teleso vyzerá ako konzerva alebo pohár?', 'valec', ['kocka', 'ihlan', 'guľa'], 'Valec má na oboch koncoch kruh a vie sa pekne kotúľať.'],
    ['Ktoré teleso vyzerá ako zmrzlinový kornútok?', 'kužeľ', ['valec', 'kocka', 'kváder'], 'Kužeľ má dole kruh a hore jeden špicatý vrchol.'],
    ['Ktorý tvar má všetky štyri strany rovnako dlhé?', 'štvorec', ['obdĺžnik', 'trojuholník', 'kruh'], 'Štvorec má 4 pravé uhly a všetky strany rovnaké.'],
    ['Koľko centimetrov má 1 meter?', '100 cm', ['10 cm', '50 cm', '1 000 cm'], 'Jeden meter je dlhý presne ako 100 centimetrov.'],
    ['Koľko metrov má 1 kilometer?', '1 000 m', ['100 m', '500 m', '10 m'], 'Kilometer je dlhý 1 000 metrov – to je poriadna prechádzka!'],
    ['Koľko gramov má 1 kilogram?', '1 000 g', ['100 g', '500 g', '10 g'], 'Kilo múky alebo cukru váži presne 1 000 gramov.'],
    ['Koľko decilitrov má 1 liter?', '10 dl', ['5 dl', '100 dl', '1 000 dl'], 'Do jedného litra mlieka sa zmestí 10 decilitrov.'],
    ['Koľko centimetrov má pol metra?', '50 cm', ['25 cm', '100 cm', '20 cm'], 'Polovica zo 100 centimetrov je 50 cm.'],
    ['Koľko gramov má pol kilogramu?', '500 g', ['250 g', '100 g', '750 g'], 'Polovica z 1 000 gramov je presne 500 gramov.'],
    ['Čím meriame dĺžku zošita alebo ceruzky?', 'pravítkom', ['váhou', 'teplomerom', 'hodinami'], 'Dĺžku meriame pravítkom v centimetroch alebo metroch.'],
    ['Čím meriame, koľko vážia jablká?', 'váhou', ['pravítkom', 'hodinami', 'kompasom'], 'Hmotnosť meriame váhou v gramoch a kilogramoch.'],
    ['Koľko dní má jeden celý týždeň?', '7', ['5', '6', '10'], 'Od pondelka do nedele je presne 7 dní.'],
    ['Koľko mesiacov má jeden celý rok?', '12', ['10', '7', '24'], 'Rok začína januárom a končí dvanástym mesiacom – decembrom.'],
    ['Koľko hodín má jeden celý deň (deň aj noc)?', '24', ['12', '20', '60'], 'Ručička obehne hodiny dvakrát: 12 + 12 = 24 hodín.'],
    ['Koľko minút má jedna celá hodina?', '60 minút', ['30 minút', '100 minút', '24 minút'], 'Jedna celá hodina má vždy presne 60 minút.'],
    ['Koľko minút má pol hodina?', '30 minút', ['15 minút', '45 minút', '60 minút'], 'Polovica zo 60 minút je 30 minút.'],
    ['Koľko minút má štvrť hodina?', '15 minút', ['20 minút', '30 minút', '10 minút'], 'Štvrtina z 60 minút je 15 minút.'],
    ['Koľko sekúnd má jedna minúta?', '60 sekúnd', ['30 sekúnd', '100 sekúnd', '12 sekúnd'], 'Sekundová ručička prejde celý kruh za 60 sekúnd.'],
    ['Koľko je centov v 1 eure?', '100 centov', ['10 centov', '50 centov', '200 centov'], 'Jedno euro má hodnotu presne 100 centov.'],
    ['Koľko dní majú dva týždne dokopy?', '14 dní', ['10 dní', '12 dní', '21 dní'], '2 × 7 dní je presne 14 dní.'],
    ['Koľko dní majú tri týždne dokopy?', '21 dní', ['14 dní', '18 dní', '28 dní'], '3 × 7 dní je presne 21 dní.'],
    ['Koľko strán majú dva trojuholníky spolu?', '6', ['5', '8', '4'], 'Jeden trojuholník má 3 strany, takže 3 + 3 = 6 strán.'],
    ['Koľko vrcholov majú dva štvorce spolu?', '8', ['6', '10', '4'], 'Každý štvorec má 4 vrcholy, teda 4 + 4 = 8 vrcholov.'],
  ];
  for (const [q, a, w, e] of geoFacts) bank.add(cat, q, a, w, e);

  // 2. Time shift problems (30)
  let timeAdded = 0;
  for (let h = 7; h <= 18 && timeAdded < 30; h += 1) {
    for (const delta of [1, 2, 3, 4]) {
      if (timeAdded >= 30 || h + delta > 21) continue;
      if (rng() > 0.55) continue;
      const ans = `${h + delta}:00`;
      const wrongs = [h + delta - 1, h + delta + 1, h + delta + 2, h + delta - 2]
        .filter((x) => x >= 1 && x <= 23 && x !== h + delta)
        .map((x) => `${x}:00`);
      if (bank.add(cat, `Na hodinách je ${h}:00. Koľko hodín bude o ${skPlural(delta, 'hodinu', 'hodiny', 'hodín')}?`, ans, wrongs, `K ${h} hodinám pripočítame ${delta} a dostaneme ${ans}.`)) {
        timeAdded += 1;
      }
    }
  }

  // 3. Place value, sequences, comparisons (55)
  for (let i = 0; i < 20; i += 1) {
    const tens = 2 + (i % 7);
    const ones = (i * 3 + 1) % 10;
    const n = tens * 10 + ones;
    bank.add(cat, `Ktoré číslo má presne ${skPlural(tens, 'desiatku', 'desiatky', 'desiatok')} a ${skPlural(ones, 'jednotku', 'jednotky', 'jednotiek')}?`, String(n), makeNumericWrongs(n, 10, 99), `${tens} desiatok je ${tens * 10} a keď pridáme ${ones}, dostaneme ${n}.`);
  }
  const seqSteps = [2, 3, 4, 5, 10];
  let seqCount = 0;
  for (let s = 0; s < 100 && seqCount < 25; s += 1) {
    const step = seqSteps[s % seqSteps.length];
    const start = 1 + Math.floor(rng() * 25);
    const seq = [start, start + step, start + 2 * step, start + 3 * step];
    const ans = start + 4 * step;
    if (ans > 100) continue;
    if (bank.add(cat, `Aké číslo patrí na koniec radu: ${seq.join(', ')}, …?`, String(ans), makeNumericWrongs(ans, 0, 120), `V tomto rade pripočítavame vždy +${step}, takže ${seq[3]} + ${step} = ${ans}.`)) {
      seqCount += 1;
    }
  }
  const oddEvenNums = [14, 27, 38, 45, 52, 63, 76, 89, 94, 19];
  for (const num of oddEvenNums) {
    const isEven = num % 2 === 0;
    const ans = isEven ? 'párne číslo' : 'nepárne číslo';
    const w = isEven ? ['nepárne číslo', 'záporné číslo', 'stotina'] : ['párne číslo', 'nula', 'stovka'];
    bank.add(cat, `Je číslo ${num} párne alebo nepárne?`, ans, w, isEven ? `Číslo ${num} sa končí číslicou ${num % 10}, preto je párne.` : `Číslo ${num} sa končí nepárnou číslicou ${num % 10}, preto je nepárne.`);
  }

  // 4. Addition up to 100 (145)
  const addTemplates = [
    (a, b) => `Koľko je ${a} + ${b}?`,
    (a, b) => `Vypočítaj súčet čísel ${a} a ${b}.`,
    (a, b) => `Ak k číslu ${a} pripočítaš ${b}, aký dostaneš výsledok?`,
    (a, b) => `Doplň správny výsledok: ${a} + ${b} = …`,
  ];
  let addCount = 0;
  let guard = 0;
  while (addCount < 145 && guard < 3000) {
    guard += 1;
    const a = 4 + Math.floor(rng() * 82);
    const b = 3 + Math.floor(rng() * (98 - a));
    if (a + b > 100) continue;
    const ans = a + b;
    const q = addTemplates[addCount % addTemplates.length](a, b);
    if (bank.add(cat, q, String(ans), makeNumericWrongs(ans, 0, 105), `Keď sčítame ${a} a ${b}, vyjde nám presne ${ans}.`)) {
      addCount += 1;
    }
  }

  // 5. Subtraction up to 100 (145)
  const subTemplates = [
    (a, b) => `Koľko je ${a} − ${b}?`,
    (a, b) => `Vypočítaj rozdiel čísel ${a} a ${b}.`,
    (a, b) => `Ak od čísla ${a} odpočítaš ${b}, koľko ti zostane?`,
    (a, b) => `Doplň správny výsledok: ${a} − ${b} = …`,
  ];
  let subCount = 0;
  guard = 0;
  while (subCount < 145 && guard < 3000) {
    guard += 1;
    const a = 12 + Math.floor(rng() * 89);
    const b = 3 + Math.floor(rng() * (a - 2));
    const ans = a - b;
    const q = subTemplates[subCount % subTemplates.length](a, b);
    if (bank.add(cat, q, String(ans), makeNumericWrongs(ans, 0, 100), `Keď od ${a} odoberieme ${b}, zostane nám presne ${ans}.`)) {
      subCount += 1;
    }
  }

  // 6. Multiplication (85)
  let mulCount = 0;
  const mulPairs = [];
  for (let a = 2; a <= 10; a += 1) {
    for (let b = 2; b <= 10; b += 1) {
      if (a <= 5 || b <= 5 || a * b <= 64) mulPairs.push([a, b]);
    }
  }
  for (const [a, b] of shuffle(mulPairs)) {
    if (mulCount >= 85) break;
    const ans = a * b;
    const templates = [
      `Koľko je ${a} × ${b}?`,
      `Vypočítaj súčin čísel ${a} a ${b}.`,
      `Ak máš ${skPlural(a, 'skupinu', 'skupiny', 'skupín')} po ${b}, koľko je to spolu?`,
    ];
    if (bank.add(cat, templates[mulCount % templates.length], String(ans), makeNumericWrongs(ans, 2, 100), `${a} × ${b} = ${ans}. Výborne zvládnutá násobilka!`)) {
      mulCount += 1;
    }
  }

  // 7. Division without remainder (55)
  let divCount = 0;
  const divPairs = shuffle(mulPairs).filter(([a, b]) => a <= 6 || b <= 6);
  for (const [a, b] of divPairs) {
    if (divCount >= 55) break;
    const prod = a * b;
    const q = divCount % 2 === 0 ? `Koľko je ${prod} : ${a}?` : `Ak rozdelíš ${prod} cukríkov rovnomerne medzi ${a} kamarátov, koľko dostane každý?`;
    if (bank.add(cat, q, String(b), makeNumericWrongs(b, 1, 20), `${prod} : ${a} = ${b}, pretože ${a} × ${b} = ${prod}.`)) {
      divCount += 1;
    }
  }

  // 8. Word problems from a 2nd grader's life (fill up to target)
  const names = ['Miško', 'Ema', 'Jakub', 'Zuzka', 'Lukáš', 'Sofia', 'Tomáško', 'Hanka', 'Peťko', 'Ninka', 'Adamko', 'Terezka'];
  const wordScenarios = [
    (n, a, b) => [`${n} mal(a) ${skPlural(a, 'jablko', 'jablká', 'jabĺk')} a od babky dostal(a) ešte ${b}. Koľko ich má teraz?`, a + b, `${a} + ${b} = ${a + b}. Spolu má teraz ${skPlural(a + b, 'jablko', 'jablká', 'jabĺk')}.`],
    (n, a, b) => [`V košíku bolo ${skPlural(a + b, 'gaštan', 'gaštany', 'gaštanov')}. ${n} dal(a) ${b} kamarátovi. Koľko gaštanov zostalo?`, a, `${a + b} − ${b} = ${a}. V košíku zostalo ${skPlural(a, 'gaštan', 'gaštany', 'gaštanov')}.`],
    (n, a, b) => [`${n} zbiera nálepky. V albume ich má ${a} a dnes nalepil(a) ďalších ${b}. Koľko ich má spolu?`, a + b, `Keď pripočítame ${b} k ${a}, získame ${a + b} nálepiek.`],
    (n, a, b) => [`V autobuse sedelo ${skPlural(a + b, 'cestujúci', 'cestujúci', 'cestujúcich')}. Na zastávke vystúpilo ${b}. Koľko ich zostalo v autobuse?`, a, `${a + b} − ${b} = ${a}. V autobuse zostalo ${a} cestujúcich.`],
    (n, a, b) => [`Na poličke bolo ${skPlural(a, 'kniha', 'knihy', 'kníh')}. ${n} priniesol(a) z knižnice ešte ${b}. Koľko kníh je na poličke?`, a + b, `Spolu je na poličke ${a} + ${b} = ${a + b} kníh.`],
    (n, a, b) => [`${n} kúpil(a) pero za ${a} centov a gumu za ${b} centov. Koľko centov zaplatil(a) spolu?`, a + b, `Súčet cien je ${a} + ${b} = ${a + b} centov.`],
    (n, a, b) => [`Na lúke rástlo ${a + b} púpav. Vietor odfúkol semienka z ${b} púpav. Koľko ich zostalo celých?`, a, `${a + b} − ${b} = ${a}. Zostalo celých ${a} púpav.`],
    (n, a, b) => [`${n} uložil(a) na stôl ${a} ceruziek do jedného peračníka a ${b} do druhého. Koľko ceruziek má dokopy?`, a + b, `Dokopy má ${a} + ${b} = ${a + b} ceruziek.`],
    (n, a, b) => [`V obchode mali ${a + b} rožkov. Ráno ľudia kúpili ${b} rožkov. Koľko rožkov zostalo?`, a, `${a + b} − ${b} = ${a}. V obchode zostalo ${a} rožkov.`],
    (n, a, b) => [`Na dvore hralo ${a} detí a pribehlo k nim ešte ${b} kamarátov. Koľko detí sa hrá teraz?`, a + b, `Počítame ${a} + ${b} = ${a + b} hrajúcich sa detí.`],
  ];
  guard = 0;
  while (bank.count(cat) - startCount < target && guard < 4000) {
    guard += 1;
    const n = pick(names);
    const a = 5 + Math.floor(rng() * 45);
    const b = 3 + Math.floor(rng() * 35);
    if (a + b > 99) continue;
    const [q, ans, exp] = pick(wordScenarios)(n, a, b);
    bank.add(cat, q, String(ans), makeNumericWrongs(ans, 0, 100), exp);
  }
}

function generateSlovak(bank, facts, target) {
  const cat = 'slovensky_jazyk';
  const startCount = bank.count(cat);
  const validIy = facts.iyWords.filter((w) => !w.skipRule && w.correct !== w.wrong);

  function maskDiff(correct, wrong) {
    let idx = -1;
    for (let i = 0; i < Math.min(correct.length, wrong.length); i += 1) {
      if (correct[i] !== wrong[i]) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return null;
    const masked = correct.slice(0, idx) + '_' + correct.slice(idx + 1);
    return { masked, rightLetter: correct[idx], wrongLetter: wrong[idx] };
  }

  // 1. i/y spelling (~150 unique questions)
  for (const w of validIy) {
    const info = maskDiff(w.correct, w.wrong);
    if (!info) continue;
    const allLetters = ['i', 'í', 'y', 'ý'];
    const wrongs = allLetters.filter((l) => l !== info.rightLetter);
    bank.add(
      cat,
      `Ktoré písmeno (i/í alebo y/ý) správne doplníš do slova „${info.masked}“?`,
      info.rightLetter,
      wrongs,
      w.rule,
    );
  }
  const iyOnlyY = validIy.filter((w) => w.type === 'y');
  const iyOnlyI = validIy.filter((w) => w.type === 'i');
  for (const w of iyOnlyY) {
    const info = maskDiff(w.correct, w.wrong);
    if (!info) continue;
    const otherWrong = shuffle(iyOnlyI).slice(0, 2).map((x) => x.wrong);
    bank.add(
      cat,
      `Vyber správne napísaný tvar slova „${info.masked}“:`,
      w.correct,
      [w.wrong, ...otherWrong],
      w.rule,
    );
  }
  for (const w of iyOnlyI) {
    const info = maskDiff(w.correct, w.wrong);
    if (!info) continue;
    const otherWrong = shuffle(iyOnlyY).slice(0, 2).map((x) => x.wrong);
    bank.add(
      cat,
      `Rozhodni sa pre správny tvar slova doplnením i/y do „${info.masked}“:`,
      w.correct,
      [w.wrong, ...otherWrong],
      w.rule,
    );
  }
  // Word length & first/last letter questions for 2nd graders (100% unique per word!)
  const vowelChars = new Set(['a', 'á', 'ä', 'e', 'é', 'i', 'í', 'o', 'ó', 'u', 'ú', 'y', 'ý']);
  for (const s of facts.syllables) {
    const letters = [...s.word];
    const vowelCount = letters.filter((ch) => vowelChars.has(ch.toLowerCase())).length;
    if (vowelCount >= 1) {
      bank.add(
        cat,
        `Koľko písmen spolu má slovo „${s.word}“?`,
        skPlural(letters.length, 'písmeno', 'písmená', 'písmen'),
        [letters.length - 1, letters.length + 1, letters.length + 2, letters.length - 2]
          .filter((n) => n >= 1)
          .slice(0, 3)
          .map((n) => skPlural(n, 'písmeno', 'písmená', 'písmen')),
        `Keď spočítame písmená v slove „${s.word}“, dostaneme ${skPlural(letters.length, 'písmeno', 'písmená', 'písmen')}.`,
      );
    }
  }

  // 2. Syllables (85)
  for (const s of facts.syllables) {
    const wrongs = [1, 2, 3, 4, 5].filter((n) => n !== s.count).slice(0, 3).map((n) => skPlural(n, 'slabiku', 'slabiky', 'slabík'));
    bank.add(cat, `Koľko slabík má slovo „${s.word}“?`, skPlural(s.count, 'slabiku', 'slabiky', 'slabík'), wrongs, `Slovo „${s.word}“ rozdelíme potleskom presne na ${skPlural(s.count, 'slabiku', 'slabiky', 'slabík')}.`);
  }

  // 3. Opposites both directions (~110)
  const allRight = facts.opposites.map(([, b]) => b);
  const allLeft = facts.opposites.map(([a]) => a);
  for (const [a, b] of facts.opposites) {
    const wrongsB = pickUnique(allRight, 3, new Set([a, b]));
    bank.add(cat, `Aké je slovo s opačným významom k slovu „${a}“?`, b, wrongsB, `Opakom slova „${a}“ je slovo „${b}“.`);
    const wrongsA = pickUnique(allLeft, 3, new Set([a, b]));
    bank.add(cat, `Ktoré slovo je protikladom slova „${b}“?`, a, wrongsA, `Protikladom slova „${b}“ je presne slovo „${a}“.`);
  }

  // 4. Synonyms (20)
  const allSyn = facts.synonyms.flatMap(([a, b]) => [a, b]);
  for (const [a, b, hint] of facts.synonyms) {
    const wrongs = pickUnique(allSyn, 3, new Set([a, b]));
    bank.add(cat, `Ktoré slovo má rovnaký alebo veľmi podobný význam ako „${a}“?`, b, wrongs, `„${a}“ a „${b}“ sú synonymá. ${hint}`);
  }

  // 5. Alphabet, vowels, consonants, diphthongs, punctuation
  const alphabet = ['A', 'B', 'C', 'Č', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'R', 'S', 'Š', 'T', 'U', 'V', 'Z', 'Ž'];
  for (let i = 0; i < alphabet.length - 1; i += 1) {
    const curr = alphabet[i];
    const next = alphabet[i + 1];
    const wrongs = pickUnique(alphabet, 3, new Set([curr, next]));
    bank.add(cat, `Ktoré písmeno nasleduje v abecede hneď po písmene ${curr}?`, next, wrongs, `V slovenskej abecede ide po písmene ${curr} písmeno ${next}.`);
  }
  for (let i = 1; i < alphabet.length; i += 1) {
    const prev = alphabet[i - 1];
    const curr = alphabet[i];
    const wrongs = pickUnique(alphabet, 3, new Set([prev, curr]));
    bank.add(cat, `Ktoré písmeno stojí v abecede tesne pred písmenom ${curr}?`, prev, wrongs, `Pred písmenom ${curr} sa v abecede nachádza písmeno ${prev}.`);
  }

  const languageRules = [
    ['Aké znamienko napíšeme na konci opytovacej vety?', 'otáznik (?)', ['bodku (.)', 'výkričník (!)', 'čiarku (,)'], 'Na konci otázky vždy píšeme otáznik.'],
    ['Aké znamienko patrí na koniec oznamovacej vety?', 'bodka (.)', ['otáznik (?)', 'výkričník (!)', 'dvojbodka (:)'], 'Keď niečo pokojne oznamujeme, zakončíme vetu bodkou.'],
    ['Aké znamienko dávame na koniec zvolacej vety „Hurá, vyhrali sme“?', 'výkričník (!)', ['otáznik (?)', 'bodka (.)', 'pomlčka (–)'], 'Radosť alebo rozkaz zdôrazníme výkričníkom.'],
    ['Ktorá veta je opytovacia?', 'Kedy pôjdeme do kina?', ['Dnes krásne svieti slnko.', 'Uprac si hneď izbu!', 'Aká pekná dúha!'], 'Opytovacia veta sa niečo pýta a končí sa otáznikom.'],
    ['Ktorá veta je oznamovacia?', 'Macko má rád sladký med.', ['Máš rád med?', 'Pozor, včela!', 'Podávaj mi loptu!'], 'Oznamovacia veta prináša informáciu a končí bodkou.'],
    ['Ktorá veta je rozkazovacia?', 'Otvorte si zošity!', ['Otvoril si zošit.', 'Kde máš svoj zošit?', 'Jéj, nový zošit!'], 'Rozkazovacia veta niekomu niečo prikazuje alebo radí.'],
    ['Ktorá z týchto skupín obsahuje iba krátke samohlásky?', 'a, e, i, o, u, ä', ['b, c, d, f, g', 'á, é, í, ó, ú', 'h, ch, k, g'], 'Krátke samohlásky sa dajú pekne vyspievať bez prerušenia.'],
    ['Ktoré spoluhlásky sú tvrdé?', 'h, ch, k, g, d, t, n, l', ['č, ž, š, c, j', 'a, e, i, o, u', 'ď, ť, ň, ľ'], 'Tvrdé spoluhlásky sa ľahko pamätajú vetou: Chýba ti hlas? Ch, h, k, g, d, t, n, l.'],
    ['Ktoré spoluhlásky sú mäkké?', 'ď, ť, ň, ľ, č, ž, š, dž, c, dz, j', ['h, ch, k, g', 'a, á, e, é', 'b, m, p, r, s, v, z'], 'Po mäkkých spoluhláskach píšeme spravidla mäkké i/í.'],
    ['Ktorá dvojica písmen je slovenská dvojhláska?', 'ia, ie, iu, ô', ['ab, cd, ef', 'tr, kr, pr', 'sk, st, sl'], 'V slovenčine máme štyri dvojhlásky: ia, ie, iu a ô.'],
    ['V ktorom slove sa nachádza dvojhláska „ô“?', 'kôň', ['pes', 'auto', 'škola'], 'Kôň, stôl alebo ôsmy obsahujú krásne slovenské písmeno ô.'],
    ['V ktorom slove sa nachádza dvojhláska „ie“?', 'mlieko', ['macko', 'zima', 'okno'], 'Slovo mlieko vyslovujeme s mäkkou dvojhláskou ie.'],
    ['V ktorom slove sa nachádza dvojhláska „ia“?', 'vianoce', ['jeseň', 'kvet', 'lopta'], 'Vo slove Vianoce počuť na začiatku dvojhlásku ia.'],
    ['Ktoré slovo začína mäkkou spoluhláskou č?', 'čerešňa', ['jablko', 'hruška', 'banán'], 'Slovo čerešňa sa začína na mäkké č.'],
    ['Ktoré slovo je napísané správne s veľkým začiatočným písmenom?', 'Bratislava', ['bratislava', 'STôL', 'škola Bratislava'], 'Vlastné mená miest píšeme vždy s veľkým prvým písmenom.'],
    ['Ktoré slovo sa píše s veľkým začiatočným písmenom?', 'Slovensko', ['krajina', 'rieka', 'strom'], 'Názvy štátov a krajín píšeme vždy s veľkým písmenom.'],
    ['Akú farbu má väčšinou mäkké „i“? Ne-nie! Ktorým znakom rozlíšime dlhú samohlásku á od krátkej a?', 'dĺžňom (´)', ['mäkčeňom (ˇ)', 'vokáňom (^)', 'bodkou (.)'], 'Dĺžeň nám hovorí, že hlásku máme vysloviť dlhšie.'],
    ['Ako sa volá znamienko nad písmenami č, š, ž, ď, ť, ň, ľ?', 'mäkčeň (ˇ)', ['dĺžeň (´)', 'otáznik (?)', 'čiarka (,)'], 'Mäkčeň zmäkčuje spoluhlásku.'],
    ['Ako sa volá malá strieška nad písmenom ô?', 'vokáň (^)', ['dĺžeň (´)', 'mäkčeň (ˇ)', 'bodka (.)'], 'Vokáň mení o na dvojhlásku ô, ako v slove stôl.'],
    ['Ktoré slovo je množné číslo (viac vecí)?', 'knihy', ['kniha', 'zošit', 'ceruzka'], 'Knihy znamenajú dve alebo viac kníh – je to množné číslo.'],
    ['Ktoré slovo označuje iba jednu vec (jednotné číslo)?', 'lopta', ['lopty', 'jablká', 'stromy'], 'Jedna lopta je v jednotnom čísle.'],
    ['Ktoré slovo je zdrobnenina (zmenšené slovo)?', 'psíček', ['pes', 'psisko', 'vlk'], 'Zdrobnenina vyjadruje niečo malé a milé – psíček, domček, ručička.'],
    ['Ktoré slovo je slovom podradeným (konkrétna vec) k pojmu „ovocie“?', 'jahoda', ['mrkva', 'stolička', 'kameň'], 'Jahoda je druh ovocia.'],
    ['Ktoré slovo patrí k podstatným menám (odpovedá na otázku Kto? Čo?)?', 'včielka', ['lieta', 'žltý', 'rýchlo'], 'Včielka je meno živého tvora – je to podstatné meno.'],
    ['Ktoré slovo je sloveso (čo niekto robí)?', 'skákali', ['lopta', 'zelený', 'mama'], 'Slovesá vyjadrujú činnosť – skákať, čítať, spievať.'],
  ];
  for (const [q, a, w, e] of languageRules) bank.add(cat, q, a, w, e);

  // 6. Fairy tales & proverbs (~65)
  const titles = facts.fairyTales.map((t) => t.title);
  for (const t of facts.fairyTales) {
    const wrongs = pickUnique(titles, 3, new Set([t.title]));
    bank.add(cat, `V ktorej rozprávke sa objavuje „${t.hero}“ (${t.hint})?`, t.title, wrongs, `Je to známa rozprávka „${t.title}“.`);
  }
  const proverbEnds = facts.proverbs.map((p) => p.end);
  for (const p of facts.proverbs) {
    const wrongs = pickUnique(proverbEnds, 3, new Set([p.end]));
    bank.add(cat, `Doplň známe príslovie: ${p.start}`, p.end, wrongs, p.explanation);
  }

  // Fill remaining slovak questions with varied word-starting-letter, vowel/consonant checks, and reversed syllable checks
  const syllWords = facts.syllables.map((s) => s.word);
  let guard = 0;
  while (bank.count(cat) - startCount < target && guard < 1500) {
    guard += 1;
    const item = pick(facts.syllables);
    const sameNot = syllWords.filter((w) => w !== item.word);
    const matchCount = item.count;
    const others = shuffle(facts.syllables.filter((s) => s.count !== matchCount)).slice(0, 3).map((s) => s.word);
    if (others.length === 3 && bank.add(cat, `Ktoré z týchto slov má presne ${skPlural(matchCount, 'slabiku', 'slabiky', 'slabík')}?`, item.word, others, `Slovo „${item.word}“ má presne ${skPlural(matchCount, 'slabiku', 'slabiky', 'slabík')}.`)) {
      continue;
    }
    const wrongY = shuffle(iyOnlyY).slice(0, 3);
    const pickI = pick(iyOnlyI);
    if (sameNot.length && pickI && wrongY.length === 3) {
      bank.add(cat, `Nájdi správne napísané slovo s mäkkým i/í:`, pickI.correct, wrongY.map((w) => w.wrong), pickI.rule);
    }
  }
}

function generatePrvouka(bank, facts, target) {
  const cat = 'prvouka';
  const startCount = bank.count(cat);
  const animals = facts.animals;
  const allBabies = [...new Set(animals.map((a) => a.baby))];
  const allHabitats = [...new Set(animals.map((a) => a.habitat))];
  const groups = ['cicavec', 'vták', 'ryba', 'obojživelník', 'plaz', 'hmyz'];
  const diets = ['bylinožravec', 'mäsožravec', 'všežravec', 'hmyzožravec'];

  // 1. Animals: baby, group, habitat, diet, sound
  for (const a of animals) {
    if (!a.baby.startsWith('mláďa ') && !a.baby.startsWith('larva ')) {
      bank.add(cat, `Ako sa volá mláďa zvieraťa ${a.name}?`, a.baby, pickUnique(allBabies.filter((b) => !b.startsWith('mláďa ') && !b.startsWith('larva ')), 3, new Set([a.baby])), `Mláďatko zvieraťa ${a.name} sa volá ${a.baby}.`);
    }
  }
  for (const a of animals) {
    bank.add(cat, `Do ktorej skupiny zvierat patrí ${a.name}?`, a.group, groups.filter((g) => g !== a.group).slice(0, 3), `${a.name[0].toUpperCase() + a.name.slice(1)} patrí medzi ${a.group === 'hmyz' ? 'hmyz' : a.group + 'e'}.`);
  }
  for (const a of animals) {
    bank.add(cat, `Kde najčastejšie žije ${a.name}?`, a.habitat, pickUnique(allHabitats, 3, new Set([a.habitat])), `Domovom zvieraťa ${a.name} je ${a.habitat}.`);
  }
  for (const a of animals) {
    if (!diets.includes(a.diet)) continue;
    bank.add(cat, `Čo sa týka potravy, ${a.name} je:`, a.diet, diets.filter((d) => d !== a.diet), `Podľa potravy radíme toto zviera medzi typ: ${a.diet}.`);
  }
  for (const a of animals.filter((x) => x.sound)) {
    const otherSounds = animals.filter((x) => x.sound && x.sound !== a.sound).map((x) => x.sound);
    bank.add(cat, `Ktorý zvuk robí ${a.name}?`, a.sound, pickUnique(otherSounds, 3, new Set([a.sound])), `${a.name[0].toUpperCase() + a.name.slice(1)} sa ozýva typickým zvukom „${a.sound}“.`);
  }

  // 2. Trees & Produce
  const allFruits = [...new Set(facts.trees.map((t) => t.fruit))];
  for (const t of facts.trees) {
    bank.add(cat, `Je strom ${t.name} listnatý alebo ihličnatý?`, `${t.type} strom`, [t.type === 'listnatý' ? 'ihličnatý strom' : 'listnatý strom', 'palma z púšte', 'kaktus'], `${t.name[0].toUpperCase() + t.name.slice(1)} patrí medzi ${t.type === 'listnatý' ? 'listnaté' : 'ihličnaté'} stromy.`);
    bank.add(cat, `Aký plod rastie na strome ${t.name}?`, t.fruit, pickUnique(allFruits, 3, new Set([t.fruit])), `Plodom stromu ${t.name} je ${t.fruit}.`);
  }
  for (const p of facts.produce) {
    bank.add(cat, `Patrí ${p.name} medzi ovocie alebo zeleninu?`, p.kind, [p.kind === 'ovocie' ? 'zelenina' : 'ovocie', 'huby', 'obilnina'], `${p.name[0].toUpperCase() + p.name.slice(1)} zaraďujeme medzi ${p.kind}.`);
  }

  // 3. Months & seasons
  const monthNames = facts.months.map((m) => m.name);
  const seasons = ['jar', 'leto', 'jeseň', 'zima'];
  for (const m of facts.months) {
    bank.add(cat, `Do ktorého ročného obdobia patrí mesiac ${m.name}?`, m.season, seasons.filter((s) => s !== m.season), `${m.name[0].toUpperCase() + m.name.slice(1)} je mesiac v období ${m.season}. ${m.sign}`);
    bank.add(cat, `Ktorý v poradí je mesiac ${m.name} v roku?`, `${m.index}. mesiac`, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((x) => x !== m.index).slice(0, 3).map((x) => `${x}. mesiac`), `${m.name[0].toUpperCase() + m.name.slice(1)} je presne ${m.index}. mesiac v roku.`);
    bank.add(cat, `Ktorý mesiac sa najviac hodí k opisu: „${m.sign}“?`, m.name, pickUnique(monthNames, 3, new Set([m.name])), `Tento opis patrí mesiacu ${m.name}.`);
    const nextIdx = (m.index % 12);
    const nextMonth = facts.months[nextIdx].name;
    bank.add(cat, `Ktorý mesiac prichádza v kalendári hneď po mesiaci ${m.name}?`, nextMonth, pickUnique(monthNames, 3, new Set([m.name, nextMonth])), `Po mesiaci ${m.name} nasleduje ${nextMonth}.`);
  }

  // 4. Planets & space
  const planetNames = facts.planets.map((p) => p.name);
  for (const p of facts.planets) {
    bank.add(cat, `Ktorá planéta slnečnej sústavy má tento znak: „${p.fact}“?`, p.name, pickUnique(planetNames, 3, new Set([p.name])), `Je to planéta ${p.name} (${p.order}. od Slnka).`);
    bank.add(cat, `Ktorá v poradí od Slnka je planéta ${p.name}?`, `${p.order}. planéta`, [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => n !== p.order).slice(0, 3).map((n) => `${n}. planéta`), `${p.name} obieha ako ${p.order}. planéta od Slnka.`);
  }

  // 5. Human body, weather, nature core facts
  const natureCore = [
    ['Ktorým zmyslovým orgánom vidíme farby a tvary?', 'očami (zrak)', ['ušami (sluch)', 'nosom (čuch)', 'jazykom (chuť)'], 'Zrak je zmysel, ktorý nám umožňujú naše oči.'],
    ['Ktorým zmyslom vnímame krásnu pesničku?', 'sluchom (uši)', ['zrakom (oči)', 'čuchom (nos)', 'hmatom (koža)'], 'Zvuky zachytávame ušami pomocou sluchu.'],
    ['Ktorým zmyslom cítime vôňu kvetov alebo koláča?', 'čuchom (nos)', ['chuťou (jazyk)', 'sluchom (uši)', 'zrakom (oči)'], 'Vône rozpoznávame nosom vďaka čuchu.'],
    ['Ktorým zmyslom rozoznáme sladké od kyslého?', 'chuťou (jazyk)', ['hmatom (ruky)', 'zrakom (oči)', 'sluchom (uši)'], 'Na jazyku máme chuťové poháriky.'],
    ['Ktorým zmyslom zistíme, že je mačička hebká?', 'hmatom (koža)', ['čuchom (nos)', 'sluchom (uši)', 'chuťou (jazyk)'], 'Teplo, chlad a jemnosť cítime hmatom cez kožu.'],
    ['Koľko zmyslov má človek?', '5', ['3', '4', '8'], 'Máme zrak, sluch, čuch, chuť a hmat – spolu 5 zmyslov.'],
    ['Ktorý orgán pumpuje krv po celom našom tele?', 'srdce', ['žalúdok', 'pľúca', 'mozog'], 'Srdce bije bez prestávky a posiela krv do celého tela.'],
    ['Ktorý orgán nám pomáha dýchať vzduch?', 'pľúca', ['srdce', 'obličky', 'kosti'], 'Pri nádychu napĺňame pľúca čerstvým kyslíkom.'],
    ['Ktorý orgán nám pomáha myslieť, učiť sa a pamätať si?', 'mozog', ['žalúdok', 'koleno', 'srdce'], 'Mozog je ukrytý v lebke a riadi celé naše telo.'],
    ['Čo drží celé naše telo pevne pohromade ako opora?', 'kostra (kosti)', ['vlasy', 'nechty', 'zuby'], 'Dospelý človek má v kostre vyše 200 kostí.'],
    ['Koľkokrát za deň by sme si mali najmenej umývať zuby?', '2-krát (ráno a večer)', ['raz za týždeň', 'nikdy', 'len na Vianoce'], 'Čistením ráno aj večer chránime zúbky pred kazom.'],
    ['Prečo je dôležité piť čistú vodu každý deň?', 'telo ju potrebuje na život a energiu', ['aby sme stratili chuť', 'aby nám narástli krídla', 'nie je to potrebné'], 'Veľkú časť nášho tela tvorí voda, preto ju musíme dopĺňať.'],
    ['Ktorá časť rastliny rastie pod zemou a saje vodu?', 'koreň', ['kvet', 'list', 'plod'], 'Koreň upevňuje rastlinu v pôde a prijíma vodu.'],
    ['V ktorej časti rastliny sa tvoria semienka pre nové rastlinky?', 'v plode (z kvetu)', ['v koreni', 'v kôre', 'v tráve'], 'Po opelení kvetu dozrieva plod so semienkami.'],
    ['Čo potrebujú rastliny na to, aby zdravo rástli?', 'svetlo, vodu, vzduch a pôdu', ['iba tmu a sneh', 'len čokoládu', 'len televízor'], 'Rastliny potrebujú slniečko, vodu a živiny z pôdy.'],
    ['Prečo sú lesy a stromy pre nás také dôležité?', 'vyrábajú kyslík na dýchanie', ['robia tmu po celý deň', 'zohrievajú more', 'ničia dážď'], 'Stromy čistia vzduch a uvoľňujú vzácny kyslík.'],
    ['Ako sa volá jav, keď sa voda z mora vyparuje, tvorí oblaky a padá späť ako dážď?', 'kolobeh vody v prírode', ['búrka v pohári', 'úplnok Mesiaca', 'pohyb vetra'], 'Voda v prírode stále koluje dookola ako oblak, dážď a rieka.'],
    ['V akom skupenstve je voda, keď v zime zamrzne na ľad?', 'v pevnom skupenstve', ['v plynnom skupenstve', 'v tekutom skupenstve', 'v ohnivom'], 'Ľad a sneh sú pevné formy vody.'],
    ['Pri akej teplote zamŕza čistá voda na ľad?', '0 °C', ['10 °C', '50 °C', '100 °C'], 'Pri nula stupňoch Celzia začína voda mrznúť.'],
    ['Pri akej teplote začne voda vrieť v hrnci?', '100 °C', ['0 °C', '37 °C', '50 °C'], 'Pri 100 °C sa voda mení na horúcu paru.'],
    ['Ktorá hviezda je k našej Zemi úplne najbližšie?', 'Slnko', ['Mesiac', 'Mars', 'Polárka'], 'Slnko je obrovská žeravá hviezda, ktorá nám dáva svetlo a teplo.'],
    ['Čo vznikne na Zemi v dôsledku jej otáčania okolo vlastnej osi?', 'deň a noc', ['štyri ročné obdobia', 'dúha', 'búrka'], 'Zem sa otočí raz za 24 hodín, preto sa strieda deň a noc.'],
    ['Ako dlho trvá, kým naša Zem raz obehne okolo Slnka?', '1 rok (365 dní)', ['1 deň', '1 týždeň', '1 mesiac'], 'Počas tohto roka sa vystriedajú jar, leto, jeseň a zima.'],
    ['Čo je Mesiac?', 'prirodzená družica Zeme', ['planéta', 'veľká hviezda', 'oblak plynu'], 'Mesiac obieha okolo Zeme a odráža svetlo zo Slnka.'],
    ['Ktorý vták na jeseň odlieta do teplých krajín?', 'lastovička', ['vrabec', 'sýkorka', 'ďateľ'], 'Lastovičky a bociany lietajú na zimu za teplom do Afriky.'],
    ['Ktoré zviera v zime prespáva zimným spánkom?', 'ježko', ['vlk', 'zajac', 'líška'], 'Ježko, medveď či netopier si v zime dlho zdriemnu.'],
    ['Ktorý strom je symbolom Slovenska a má srdcovité listy?', 'lipa', ['palma', 'banánovník', 'kaktus'], 'Lipa má voňavé kvety a je považovaná za náš národný strom.'],
    ['Akú farbu má väčšina listov na stromoch na jar a v lete?', 'zelenú', ['modrú', 'bielu', 'čiernu'], 'Listy sú zelené vďaka látke zvanej chlorofyl.'],
    ['Ktorá ročná doba prináša najviac farebného opadaného lístia?', 'jeseň', ['jar', 'leto', 'zima'], 'Na jeseň sa listy sfarbia do žlta, oranžova a červena.'],
    ['Ktorý kvet vykukne medzi prvými spod snehu na začiatku jari?', 'snežienka', ['slnečnica', 'ruža', 'chryzantéma'], 'Snežienka je milým poslom prichádzajúcej jari.'],
    ['Ktorá huba je veľmi jedovatá a poznáš ju podľa červeného klobúka s bielymi bodkami?', 'muchotrávka červená', ['dubák', 'kuriatko', 'bedľa'], 'Muchotrávka červená je krásna, ale veľmi jedovatá!'],
    ['Koľko nôh má každý správny hmyz (napr. mravec či včela)?', '6 nôh', ['4 nohy', '8 nôh', '2 nohy'], 'Hmyz má vždy 6 nôh; pavúk má 8, takže patrí medzi pavúkovce.'],
    ['Koľko nôh má pavúk?', '8 nôh', ['6 nôh', '4 nohy', '10 nôh'], 'Pavúk nie je hmyz – má vždy 8 nôh.'],
    ['Ktorý morský tvor je vlastne najväčší cicavec na Zemi?', 'veľryba (vráskavec obrovský)', ['žralok', 'delfín', 'chobotnica'], 'Veľryby dýchajú vzduch pľúcami, preto sú cicavce.'],
    ['Ktorý vták nevie lietať, ale skvelo pláva v studenom mori?', 'tučniak', ['orol', 'lastovička', 'bocian'], 'Tučniak používa krídla pod vodou ako šikovné plutvy.'],
    ['Z čoho robia včielky sladký med?', 'z kvetového nektáru', ['zo snehu', 'z kameňov', 'z trávy'], 'Včely zbierajú nektár z kvetov a v úli ho menia na med.'],
    ['Akú farbu má čerstvá krv človeka?', 'červenú', ['modrú', 'zelenú', 'žltú'], 'Červenú farbu dodávajú krvi červené krvinky.'],
    ['Ktoré zviera má veľmi dlhý krk, aby dosiahlo na lístie vysokých stromov?', 'žirafa', ['slon', 'hroch', 'lev'], 'Žirafa je najvyšším suchozemským zvieraťom na svete.'],
    ['Ktoré zviera vie meniť farbu kože, aby sa ukrylo?', 'chameleón', ['vlk', 'zajac', 'sliepka'], 'Chameleón sa takto šikovne maskuje v lístí.'],
    ['Čo urobíme s plastovou fľašou, keď ju dopijeme?', 'vyhodíme ju do žltého kontajnera', ['hodíme ju do rieky', 'necháme ju v lese', 'zakopeme do záhrady'], 'Triedenie plastov do žltého koša pomáha chrániť prírodu.'],
    ['Do ktorého farebného koša patrí starý papier a kartón?', 'do modrého kontajnera', ['do žltého', 'do zeleného', 'do čierneho'], 'Modrý kôš je určený na recykláciu papiera.'],
    ['Do ktorého farebného kontajnera patrí sklenená fľaša?', 'do zeleného kontajnera', ['do modrého', 'do červeného', 'do hnedého'], 'Sklo triedime do zeleného kontajnera.'],
  ];
  for (const [q, a, w, e] of natureCore) bank.add(cat, q, a, w, e);

  // Extra genuine prvouka facts: living vs non-living, food origin, month lengths
  const livingItems = [
    ['kameň', 'neživá príroda', 'Kameň nerastie, nedýcha ani nepotrebuje potravu.'],
    ['piesok', 'neživá príroda', 'Piesok patrí do neživej prírody.'],
    ['voda v potoku', 'neživá príroda', 'Voda je pre život veľmi dôležitá, no sama patrí do neživej prírody.'],
    ['slnečné svetlo', 'neživá príroda', 'Slnko dáva svetlo a teplo, je súčasťou neživej prírody.'],
    ['vietor', 'neživá príroda', 'Vietor je prúdiaci vzduch a patrí do neživej prírody.'],
    ['snehová vločka', 'neživá príroda', 'Vločka je zamrznutá voda – neživá príroda.'],
    ['dub v lese', 'živá príroda', 'Stromy rastú, pijú vodu a tvoria kyslík – patria do živej prírody.'],
    ['motýľ na lúke', 'živá príroda', 'Motýľ dýcha, pohybuje sa a živí – je súčasťou živej prírody.'],
    ['človek', 'živá príroda', 'Ľudia sú tiež súčasťou živej prírody a máme ju chrániť.'],
    ['púpava', 'živá príroda', 'Kvetina rastie zo semienka, preto patrí do živej prírody.'],
    ['hubový hríb', 'živá príroda', 'Huby rastú a rozmnožujú sa výtrusmi – patria do živej prírody.'],
    ['mravček', 'živá príroda', 'Mravec sa pohybuje, pracuje a živí sa – je živý tvor.'],
  ];
  for (const [thing, kind, exp] of livingItems) {
    bank.add(cat, `Patrí „${thing}“ medzi živú alebo neživú prírodu?`, kind, [kind === 'živá príroda' ? 'neživá príroda' : 'živá príroda', 'ľudský vynález', 'dopravná značka'], exp);
  }
  const origins = [
    ['kravské mlieko', 'krava', ['sliepka', 'ovca', 'prasa'], 'Mlieko, z ktorého robíme syr a jogurt, pochádza najčastejšie od kravy.'],
    ['slepačie vajíčko', 'sliepka', ['krava', 'kôň', 'koza'], 'Vajíčka na raňajky znášajú sliepky.'],
    ['včelí med', 'včela', ['mravec', 'motýľ', 'osa'], 'Sladký med vyrábajú usilovné včielky z nektáru.'],
    ['ovčia vlna', 'ovca', ['krava', 'pes', 'sliepka'], 'Z ovčej vlny sa priadza teplé svetre a čiapky.'],
    ['biele pečivo (chlieb)', 'obilie (pšenica)', ['jablko', 'zemiak', 'mrkva'], 'Múka na chlieb a rožky sa melie z obilných zrniek.'],
    ['hranolky', 'zemiaky', ['mrkva', 'jablko', 'hruška'], 'Hranolky aj zemiaková kaša sa robia zo zemiakov.'],
    ['čokoláda', 'kakaové bôby', ['kukurica', 'cibuľa', 'petržlen'], 'Kakao rastie v teplých krajinách na strome kakaovník.'],
    ['olej zo slnečnice', 'slnečnica', ['smrek', 'tulipán', 'púpava'], 'Zo semienok žltej slnečnice sa lisuje kuchynský olej.'],
    ['popcorn', 'kukurica', ['ryža', 'hrášok', 'ovos'], 'Zrnká kukurice pri teple puknú a vznikne chrumkavý popcorn.'],
    ['kečup', 'paradajky', ['paprika', 'uhorka', 'cibuľa'], 'Kečup sa pripravuje z dozretých červených paradajok.'],
    ['hrozienka', 'hrozno', ['slivky', 'čerešne', 'maliny'], 'Hrozienka sú jednoducho sladké vysušené bobule hrozna.'],
    ['cestoviny', 'múka a vajíčka', ['mrkva a cukor', 'mlieko a kakao', 'ryža a soľ'], 'Špagety či kolienka sú vyrobené z múky (a niekedy vajíčok).'],
  ];
  for (const [product, src, w, e] of origins) {
    bank.add(cat, `Z čoho alebo od ktorého zvieraťa pochádza „${product}“?`, src, w, e);
  }
  for (const m of facts.months) {
    const prevIdx = (m.index + 10) % 12;
    const prevMonth = facts.months[prevIdx].name;
    bank.add(cat, `Ktorý mesiac predchádza mesiacu ${m.name}?`, prevMonth, pickUnique(monthNames, 3, new Set([m.name, prevMonth])), `Hneď pred mesiacom ${m.name} je ${prevMonth}.`);
    bank.add(cat, `Koľko dní má bežne mesiac ${m.name} (mimo priestupného roka)?`, `${m.days} dní`, ['28 dní', '29 dní', '30 dní', '31 dní'].filter((d) => d !== `${m.days} dní`), `${m.name[0].toUpperCase() + m.name.slice(1)} má v bežnom roku ${m.days} dní.`);
  }
  // Fill remaining prvouka naturally via cross-checks of animals/trees/produce/planets with unique prompts
  let guard = 0;
  while (bank.count(cat) - startCount < target && guard < 2000) {
    guard += 1;
    const mode = guard % 4;
    if (mode === 0) {
      const a = pick(animals);
      const wrongs = pickUnique(animals.filter((x) => x.group !== a.group).map((x) => x.name), 3);
      bank.add(cat, `Ktoré zviera zo štvorice „${[a.name, ...wrongs].join(', ')}“ je ${a.group}?`, a.name, wrongs, `${a.name[0].toUpperCase() + a.name.slice(1)} patrí medzi skupinu: ${a.group}.`);
    } else if (mode === 1) {
      const a = pick(animals.filter((x) => diets.includes(x.diet)));
      const wrongs = pickUnique(animals.filter((x) => x.diet !== a.diet).map((x) => x.name), 3);
      bank.add(cat, `Ktoré zviera spomedzi „${[a.name, ...wrongs].join(', ')}“ je ${a.diet}?`, a.name, wrongs, `Podľa potravy je ${a.name} typický ${a.diet}.`);
    } else if (mode === 2) {
      const p = pick(facts.produce);
      const wrongs = pickUnique(facts.produce.filter((x) => x.kind !== p.kind).map((x) => x.name), 3);
      bank.add(cat, `Vyber ${p.kind} z ponuky: ${shuffle([p.name, ...wrongs]).join(', ')}`, p.name, wrongs, `${p.name[0].toUpperCase() + p.name.slice(1)} patrí medzi ${p.kind}.`);
    } else {
      const t = pick(facts.trees);
      const wrongs = pickUnique(facts.trees.filter((x) => x.type !== t.type).map((x) => x.name), 3);
      bank.add(cat, `Ktorý z týchto stromov (${shuffle([t.name, ...wrongs]).join(', ')}) je ${t.type}?`, t.name, wrongs, `${t.name[0].toUpperCase() + t.name.slice(1)} je ${t.type} strom.`);
    }
  }
}

function generateWorld(bank, facts, flags, target) {
  const cat = 'svet_okolo_nas';
  const startCount = bank.count(cat);

  // 1. Slovak cities & rivers & landmarks
  const rivers = [...new Set(facts.slovakiaCities.map((c) => c.river))];
  const regions = [...new Set(facts.slovakiaCities.map((c) => c.region))];
  for (const c of facts.slovakiaCities) {
    bank.add(cat, `Ktorá rieka preteká mestom ${c.name}?`, c.river, pickUnique(rivers, 3, new Set([c.river])), `Mestom ${c.name} preteká rieka ${c.river}.`);
    bank.add(cat, `Ktorá známa pamiatka alebo zaujímavosť sa nachádza v meste ${c.name}?`, c.landmark, pickUnique(facts.slovakiaCities.map((x) => x.landmark), 3, new Set([c.landmark])), `V meste ${c.name} nájdeš: ${c.landmark}.`);
    bank.add(cat, `V ktorom kraji Slovenska leží mesto ${c.name}?`, c.region, pickUnique(regions, 3, new Set([c.region])), `Mesto ${c.name} patrí do kraja: ${c.region}.`);
  }

  // 2. Slovakia, World, Traffic, Colors, Music, Sports core facts
  const worldCore = [
    ['Aké je hlavné mesto Slovenska?', 'Bratislava', ['Košice', 'Žilina', 'Banská Bystrica'], 'Bratislava leží na rieke Dunaj a je naším hlavným mestom.'],
    ['Ktoré mesto je druhé najväčšie na Slovensku?', 'Košice', ['Trnava', 'Nitra', 'Poprad'], 'Košice ležia na východe Slovenska a stojí tam Dóm svätej Alžbety.'],
    ['Ktoré pohorie je najvyššie na Slovensku?', 'Vysoké Tatry', ['Malé Karpaty', 'Nízke Tatry', 'Veľká Fatra'], 'Vysoké Tatry sú naše najvyššie a najznámejšie veľhory.'],
    ['Ako sa volá najvyšší vrch Slovenska?', 'Gerlachovský štít', ['Kriváň', 'Lomnický štít', 'Rysy'], 'Gerlachovský štít meria 2 655 metrov nad morom.'],
    ['Ktorá rieka je najdlhšia spomedzi tých, čo tečú celým Slovenskom?', 'Váh', ['Dunaj', 'Hron', 'Nitra'], 'Rieka Váh meria až 406 km a vzniká sútokom Bieleho a Čierneho Váhu.'],
    ['Ktoré farby sú na slovenskej štátnej vlajke?', 'biela, modrá a červená', ['zelená, biela a červená', 'modrá a žltá', 'čierna, červená a žltá'], 'Slovenská vlajka má tri vodorovné pruhy a štátny znak s dvojkrížom.'],
    ['Koľko vrchov je zobrazených v slovenskom štátnom znaku?', '3 (trojvršie)', ['2', '4', '5'], 'Tri modré vrchy predstavujú Tatru, Matru a Fatru.'],
    ['Akou menou sa platí na Slovensku?', 'euro', ['česká koruna', 'maďarský forint', 'poľský zlotý'], 'Na Slovensku platíme eurami a centami od roku 2009.'],
    ['Koľko štátov susedí so Slovenskom?', '5', ['3', '4', '6'], 'Sú to Česko, Poľsko, Ukrajina, Maďarsko a Rakúsko.'],
    ['Ktorá krajina je západným susedom Slovenska?', 'Rakúsko a Česko', ['Poľsko', 'Ukrajina', 'Maďarsko'], 'Na západ od Slovenska ležia Rakúsko a Česko.'],
    ['Ktorá krajina susedí so Slovenskom na juhu?', 'Maďarsko', ['Poľsko', 'Ukrajina', 'Nemecko'], 'Našou najdlhšou hranicou je južná hranica s Maďarskom.'],
    ['Ktorá krajina susedí so Slovenskom na severe?', 'Poľsko', ['Maďarsko', 'Rakúsko', 'Rumunsko'], 'Na severe sa s Poľskom delíme o Vysoké Tatry.'],
    ['Ktorá krajina susedí so Slovenskom na východe?', 'Ukrajina', ['Rakúsko', 'Česko', 'Taliansko'], 'Na východe má Slovensko spoločnú hranicu s Ukrajinou.'],
    ['Ktorý štát NESUSEDÍ so Slovenskom?', 'Nemecko', ['Česko', 'Rakúsko', 'Poľsko'], 'Medzi Slovenskom a Nemeckom leží Česko a Rakúsko.'],
    ['V ktorom meste na Slovensku sa nachádza známy rozprávkový zámok a najstaršia ZOO?', 'Bojnice', ['Košice', 'Prešov', 'Komárno'], 'Bojnický zámok a ZOO sú obľúbeným cieľom školských výletov.'],
    ['Ktorá naša jaskyňa sa preslávila ľadom aj uprostred leta?', 'Dobšinská ľadová jaskyňa', ['Demänovská jaskyňa slobody', 'Domica', 'Ochtinská jaskyňa'], 'V Dobšinskej ľadovej jaskyni zostáva ľad počas celého roka.'],
    ['Ktoré známe pleso sa nachádza priamo vo Vysokých Tatrách?', 'Štrbské pleso', ['Balaton', 'Bajkal', 'Loch Ness'], 'Štrbské pleso je obľúbené horské jazero vo Vysokých Tatrách.'],
    ['Na ktorom kontinente leží Slovensko?', 'Európa', ['Ázia', 'Afrika', 'Južná Amerika'], 'Slovensko leží priamo v srdci Európy.'],
    ['Ktoré číslo vytočíme pri každej vážnej núdzi na Slovensku (spoločná tiesňová linka)?', '112', ['999', '100', '123'], 'Číslo 112 je jednotné európske číslo tiesňového volania.'],
    ['Aké je telefónne číslo na hasičov na Slovensku?', '150', ['155', '158', '118'], 'Hasičov voláme na čísle 150 (alebo 112).'],
    ['Aké je telefónne číslo na záchrannú službu (sanitku)?', '155', ['150', '158', '114'], 'Rýchlu zdravotnú pomoc voláme na čísle 155.'],
    ['Aké je telefónne číslo na políciu na Slovensku?', '158', ['150', '155', '116'], 'Políciu voláme na telefónnom čísle 158.'],
    ['Ktorá farba na semafore znamená „STOJ!“?', 'červená', ['zelená', 'modrá', 'biela'], 'Na červenú nikdy nevkroč na cestu ani na bicykli.'],
    ['Ktorá farba na semafore umožňuje bezpečne prejsť cez cestu?', 'zelená', ['červená', 'oranžová', 'žltá'], 'Aj na zelenú sa pre istotu vždy rozhliadni doľava a doprava.'],
    ['Ako sa volá pruhované miesto na ceste, cez ktoré prechádzajú chodci?', 'priechod pre chodcov (zebra)', ['parkovisko', 'kruháč', 'diaľnica'], 'Pruhovaný biely priechod pre chodcov všetci poznáme ako zebru.'],
    ['Čo si musí dieťa vždy nasadiť na hlavu, keď jazdí na bicykli alebo kolobežke?', 'prilbu', ['slnečné okuliare', 'šál', 'čiapku bez pásu'], 'Cyklistická prilba chráni našu hlavu pri páde.'],
    ['Aký tvar má dopravná značka STOP?', 'osemhranný (osemstranný)', ['okrúhly', 'trojuholníkový', 'štvorcový'], 'Červená osemhranná značka STOP je ľahko rozoznateľná z každého uhla.'],
    ['Čo musí mať na bunde chodec v tme, aby ho vodič auta včas videl?', 'reflexný prvok', ['ťažký batoh', 'čierny klobúk', 'slúchadlá'], 'Reflexná páska alebo prívesok v svetlách auta krásne žiari!'],
    ['Na ktorú stranu sa pri prechádzaní cez cestu pozrieme ako na prvú?', 'doľava', ['dozadu', 'nahor', 'len doprava'], 'Najprv sa pozrieme doľava, potom doprava a znova doľava.'],
    ['Čo znamenajú modré okrúhle dopravné značky?', 'príkazové značky', ['zákaz', 'nebezpečenstvo', 'odbočka na obed'], 'Modrý kruh prikazuje, napríklad cestička pre cyklistov.'],
    ['Čo znamenajú trojuholníkové dopravné značky s červeným okrajom?', 'výstrahu (pozor na nebezpečenstvo)', ['parkovisko', 'diaľnicu', 'hotel'], 'Napríklad pozor deti alebo pozor zver na ceste!'],
    ['Koľko je na svete hlavných svetových strán?', '4 (sever, juh, východ, západ)', ['2', '6', '8'], 'Určujeme ich pomocou kompasu alebo buzoly.'],
    ['Ktorá farba vznikne, keď zmiešame modrú a žltú farbu?', 'zelená', ['fialová', 'oranžová', 'hnedá'], 'Modrá so žltou sa vždy spoja do krásnej zelenej farby.'],
    ['Ktorá farba vznikne, keď zmiešame červenú a žltú farbu?', 'oranžová', ['zelená', 'fialová', 'modrá'], 'Červená so žltou vytvoria teplú oranžovú ako pomaranč.'],
    ['Ktorá farba vznikne, keď zmiešame červenú a modrú farbu?', 'fialová', ['zelená', 'oranžová', 'žltá'], 'Červená a modrá vytvoria fialovú farbu.'],
    ['Ktorá farba vznikne, keď zmiešame červenú a bielu farbu?', 'ružová', ['zelená', 'čierna', 'žltá'], 'Biela farba zosvetlí červenú na jemnú ružovú.'],
    ['Ktorý oceán je úplne najväčší na celej našej Zemi?', 'Tichý oceán (Pacifik)', ['Atlantický oceán', 'Indický oceán', 'Severný ľadový oceán'], 'Tichý oceán zaberá takmer tretinu povrchu našej planéty.'],
    ['V ktorom meste stojí slávna Eiffelova veža?', 'Paríž', ['Londýn', 'Rím', 'Berlín'], 'Eiffelova veža je symbolom Francúzska a mesta Paríž.'],
    ['V ktorej krajine stoja obrovské starobylé pyramídy a Sfinga?', 'Egypt', ['Kanada', 'Austrália', 'Japonsko'], 'Pyramídy v Egypte patria medzi najslávnejšie stavby sveta.'],
    ['Na ktorom kontinente žijú vo voľnej prírode kengury a koaly?', 'Austrália', ['Európa', 'Afrika', 'Severná Amerika'], 'Kengury aj koaly sú jedinečnými symbolmi Austrálie.'],
    ['Na ktorom kontinente žijú vo voľnej prírode žirafy, zebry a levy na savane?', 'Afrika', ['Európa', 'Ázia', 'Austrália'], 'Africké safari je plné známych divých zvierat.'],
    ['Z ktorej krajiny pochádza chutná pizza a zmrzlina gelato?', 'Taliansko', ['Švédsko', 'Rusko', 'Brazília'], 'Taliansko na mape pripomína vysokú čižmu.'],
    ['Ktorá krajina je domovom obľúbenej stavebnice LEGO?', 'Dánsko', ['Španielsko', 'Poľsko', 'Egypt'], 'Farebné kocky LEGO vznikli práve v Dánsku.'],
    ['Kde na našej Zemi žijú tučniaky vo voľnej prírode na ľadovej pevnine?', 'Antarktída (južný pól)', ['Arktída (severný pól)', 'Sahara', 'Tatry'], 'Tučniaky žijú na juhu a ľadové medvede na severe!'],
    ['Kde žijú biele ľadové medvede?', 'Arktída (severný pól)', ['Antarktída (južný pól)', 'Austrália', 'savana v Afrike'], 'Ľadové medvede sa na južnom póle s tučniakmi nestretnú.'],
    ['Koľko kruhov má olympijská vlajka?', '5', ['3', '4', '6'], 'Päť farebných prepojených kruhov symbolizuje päť častí sveta.'],
    ['Ktorý hudobný nástroj má čierne a biele klávesy?', 'klavír', ['gitara', 'husle', 'bubon'], 'Klavír patrí medzi klávesové nástroje.'],
    ['Ktorý hudobný nástroj má zvyčajne 6 strún a hrá sa na ňom brnkaním?', 'gitara', ['flauta', 'bubon', 'klavír'], 'Gitara je obľúbený strunový nástroj pri táboráku aj v kapele.'],
    ['Ktorý malý dychový nástroj nosia deti často do školy na hudobnú výchovu?', 'flauta', ['basa', 'bubon', 'klavír'], 'Zobcová flauta je skvelý nástroj pre začínajúcich hudobníkov.'],
    ['Ktorý prístroj nám ukáže, kde je sever?', 'kompas (buzola)', ['teplomer', 'váha', 'pravítko'], 'Magnetická strelka v kompase vždy smeruje na sever.'],
  ];
  for (const [q, a, w, e] of worldCore) bank.add(cat, q, a, w, e);

  // 3. Professions (tool + work = ~135)
  const profNames = facts.professions.map((p) => p.name);
  const profTools = facts.professions.map((p) => p.tool);
  for (const p of facts.professions) {
    bank.add(cat, `Ktoré povolanie ${p.work}?`, p.name, pickUnique(profNames, 3, new Set([p.name])), `Práve ${p.name} ${p.work}.`);
    bank.add(cat, `Ktorý predmet alebo nástroj typicky používa ${p.name}?`, p.tool, pickUnique(profTools, 3, new Set([p.tool])), `${p.name[0].toUpperCase() + p.name.slice(1)} pri práci potrebuje nástroj: ${p.tool}.`);
    bank.add(cat, `Kto pri svojej práci najčastejšie používa predmet: ${p.tool}?`, p.name, pickUnique(profNames, 3, new Set([p.name])), `Tento nástroj (${p.tool}) používa ${p.name}.`);
  }

  // 4. Riddles (30)
  for (const r of facts.riddles) {
    bank.add(cat, r.q, r.a, r.wrong, r.exp);
  }

  // 5. Well-known countries & capitals (European + kid-famous world countries from flags.json)
  const wellKnownCodes = new Set([
    'sk','cz','pl','at','hu','ua','de','fr','it','es','pt','gb','ie','nl','be','ch','se','no','fi','dk','gr','hr','si','bg','ro','rs','is','mt','cy','tr',
    'us','ca','mx','br','ar','eg','jp','cn','in','au','nz','za','kr','th','ke','pe'
  ]);
  const famousFlags = flags.filter((f) => wellKnownCodes.has(f.code) && f.code !== 'sk');
  const allCapitals = flags.map((f) => f.capital);
  const allCountryNames = flags.map((f) => f.name);
  const continents = ['Európa', 'Ázia', 'Afrika', 'Severná Amerika', 'Južná Amerika', 'Oceánia'];
  for (const f of famousFlags) {
    bank.add(cat, `Aké je hlavné mesto krajiny ${f.name}?`, f.capital, pickUnique(allCapitals, 3, new Set([f.capital])), `Hlavným mestom krajiny ${f.name} je ${f.capital}.`);
    bank.add(cat, `Na ktorom kontinente leží krajina ${f.name}?`, f.continent, continents.filter((c) => c !== f.continent).slice(0, 3), `${f.name} sa nachádza na kontinente ${f.continent}.`);
    bank.add(cat, `V ktorej krajine leží hlavné mesto ${f.capital}?`, f.name, pickUnique(allCountryNames, 3, new Set([f.name])), `${f.capital} je hlavným mestom krajiny ${f.name}.`);
  }

  // 6. Odd one out with explicit option list inside prompt (100% unique & readable!)
  let guard = 0;
  while (bank.count(cat) - startCount < target && guard < 2500) {
    guard += 1;
    const grp = pick(facts.oddOneOutGroups);
    const three = shuffle(grp.items).slice(0, 3);
    const intruder = pick(grp.intruders);
    const shown = shuffle([...three, intruder]);
    bank.add(
      cat,
      `Ktoré slovo nepatrí do skupiny „${grp.label}“: ${shown.join(', ')}?`,
      intruder,
      three,
      `Tri slová patria do skupiny „${grp.label}“, ale „${intruder}“ tam nepatrí.`,
    );
  }
}

function main() {
  const facts = JSON.parse(fs.readFileSync(FACTS_PATH, 'utf8'));
  const flags = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'flags.json'), 'utf8'));
  const bank = new BankBuilder();

  generateMath(bank, 650);
  generateSlovak(bank, facts, 450);
  generatePrvouka(bank, facts, 450);
  generateWorld(bank, facts, flags, 450);

  // Trim strictly per category to balanced exact quotas summing to 2000
  const quotas = {
    matematika: 650,
    slovensky_jazyk: 450,
    prvouka: 450,
    svet_okolo_nas: 450,
  };
  const finalItems = [];
  const usedCounts = {};
  for (const item of bank.items) {
    const c = item.category;
    if ((usedCounts[c] || 0) >= quotas[c]) continue;
    usedCounts[c] = (usedCounts[c] || 0) + 1;
    finalItems.push(item);
  }
  // Re-index IDs cleanly and rebalance correctIndex evenly
  const balanced = finalItems.map((item, idx) => {
    const rightText = item.options[item.correctIndex];
    const wrongTexts = item.options.filter((_, oi) => oi !== item.correctIndex);
    const targetIdx = idx % 4;
    const opts = [];
    let wi = 0;
    for (let i = 0; i < 4; i += 1) {
      opts.push(i === targetIdx ? rightText : wrongTexts[wi++]);
    }
    return {
      ...item,
      id: `school_${String(idx + 1).padStart(4, '0')}`,
      options: opts,
      correctIndex: targetIdx,
    };
  });

  if (balanced.length !== TARGET_TOTAL) {
    console.error(`Expected exactly ${TARGET_TOTAL} school questions, got ${balanced.length}`);
    console.error('Available counts:', bank.categoryCounts);
    console.error('Used counts:', usedCounts);
    process.exit(1);
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(balanced, null, 2) + '\n', 'utf8');
  console.log(`Generated ${balanced.length} unique school questions -> ${OUT_PATH}`);
  console.log('Category breakdown:', usedCounts);
}

main();
