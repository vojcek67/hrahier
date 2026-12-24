import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ENTITIES_PATH = path.join(__dirname, 'data', 'football_entities.json');
const OUT_PATH = path.join(ROOT, 'public', 'data', 'football_questions.json');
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

const rng = mulberry32(20261224);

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

function norm(str) {
  return String(str).trim().replace(/\s+/g, ' ').toLowerCase();
}

function uniqueValues(arr) {
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    if (item === null || item === undefined) continue;
    const s = String(item).trim();
    if (!s) continue;
    const k = norm(s);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(s);
    }
  }
  return out;
}

function pickUnique(arr, count, excludeValues = []) {
  const excl = new Set(excludeValues.map((v) => norm(v)));
  const pool = uniqueValues(arr).filter((v) => !excl.has(norm(v)));
  return shuffle(pool).slice(0, count);
}

class BankBuilder {
  constructor() {
    this.items = [];
    this.seenQuestions = new Set();
    this.categoryCounts = {};
  }

  add(category, question, correctAnswer, wrongAnswers, explanation) {
    if (this.items.length >= TARGET_TOTAL) return false;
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
      id: `football_${String(this.items.length + 1).padStart(4, '0')}`,
      category,
      question: q,
      options,
      correctIndex: targetIndex,
      explanation: exp,
    });
    this.categoryCounts[category] = (this.categoryCounts[category] || 0) + 1;
    return true;
  }
}

function main() {
  const data = JSON.parse(fs.readFileSync(ENTITIES_PATH, 'utf8'));
  const { players, clubs, nationalTeams, tournaments, rulesTrivia } = data;
  const bank = new BankBuilder();

  const activePlayers = players.filter((p) => p.isActive && p.club);
  const slovakPlayers = players.filter((p) => p.isSlovak);
  const slovakClubs = clubs.filter((c) => c.country === 'Slovensko');
  const foreignClubs = clubs.filter((c) => c.country !== 'Slovensko');

  const allClubNames = clubs.map((c) => c.name);
  const allCountries = uniqueValues(players.map((p) => p.country));
  const allLeagues = uniqueValues(clubs.map((c) => c.league));
  const allCities = uniqueValues(clubs.map((c) => c.city));
  const allStadiums = uniqueValues(clubs.map((c) => c.stadium));
  const allNicknames = uniqueValues(clubs.map((c) => c.nickname));
  const positions = ['brankár', 'obranca', 'stredopoliar', 'útočník'];
  const allColors = uniqueValues(clubs.map((c) => c.colors));
  const allTeamNicknames = uniqueValues(nationalTeams.map((t) => t.nickname));
  const allJerseys = uniqueValues(nationalTeams.map((t) => t.jersey));

  // 1. Handcrafted Tournaments, Records & Ballon d'Or
  for (const t of tournaments) {
    bank.add('turnaje', t.q, t.a, t.wrong, t.exp);
  }

  // 2. Handcrafted Rules & Basics
  for (const r of rulesTrivia) {
    bank.add('pravidla', r.q, r.a, r.wrong, r.exp);
  }

  // 3. Player core facts (club, country, position, shirt number, previous club, league, achievement)
  for (const p of players) {
    const cat = p.isSlovak ? 'slovensky_futbal' : 'hraci';

    // Current club
    if (p.isActive && p.club) {
      const wrongs = pickUnique(allClubNames, 3, [p.club, p.previousClub || '']);
      bank.add(cat, `Za ktorý klub hráva ${p.name}?`, p.club, wrongs, `${p.name} pôsobí v sezóne ${data.metadata.season} v klube ${p.club}.`);

      // Reverse: which player plays for club X (strictly exclude teammates!)
      const teammates = new Set(activePlayers.filter((x) => x.club === p.club).map((x) => x.name));
      const nonTeammates = players.filter((x) => !teammates.has(x.name)).map((x) => x.name);
      bank.add(cat, `Ktorý z týchto futbalistov oblieka dres klubu ${p.club}?`, p.name, pickUnique(nonTeammates, 3, [p.name]), `V drese ${p.club} hráva práve ${p.name}.`);
    }

    // Nationality / representation
    const wrongCountries = pickUnique(allCountries, 3, [p.country]);
    bank.add(cat, `Ktorú krajinu reprezentuje ${p.name}?`, p.country, wrongCountries, `${p.name} je futbalista pochádzajúci z krajiny ${p.country}.`);

    // Position
    bank.add(cat, `Na akej pozícii hráva ${p.name}?`, p.position, positions.filter((pos) => pos !== p.position), `${p.name} je výborný ${p.position}.`);

    // Shirt number (only verified non-null numbers)
    if (p.shirtNumber !== null && p.shirtNumber !== undefined) {
      const candidateNums = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 16, 17, 19, 20, 21, 23, 24, 25, 39, 41, 47, 68, 95]
        .filter((n) => n !== p.shirtNumber)
        .map((n) => `číslo ${n}`);
      bank.add(cat, `Aké číslo dresu je známe pri hráčovi ${p.name}?`, `číslo ${p.shirtNumber}`, shuffle(candidateNums).slice(0, 3), `${p.name} nosí na drese číslo ${p.shirtNumber}.`);

      // Reverse shirt number question strictly excluding any other player with same shirtNumber
      const sameNumPlayers = new Set(players.filter((x) => x.shirtNumber === p.shirtNumber).map((x) => x.name));
      const diffNumPlayers = players.filter((x) => x.shirtNumber !== null && !sameNumPlayers.has(x.name)).map((x) => x.name);
      if (diffNumPlayers.length >= 3) {
        bank.add(cat, `Ktorý z nasledujúcich hráčov nosí číslo ${p.shirtNumber}?`, p.name, pickUnique(diffNumPlayers, 3, [p.name]), `Dres s číslom ${p.shirtNumber} patrí hráčovi ${p.name}.`);
      }
    }

    // Previous club
    if (p.previousClub) {
      const excludeClubs = [p.previousClub, p.club || ''];
      bank.add(cat, `V ktorom klube pôsobil ${p.name} pred svojím súčasným (alebo posledným) pôsobiskom?`, p.previousClub, pickUnique(allClubNames, 3, excludeClubs), `${p.name} si v minulosti zahral aj za klub ${p.previousClub}.`);
    }

    // Active league
    if (p.isActive && p.league) {
      bank.add(cat, `V ktorej futbalovej lige pôsobí ${p.name}?`, p.league, pickUnique(allLeagues, 3, [p.league]), `${p.name} hráva za ${p.club} v súťaži ${p.league}.`);
    }

    // Achievement reverse quiz
    if (p.achievement) {
      const wrongPlayers = pickUnique(players.map((x) => x.name), 3, [p.name]);
      bank.add(cat, `O ktorom futbalistovi platí: „${p.achievement}“?`, p.name, wrongPlayers, `Toto platí o hráčovi ${p.name}.`);
    }

    // Goal/career milestone
    if (p.goalMilestone) {
      const wrongPlayers = pickUnique(players.map((x) => x.name), 3, [p.name]);
      bank.add(cat, `Ku ktorému futbalistovi patrí táto zaujímavosť: „${p.goalMilestone}“?`, p.name, wrongPlayers, `Táto zaujímavosť patrí práve hráčovi ${p.name}.`);
    }
  }

  // 4. Club facts (city, country, league, stadium, nickname, colors, founded)
  for (const c of clubs) {
    const isSk = c.country === 'Slovensko';
    const clubCat = isSk ? 'slovensky_futbal' : 'kluby';
    const stCat = isSk ? 'slovensky_futbal' : 'stadiony';

    // City
    bank.add(clubCat, `V ktorom meste sídli klub ${c.name}?`, c.city, pickUnique(allCities, 3, [c.city]), `${c.name} je klub z mesta ${c.city} (${c.country}).`);

    // Reverse city (strictly exclude clubs from same city!)
    const sameCityClubs = new Set(clubs.filter((x) => x.city === c.city).map((x) => x.name));
    bank.add(clubCat, `Ktorý z týchto klubov sídli v meste ${c.city}?`, c.name, pickUnique(clubs.filter((x) => !sameCityClubs.has(x.name)).map((x) => x.name), 3), `V meste ${c.city} hráva klub ${c.name}.`);

    // Country
    const clubCountries = uniqueValues(clubs.map((x) => x.country));
    bank.add(clubCat, `Z ktorej krajiny pochádza klub ${c.name}?`, c.country, pickUnique(clubCountries, 3, [c.country]), `${c.name} reprezentuje krajinu ${c.country}.`);

    // League
    bank.add(clubCat, `V ktorej lige hráva klub ${c.name}?`, c.league, pickUnique(allLeagues, 3, [c.league]), `Klub ${c.name} nastupuje v súťaži ${c.league}.`);

    // Stadium (skip trivial ones where stadium literally contains the city or club name)
    const stadiumLower = c.stadium.toLowerCase();
    const clubWords = c.name.toLowerCase().split(/\s+/).filter((w) => w.length >= 4 && !['futbalový', 'club', 'klub'].includes(w));
    const stadiumRevealsClub = clubWords.some((w) => stadiumLower.includes(w));
    if (!stadiumRevealsClub) {
      bank.add(stCat, `Ako sa volá domáci štadión klubu ${c.name}?`, c.stadium, pickUnique(allStadiums, 3, [c.stadium]), `Domácim stánkom klubu ${c.name} je ${c.stadium}.`);

      // Reverse stadium (avoid San Siro collision between Inter & AC)
      const sameStadium = new Set(clubs.filter((x) => (x.stadium.includes('San Siro') && c.stadium.includes('San Siro')) || x.stadium === c.stadium).map((x) => x.name));
      bank.add(stCat, `Ktorý klub hráva svoje domáce zápasy na štadióne ${c.stadium}?`, c.name, pickUnique(clubs.filter((x) => !sameStadium.has(x.name)).map((x) => x.name), 3), `Na štadióne ${c.stadium} hrá doma klub ${c.name}.`);
    }

    // Stadium city
    if (!c.stadium.toLowerCase().includes(c.city.toLowerCase())) {
      bank.add(stCat, `V ktorom meste stojí známy štadión ${c.stadium}?`, c.city, pickUnique(allCities, 3, [c.city]), `Štadión ${c.stadium} nájdeš v meste ${c.city}.`);
    }

    // Nickname
    bank.add(clubCat, `Akú prezývku majú futbalisti klubu ${c.name}?`, c.nickname, pickUnique(allNicknames, 3, [c.nickname]), `Hráčov klubu ${c.name} fanúšikovia prezývajú ${c.nickname}.`);
    bank.add(clubCat, `Ktorý klub nesie známu prezývku „${c.nickname}“?`, c.name, pickUnique(allClubNames, 3, [c.name]), `Prezývka „${c.nickname}“ patrí klubu ${c.name}.`);

    // Colors
    bank.add(clubCat, `Aké sú typické klubové farby tímu ${c.name}?`, c.colors, pickUnique(allColors, 3, [c.colors]), `Dresy a znak klubu ${c.name} sú typické farbami: ${c.colors}.`);

    // Founded year
    const yearWrongs = [c.founded - 10, c.founded + 8, c.founded - 4, c.founded + 15, c.founded + 5, c.founded - 12]
      .filter((y) => y >= 1860 && y <= 2022 && y !== c.founded)
      .map(String);
    bank.add(clubCat, `V ktorom roku bol založený futbalový klub ${c.name}?`, String(c.founded), shuffle(yearWrongs).slice(0, 3), `Klub ${c.name} vznikol v roku ${c.founded}.`);
  }

  // 5. National team facts
  for (const nt of nationalTeams) {
    bank.add('turnaje', `Akú prezývku má futbalová reprezentácia krajiny ${nt.country}?`, nt.nickname, pickUnique(allTeamNicknames, 3, [nt.nickname]), `Reprezentáciu ${nt.country} prezývajú fanúšikovia ${nt.nickname}.`);
    bank.add('turnaje', `Ktorá krajina má vo futbale prezývku „${nt.nickname}“?`, nt.country, pickUnique(nationalTeams.map((t) => t.country), 3, [nt.country]), `Prezývka „${nt.nickname}“ patrí reprezentácii krajiny ${nt.country}.`);
    bank.add('turnaje', `Aká je tradičná farba domáceho dresu reprezentácie ${nt.country}?`, nt.jersey, pickUnique(allJerseys, 3, [nt.jersey]), `Reprezentácia krajiny ${nt.country} hráva doma tradične vo farbe: ${nt.jersey}.`);

    const wcCountStr = nt.wcTitles === 0 ? 'žiadny (0)' : `${nt.wcTitles}`;
    const wcWrongs = ['žiadny (0)', '1', '2', '3', '4', '5'].filter((v) => v !== wcCountStr);
    if (nt.wcTitles > 0 || ['Slovensko', 'Holandsko', 'Chorvátsko', 'Portugalsko', 'Belgicko', 'Česko', 'Poľsko', 'Maroko'].includes(nt.country)) {
      bank.add('turnaje', `Koľkokrát vyhrala reprezentácia ${nt.country} majstrovstvá sveta vo futbale?`, wcCountStr, shuffle(wcWrongs).slice(0, 3), nt.wcTitles > 0 ? `${nt.country} sa radovalo z titulu majstra sveta presne ${nt.wcTitles}-krát.` : `${nt.country} zatiaľ titul majstra sveta nevyhralo, ale patrí medzi známe futbalové krajiny.`);
    }
  }

  // 6. Strict deterministic combo questions (Player <-> Club / Country / League / Position / Odd-one-out / Slovak focus)
  // 6A. "Which player comes from country X?" (guaranteed only 1 from country X)
  for (const country of allCountries) {
    const inCountry = players.filter((p) => p.country === country);
    const outCountry = players.filter((p) => p.country !== country);
    if (inCountry.length < 1 || outCountry.length < 3) continue;
    for (const p of inCountry) {
      bank.add(p.isSlovak ? 'slovensky_futbal' : 'hraci', `Ktorý z nasledujúcich štyroch hráčov reprezentuje ${country}?`, p.name, shuffle(outCountry).slice(0, 3).map((x) => x.name), `Jediným hráčom z krajiny ${country} v ponuke je ${p.name}.`);
    }
  }

  // 6B. "Which player plays on position X?" (guaranteed only 1 on position X)
  for (let i = 0; i < players.length; i += 1) {
    const p = players[i];
    const diffPos = players.filter((x) => x.position !== p.position);
    bank.add(p.isSlovak ? 'slovensky_futbal' : 'hraci', `Ktorý z týchto futbalistov hráva ako ${p.position}?`, p.name, shuffle(diffPos).slice(0, 3).map((x) => x.name), `${p.name} je ${p.position}, ostatní hrávajú na iných postoch.`);
  }

  // 6C. "Which club plays in league X?" (guaranteed only 1 from league X)
  for (const c of clubs) {
    const diffLeague = clubs.filter((x) => x.league !== c.league);
    bank.add(c.country === 'Slovensko' ? 'slovensky_futbal' : 'kluby', `Ktorý z týchto štyroch klubov hráva ligu ${c.league}?`, c.name, shuffle(diffLeague).slice(0, 3).map((x) => x.name), `Iba ${c.name} hráva v súťaži ${c.league}.`);
  }

  // 6D. Active player home stadium (using club lookup!)
  const clubByName = new Map(clubs.map((c) => [c.name, c]));
  for (const p of activePlayers) {
    const clubObj = clubByName.get(p.club);
    if (!clubObj) continue;
    bank.add(
      p.isSlovak ? 'slovensky_futbal' : 'stadiony',
      `Na ktorom štadióne hráva svoje domáce klubové zápasy ${p.name}?`,
      clubObj.stadium,
      pickUnique(allStadiums, 3, [clubObj.stadium]),
      `${p.name} hráva za ${p.club}, ktorého domácim štadiónom je ${clubObj.stadium}.`,
    );
    // Club city by player
    bank.add(
      p.isSlovak ? 'slovensky_futbal' : 'kluby',
      `V ktorom meste pôsobí ${p.name} v drese svojho klubu?`,
      clubObj.city,
      pickUnique(allCities, 3, [clubObj.city]),
      `${p.name} oblieka dres tímu ${p.club} z mesta ${clubObj.city}.`,
    );
  }

  // 6E. Teammate, compatriot, same-league, and odd-one-out combos to reach exact 2000
  const countriesWith3Clubs = [...new Set(clubs.map((c) => c.country))].filter(
    (ctry) => clubs.filter((c) => c.country === ctry).length >= 3,
  );
  const leaguesWith2Clubs = [...new Set(clubs.map((c) => c.league))].filter(
    (lg) => clubs.filter((c) => c.league === lg).length >= 2,
  );
  const clubsWith2Players = [...new Set(activePlayers.map((p) => p.club))].filter(
    (cl) => activePlayers.filter((p) => p.club === cl).length >= 2,
  );
  const countriesWith2Players = [...new Set(players.map((p) => p.country))].filter(
    (ctry) => players.filter((p) => p.country === ctry).length >= 2,
  );

  // Pairwise teammate questions
  for (const cl of clubsWith2Players) {
    const team = activePlayers.filter((p) => p.club === cl);
    const outsiders = activePlayers.filter((p) => p.club !== cl);
    if (outsiders.length < 3) continue;
    for (const p1 of team) {
      const mate = shuffle(team.filter((x) => x.id !== p1.id))[0];
      bank.add(
        p1.isSlovak || mate.isSlovak ? 'slovensky_futbal' : 'hraci',
        `Ktorý z týchto hráčov je klubovým spoluhráčom hráča ${p1.name}?`,
        mate.name,
        shuffle(outsiders).slice(0, 3).map((x) => x.name),
        `${p1.name} aj ${mate.name} spolu hrávajú v klube ${cl}.`,
      );
    }
  }

  // Pairwise compatriot questions
  for (const ctry of countriesWith2Players) {
    const group = players.filter((p) => p.country === ctry);
    const outsiders = players.filter((p) => p.country !== ctry);
    if (outsiders.length < 3) continue;
    for (const p1 of group) {
      const comp = shuffle(group.filter((x) => x.id !== p1.id))[0];
      bank.add(
        p1.isSlovak ? 'slovensky_futbal' : 'hraci',
        `Ktorý futbalista pochádza z rovnakej krajiny ako ${p1.name}?`,
        comp.name,
        shuffle(outsiders).slice(0, 3).map((x) => x.name),
        `${p1.name} aj ${comp.name} reprezentujú krajinu ${ctry}.`,
      );
    }
  }

  // Pairwise same-league club questions
  for (const lg of leaguesWith2Clubs) {
    const inLeague = clubs.filter((c) => c.league === lg);
    const outLeague = clubs.filter((c) => c.league !== lg);
    if (outLeague.length < 3) continue;
    for (const c1 of inLeague) {
      const other = shuffle(inLeague.filter((x) => x.name !== c1.name))[0];
      bank.add(
        lg === 'Niké liga' ? 'slovensky_futbal' : 'kluby',
        `Ktorý klub hráva v rovnakej lige ako ${c1.name}?`,
        other.name,
        shuffle(outLeague).slice(0, 3).map((x) => x.name),
        `Oba kluby (${c1.name} aj ${other.name}) pôsobia v lige ${lg}.`,
      );
    }
  }

  let guard = 0;
  while (bank.items.length < TARGET_TOTAL && guard < 18000) {
    guard += 1;
    const mode = guard % 8;

    if (mode === 0) {
      const ctry = pick(countriesWith3Clubs);
      const three = shuffle(clubs.filter((c) => c.country === ctry)).slice(0, 3);
      const intruder = pick(clubs.filter((c) => c.country !== ctry));
      const shown = shuffle([...three, intruder]);
      bank.add(ctry === 'Slovensko' ? 'slovensky_futbal' : 'kluby', `Ktorý klub nepochádza z krajiny ${ctry}: ${shown.map((c) => c.name).join(', ')}?`, intruder.name, three.map((c) => c.name), `${three.map((c) => c.name).join(', ')} sú z krajiny ${ctry}, no ${intruder.name} pochádza z krajiny ${intruder.country}.`);
    } else if (mode === 1) {
      const pos = pick(positions);
      const three = shuffle(players.filter((p) => p.position === pos)).slice(0, 3);
      const intruder = pick(players.filter((p) => p.position !== pos));
      const shown = shuffle([...three, intruder]);
      bank.add('hraci', `Ktorý hráč nehráva na poste ${pos}: ${shown.map((p) => p.name).join(', ')}?`, intruder.name, three.map((p) => p.name), `${intruder.name} je ${intruder.position}, ostatní traja hrajú ako ${pos}.`);
    } else if (mode === 2) {
      const intruder = pick(slovakPlayers);
      const three = shuffle(players.filter((p) => !p.isSlovak)).slice(0, 3);
      const shown = shuffle([...three, intruder]);
      bank.add('slovensky_futbal', `Ktorý z hráčov ${shown.map((p) => p.name).join(', ')} reprezentuje Slovensko?`, intruder.name, three.map((p) => p.name), `${intruder.name} je slovenský reprezentant, ostatní sú zo zahraničia.`);
    } else if (mode === 3) {
      const three = shuffle(slovakPlayers).slice(0, 3);
      const intruder = pick(players.filter((p) => !p.isSlovak));
      const shown = shuffle([...three, intruder]);
      bank.add('slovensky_futbal', `Ktorý hráč nie je Slovák: ${shown.map((p) => p.name).join(', ')}?`, intruder.name, three.map((p) => p.name), `${intruder.name} reprezentuje krajinu ${intruder.country}.`);
    } else if (mode === 4) {
      const intruder = pick(slovakClubs);
      const three = shuffle(foreignClubs).slice(0, 3);
      const shown = shuffle([...three, intruder]);
      bank.add('slovensky_futbal', `Ktorý klub je zo Slovenska: ${shown.map((c) => c.name).join(', ')}?`, intruder.name, three.map((c) => c.name), `${intruder.name} je slovenský klub z mesta ${intruder.city}.`);
    } else if (mode === 5) {
      const c = pick(clubs);
      const others = pickUnique(allStadiums, 3, [c.stadium]);
      bank.add(c.country === 'Slovensko' ? 'slovensky_futbal' : 'stadiony', `Vyber správny štadión klubu ${c.name}: ${shuffle([c.stadium, ...others]).join(' / ')}`, c.stadium, others, `Domácim štadiónom klubu ${c.name} v meste ${c.city} je ${c.stadium}.`);
    } else if (mode === 6) {
      const sample = shuffle(clubs).slice(0, 4);
      const oldest = [...sample].sort((a, b) => a.founded - b.founded)[0];
      if (sample.filter((c) => c.founded === oldest.founded).length > 1) continue;
      bank.add('kluby', `Ktorý z klubov (${sample.map((c) => c.name).join(', ')}) bol založený najskôr?`, oldest.name, sample.filter((c) => c.name !== oldest.name).map((c) => c.name), `${oldest.name} vznikol už v roku ${oldest.founded}, skôr ako ostatné v ponuke.`);
    } else {
      const leaguesWith3 = [...new Set(activePlayers.map((p) => p.league))].filter(
        (lg) => activePlayers.filter((p) => p.league === lg).length >= 3,
      );
      if (!leaguesWith3.length) continue;
      const lg = pick(leaguesWith3);
      const three = shuffle(activePlayers.filter((p) => p.league === lg)).slice(0, 3);
      const intruder = pick(activePlayers.filter((p) => p.league !== lg));
      const shown = shuffle([...three, intruder]);
      bank.add('hraci', `Ktorý z hráčov (${shown.map((p) => p.name).join(', ')}) NEHRÁVA v lige ${lg}?`, intruder.name, three.map((p) => p.name), `${intruder.name} hráva za ${intruder.club} v súťaži ${intruder.league}.`);
    }
  }

  if (bank.items.length !== TARGET_TOTAL) {
    console.error(`Expected exactly ${TARGET_TOTAL} football questions, got ${bank.items.length}`);
    console.error('Category counts:', bank.categoryCounts);
    process.exit(1);
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(bank.items, null, 2) + '\n', 'utf8');
  console.log(`Generated ${bank.items.length} unique football questions -> ${OUT_PATH}`);
  console.log('Category breakdown:', bank.categoryCounts);
}

main();
