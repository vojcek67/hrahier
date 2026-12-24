import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const EXPECTED_QUESTIONS = 2000;
const EXPECTED_FLAGS = 195;
const ALLOWED_CONTINENTS = new Set([
  'Európa',
  'Ázia',
  'Afrika',
  'Severná Amerika',
  'Južná Amerika',
  'Oceánia',
]);

function norm(s) {
  return String(s).trim().replace(/\s+/g, ' ').toLowerCase();
}

function fail(msg) {
  console.error(`❌ CHYBA VALIDÁCIE: ${msg}`);
  process.exitCode = 1;
}

function validateQuestionsFile(relPath, expectedCount) {
  const fullPath = path.join(ROOT, relPath);
  if (!fs.existsSync(fullPath)) {
    fail(`Súbor neexistuje: ${relPath}`);
    return;
  }
  const items = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  if (!Array.isArray(items)) {
    fail(`${relPath} musí byť JSON pole.`);
    return;
  }
  if (items.length !== expectedCount) {
    fail(`${relPath}: očakávaný počet ${expectedCount}, nájdený ${items.length}.`);
  }

  const ids = new Set();
  const questions = new Set();
  const categories = {};
  const indexDist = [0, 0, 0, 0];

  items.forEach((item, idx) => {
    const loc = `${relPath}[${idx}]`;
    for (const field of ['id', 'category', 'question', 'options', 'correctIndex', 'explanation']) {
      if (!(field in item)) fail(`${loc}: chýba pole '${field}'`);
    }
    if (typeof item.id !== 'string' || !item.id.trim()) fail(`${loc}: neplatné id`);
    if (ids.has(item.id)) fail(`${loc}: duplicitné id '${item.id}'`);
    ids.add(item.id);

    if (typeof item.question !== 'string' || item.question.trim().length < 5) {
      fail(`${loc}: príliš krátka alebo prázdna otázka`);
    }
    const qNorm = norm(item.question);
    if (questions.has(qNorm)) {
      fail(`${loc}: duplicitný text otázky '${item.question}'`);
    }
    questions.add(qNorm);

    if (!Array.isArray(item.options) || item.options.length !== 4) {
      fail(`${loc}: pole options musí mať presne 4 položky`);
    } else {
      const optSet = new Set();
      for (const opt of item.options) {
        if (typeof opt !== 'string' || !opt.trim()) {
          fail(`${loc}: prázdna možnosť`);
        }
        const on = norm(opt);
        if (optSet.has(on)) {
          fail(`${loc}: duplicitná možnosť '${opt}'`);
        }
        optSet.add(on);
      }
    }

    if (!Number.isInteger(item.correctIndex) || item.correctIndex < 0 || item.correctIndex > 3) {
      fail(`${loc}: correctIndex musí byť 0–3`);
    } else {
      indexDist[item.correctIndex] += 1;
    }

    if (typeof item.explanation !== 'string' || item.explanation.trim().length < 5) {
      fail(`${loc}: chýba alebo je príliš krátke vysvetlenie`);
    }

    categories[item.category] = (categories[item.category] || 0) + 1;
  });

  // Check balanced answer distribution (20% - 30% each)
  for (let i = 0; i < 4; i += 1) {
    const pct = (indexDist[i] / Math.max(items.length, 1)) * 100;
    if (pct < 20 || pct > 30) {
      fail(`${relPath}: nevyvážený correctIndex[${i}] = ${pct.toFixed(1)}%`);
    }
  }

  console.log(`✅ ${relPath}: ${items.length} unikátnych otázok, 0 duplicít`);
  console.log(`   Kategórie:`, categories);
  console.log(`   Rozloženie A/B/C/D:`, indexDist);
}

function validateFlagsFile(relPath) {
  const fullPath = path.join(ROOT, relPath);
  if (!fs.existsSync(fullPath)) {
    fail(`Súbor neexistuje: ${relPath}`);
    return;
  }
  const items = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  if (!Array.isArray(items) || items.length !== EXPECTED_FLAGS) {
    fail(`${relPath}: očakávaných ${EXPECTED_FLAGS} krajín, nájdených ${Array.isArray(items) ? items.length : 'neplatné pole'}.`);
  }

  const codes = new Set();
  const names = new Set();
  const continents = {};

  items.forEach((f, idx) => {
    const loc = `${relPath}[${idx}]`;
    if (!/^[a-z]{2}$/.test(f.code)) fail(`${loc}: neplatný ISO kód '${f.code}'`);
    if (codes.has(f.code)) fail(`${loc}: duplicitný kód '${f.code}'`);
    codes.add(f.code);

    if (typeof f.name !== 'string' || !f.name.trim()) fail(`${loc}: chýba názov`);
    const nn = norm(f.name);
    if (names.has(nn)) fail(`${loc}: duplicitný názov '${f.name}'`);
    names.add(nn);

    if (!ALLOWED_CONTINENTS.has(f.continent)) fail(`${loc}: neplatný kontinent '${f.continent}'`);
    continents[f.continent] = (continents[f.continent] || 0) + 1;

    if (typeof f.capital !== 'string' || !f.capital.trim()) fail(`${loc}: chýba hlavné mesto`);
    if (typeof f.fact !== 'string' || f.fact.trim().length < 10) fail(`${loc}: chýba zaujímavosť`);
  });

  console.log(`✅ ${relPath}: ${items.length} krajín, 0 duplicít`);
  console.log(`   Kontinenty:`, continents);
}

function validateGamesConfig(relPath) {
  const fullPath = path.join(ROOT, relPath);
  if (!fs.existsSync(fullPath)) {
    fail(`Súbor neexistuje: ${relPath}`);
    return;
  }
  const games = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  if (!Array.isArray(games) || games.length === 0) {
    fail(`${relPath}: musí byť neprázdne JSON pole.`);
    return;
  }
  const ids = new Set();
  for (const g of games) {
    for (const f of ['id', 'title', 'subtitle', 'description', 'icon', 'theme', 'dataUrl', 'dataType']) {
      if (!g[f]) fail(`${relPath}: hra '${g.id}' nemá pole '${f}'`);
    }
    if (ids.has(g.id)) fail(`${relPath}: duplicitné game id '${g.id}'`);
    ids.add(g.id);
    if (!g.dataUrl.startsWith('./')) {
      fail(`${relPath}: hra '${g.id}' musí používať relatívnu cestu dataUrl ('./...'), má '${g.dataUrl}'`);
    }
    const diskPath = path.join(ROOT, 'public', g.dataUrl.replace(/^\.\//, ''));
    if (!fs.existsSync(diskPath)) {
      fail(`${relPath}: chýba dátový súbor ${diskPath}`);
    }
  }
  console.log(`✅ ${relPath}: ${games.length} herných modulov overených (${games.map((g) => g.id).join(', ')})`);
}

validateQuestionsFile('public/data/school_questions.json', EXPECTED_QUESTIONS);
validateQuestionsFile('public/data/football_questions.json', EXPECTED_QUESTIONS);
validateFlagsFile('public/data/flags.json');
validateGamesConfig('src/config/games.json');

if (process.exitCode) {
  console.error('\nValidácia ZLYHALA.');
} else {
  console.log('\n🎉 Všetky dátové súbory prešli validáciou bez jedinej chyby!');
}
