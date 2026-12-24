# HraHier – Vzdelávacia kvízová hra pre druhákov (7–9 rokov)

Moderná, veselá a modulárna **100 % statická webová hra v slovenčine**, určená pre žiakov 2. ročníka základnej školy (vek 7–9 rokov). Všetok postup sa ukladá priamo v prehliadači cez `localStorage` bez potreby servera alebo registrácie.

Hra je pripravená na bezproblémový hosting cez **GitHub Pages** vrátane podcesty `https://<user>.github.io/<repo>/` (relatívne cesty `./` a Vite `base: './'`).

---

## Čo hra obsahuje

### 3 kvízové hry + zbierka vlajok
1. **Školský megakvíz (`2 000` unikátnych otázok)**
   - Matematika (sčítanie a odčítanie do 100, malá násobilka, delenie, slovné úlohy, hodiny, geometria, jednotky)
   - Slovenský jazyk (i/í a y/ý po tvrdých a mäkkých spoluhláskach, slabiky, protiklady, synonymá, abeceda, druhy viet, rozprávky a príslovia)
   - Prvouka a príroda (zvieratá a mláďatá, stromy, ovocie a zelenina, mesiace a ročné obdobia, ľudské telo, zmysly, vesmír)
   - Slovensko a svet okolo nás (slovenské mestá, rieky a pamiatky, tiesňové čísla 112/150/155/158, dopravná výchova, povolania, hádanky, hlavné mestá)
2. **Hádanie vlajok (`195` krajín sveta)**
   - Každé kolo má presne **15 náhodných vlajok** (ostré SVG z `flagcdn.com` s PNG zálohou).
   - Každá správne uhádnutá krajina sa **natrvalo odomkne** v sekcii **Môj atlas vlajok** s oslavnou hláškou „Nová vlajka v zbierke!“.
3. **Futbalový kvíz (`2 000` unikátnych otázok)**
   - Svetové hviezdy (Mbappé, Haaland, Yamal, Bellingham, Vinícius Jr., Messi, Ronaldo, Salah, Palmer, Wirtz, Musiala, Kane, Dembélé, Rodri…)
   - **Slovenskí reprezentanti a legendy** (Lobotka, Škriniar, Hancko, Haraslín, Dúbravka, Suslov, Strelec, Sauer, Boženík, Rigo, Valjent, Vavro, Hamšík, Škrtel, Vittek…)
   - Slovenské kluby (Slovan Bratislava, Spartak Trnava, MŠK Žilina, DAC Dunajská Streda…), európske veľkokluby, štadióny, Liga majstrov, MS 2026, EURO, Zlatá lopta a futbalové pravidlá.
4. **Môj atlas vlajok**
   - Progress bar (`X / 195 odhalených vlajok`), filter podľa kontinentu a stavu (`Odhalené` / `Neodhalené`).
   - Neodhalené krajiny sú zamknuté (`???`) – názov ani obrázok sa nezobrazia skôr, než ich dieťa uhádne.

### Spoločné pravidlá a bodovanie
- **Formát ABCD** s veľkými tlačidlami prispôsobenými pre dotyk (tablet/mobil) aj klávesnicu (`1–4`, `A–D`, `Enter`).
- **90 % základ + 10 % rýchlostný bonus:**
  - Správna odpoveď do **2 sekúnd**: `90 + 10 = 100` bodov.
  - Medzi **2 a 15 sekundami**: rýchlostný bonus plynulo klesá z `10` na `0` bodov.
  - Po **15 sekundách**: stále plných **`90` bodov** – časovač nikdy hru neukončí ani nestresuje dieťa!
- **Inteligentný výber otázok:** pamätá si posledné zobrazené ID v `localStorage`, aby sa otázky hneď neopakovali.
- **Zvukové efekty cez Web Audio API** bez MP3 súborov + tlačidlo na stíšenie v hornej lište.
- **Motivácia:** 1–3 hviezdičky za kolo, ranky (*Zvedavec → … → Génius*), 12 odznakov a konfety.
- **Rodičovský kútik (`⚙️`):** zmena mena hráča, výber počtu otázok v kole (`10 / 15 / 20`), export/import postupu ako textový kód (`HRAHIER1:...`) a dvojstupňový reset postupu.

---

## Štruktúra priečinkov

```text
hrahier/
├── .github/workflows/deploy.yml       # Automatický deploy na GitHub Pages
├── public/
│   ├── favicon.svg
│   └── data/
│       ├── flags.json                 # 195 krajín sveta (ISO kód, názov, kontinent, hlavné mesto, fakt)
│       ├── school_questions.json      # 2 000 vygenerovaných školských otázok
│       └── football_questions.json    # 2 000 vygenerovaných futbalových otázok
├── scripts/
│   ├── data/
│   │   ├── school_facts.json          # Ručne overené fakty pre školský generátor
│   │   └── football_entities.json     # Overená databáza hráčov, klubov a turnajov (2026/27)
│   ├── generate_school_questions.mjs  # Generátor 2 000 školských otázok
│   ├── generate_football_questions.mjs# Generátor 2 000 futbalových otázok
│   ├── validate_data.mjs              # Prísna automatická validácia dát a registra hier
│   └── test_engine.mjs                # Testy bodovania, výberu otázok, slovenčiny a exportu
└── src/
    ├── config/
    │   ├── games.json                 # Register hier (pridanie 4. hry bez zásahu do enginu!)
    │   ├── games.ts
    │   ├── ranks.ts
    │   └── achievements.ts
    ├── engine/                        # Čisté jadro oddelené od dát aj od UI
    │   ├── scoring.ts
    │   ├── questionSelector.ts
    │   ├── flagQuestionAdapter.ts
    │   ├── quizEngine.ts
    │   ├── storage.ts
    │   ├── audio.ts
    │   └── confetti.ts
    ├── ui/                            # Prehľadné UI pohľady a komponenty
    │   ├── icons.ts
    │   ├── header.ts
    │   ├── menuView.ts
    │   ├── quizView.ts
    │   ├── summaryView.ts
    │   ├── atlasView.ts
    │   └── settingsModal.ts
    ├── styles/main.css
    ├── utils/slovak.ts
    ├── types.ts
    └── main.ts
```

---

## Lokálne spustenie a vývoj

Požiadavka: **Node.js 22** (alebo 20+).

```bash
npm install          # inštalácia Vite a TypeScript
npm run dev          # spustenie lokálneho vývojového servera
npm run generate:all # znovuvygenerovanie 2 000 školských + 2 000 futbalových otázok
npm run validate     # overenie JSON schém, počtov a 0 duplicít
npm run test         # validácia dát + jednotkové testy enginu
npm run build        # produkčný build do priečinka dist/
npm run preview      # náhľad vybudovaného statického webu
```

---

## Nasadenie na GitHub Pages

1. Nahraj repozitár na GitHub na vetvu **`main`**.
2. V repozitári otvor **Settings → Pages**.
3. V časti **Build and deployment → Source** vyber **GitHub Actions**.
4. Pri každom pushi na `main` sa automaticky spustí workflow `.github/workflows/deploy.yml`, ktorý:
   - nainštaluje závislosti (`npm ci`),
   - spustí `npm run validate` (kontrola všetkých otázok a vlajok),
   - vytvorí statický build do `dist/` s relatívnymi cestami (`base: './'`),
   - nasadí web na GitHub Pages.

---

## Ako pridať 4. minihru (bez úpravy enginu)

1. Vytvor nový súbor v `public/data/moja_hra.json` so štandardnou schémou:
   ```json
   [
     {
       "id": "moja_0001",
       "category": "zvierata",
       "question": "Text otázky...",
       "options": ["Možnosť A", "Možnosť B", "Možnosť C", "Možnosť D"],
       "correctIndex": 0,
       "explanation": "Krátke, milé vysvetlenie pre dieťa."
     }
   ]
   ```
2. Pridaj **jeden záznam** do poľa v `src/config/games.json`:
   ```json
   {
     "id": "moja_hra",
     "title": "Názov novej hry",
     "subtitle": "Krátky podnadpis",
     "description": "Popis pre dieťa v hlavnom menu.",
     "badgeText": "Nová hra",
     "icon": "school",
     "theme": "teal",
     "dataUrl": "./data/moja_hra.json",
     "dataType": "questions",
     "categories": {
       "zvierata": "Zvieratá"
     }
   }
   ```
3. Spusti `npm run validate && npm run build`. Hotovo!

---

## Ako upraviť otázky alebo aktualizovať futbalové prestupy

- **Futbalové prestupy a čísla dresov:** Otvor `scripts/data/football_entities.json`, nájdi hráča (napr. `mbappe`, `lobotka`, `hancko`) a uprav jeho pole `club`, `previousClub`, `league` alebo `shirtNumber`. Aktuálny stav databázy je k sezóne **2026/27 (december 2026)**.
- **Školské fakty a slovíčka:** Otvor `scripts/data/school_facts.json` (pravopis i/y, slabiky, protiklady, rozprávky, zvieratá, mestá, povolania, hádanky) a pridaj alebo uprav záznamy.
- **Znovuvygenerovanie a overenie:**
  ```bash
  npm run generate:all && npm run validate
  ```
- **Vlajky krajín:** Priamo uprav `public/data/flags.json`.
