// Felkészítő anyagok az előadáshoz (Word):
//   slides/eloadas_szovegkonyv_szemelyenkent.docx – ki mit mond, diánként
//   slides/projekt_osszefoglalo_es_kerdesek.docx  – mit csináltunk + várható kérdések és válaszok
// Futtatás a repó gyökeréből:  npm install docx  &&  node slides/make_felkeszito.js
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, AlignmentType,
  WidthType, BorderStyle, LevelFormat, PageBreak, ShadingType, HeadingLevel,
} = require("docx");

const FONT = "Calibri";
const NAVY = "1F3864", GRAY = "595959", TINT = "E8EEF7";

function runs(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), font: FONT, ...base }));
    const t = m[0];
    if (t.startsWith("**")) out.push(new TextRun({ text: t.slice(2, -2), font: FONT, ...base, bold: true }));
    else out.push(new TextRun({ text: t.slice(1, -1), font: FONT, ...base, italics: true }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), font: FONT, ...base }));
  return out;
}
const P = (text, opts = {}) => new Paragraph({ children: runs(text, opts.run || {}), spacing: { after: 120, line: 276 }, ...opts.para });
const H1 = (text, pageBreak = false) => new Paragraph({
  heading: HeadingLevel.HEADING_1, pageBreakBefore: pageBreak,
  children: [new TextRun({ text, font: FONT, size: 32, bold: true, color: NAVY })],
  spacing: { before: 240, after: 160 },
});
const H2 = (text) => new Paragraph({
  heading: HeadingLevel.HEADING_2, keepNext: true,
  children: [new TextRun({ text, font: FONT, size: 26, bold: true, color: NAVY })],
  spacing: { before: 240, after: 100 },
});
const H3 = (text) => new Paragraph({
  keepNext: true, children: [new TextRun({ text, font: FONT, size: 22, bold: true })],
  spacing: { before: 160, after: 60 },
});
const B = (text) => new Paragraph({ children: runs(text), numbering: { reference: "b", level: 0 }, spacing: { after: 60, line: 276 } });
const label = (lab, text) => new Paragraph({
  children: [new TextRun({ text: lab + " ", font: FONT, bold: true, color: GRAY }), ...runs(text)],
  spacing: { after: 80, line: 276 },
});
// Kiemelt doboz: a kimondandó szöveg
const box = (text) => new Table({
  width: { size: 9000, type: WidthType.DXA }, columnWidths: [9000],
  rows: [new TableRow({ children: [new TableCell({
    width: { size: 9000, type: WidthType.DXA },
    shading: { type: ShadingType.CLEAR, color: "auto", fill: TINT },
    margins: { top: 120, bottom: 120, left: 180, right: 180 },
    borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
      left: { style: BorderStyle.SINGLE, size: 24, color: NAVY } },
    children: text.split("\n\n").map((t) => new Paragraph({ children: runs(t, { size: 23 }), spacing: { after: 100, line: 300 } })),
  })] })],
});
const gap = () => new Paragraph({ children: [], spacing: { after: 60 } });
function grid(header, rows, widths) {
  const cell = (t, bold, fill) => new TableCell({
    width: { size: 0, type: WidthType.AUTO },
    shading: fill ? { type: ShadingType.CLEAR, color: "auto", fill } : undefined,
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    children: [new Paragraph({ children: runs(t, { size: 20, bold }) })],
  });
  return new Table({
    width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths,
    rows: [new TableRow({ tableHeader: true, children: header.map((h) => cell(h, true, TINT)) }),
      ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c) => cell(c, false)) }))],
  });
}
function save(file, title, children) {
  const doc = new Document({
    title, creator: "MedPlain csapat",
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    numbering: { config: [{ reference: "b", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•",
      alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] }] },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 },
      margin: { top: 1134, bottom: 1134, left: 1247, right: 1247 } } }, children }],
  });
  return Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(path.join(__dirname, file), buf); console.log("Mentve:", file); });
}

// ============================================================================
// 1. Szövegkönyv személyenként
// ============================================================================
const SPEAKERS = [
  {
    name: "1. Olivér", time: "0:00–2:00", slides: "1–3. dia", topic: "Bevezetés, a feladat, adat és közös kiértékelési keret",
    role: "Te nyitsz: bemutatod a csapatot, a feladatot és azt, hogyan mértünk. Ha ez világos, a többiek eredményei is érthetők lesznek.",
    parts: [
      { slide: "1. dia – Címdia", on: "Cím, „Projektmunka I – MedPlain”, a négy keresztnév.",
        say: "Jó napot kívánunk! A Projektmunka I keretében a MedPlain projektünket mutatjuk be. Olivér vagyok, és velem van András, Barni és Attila.\n\nA kérdésünk egyszerű: **meg tudja-e mondani egy gép egy orvosi mondatról, hogy szakembereknek vagy laikusoknak szól?**",
        tip: "Nézz a közönségre, ne a vászonra. A neveknél kézzel mutass a többiekre." },
      { slide: "2. dia – A feladat", on: "Bal oldalon a szakmai mondat („respiratory arrest requiring intubation”), jobb oldalon a laikus átirat. Alul három pont: bináris osztályozás, azonos tartalom, felhasználás.",
        say: "Nézzünk egy példát az adatunkból. Bal oldalon az eredeti mondat egy PubMed-absztraktból: „respiratory arrest requiring intubation”. Jobb oldalon ugyanez laikusoknak: „abbahagyta a légzést, és csövet kellett a torkába vezetni”.\n\n**A két mondat tartalma azonos, csak a szóhasználat és a stílus más.** Ezért ez nehezebb, mint egy témaszerinti osztályozás: a modellnek a stílust kell felismernie. A laikus változat ráadásul gyakran hosszabb, mert magyarázatot fűz a szakszóhoz, így a mondathossz önmagában nem jó jelző.\n\nEgy ilyen osztályozó hasznos például orvosi szövegegyszerűsítő rendszerek kimenetének értékelésére vagy szövegek előszűrésére.",
        tip: "A két kiemelt (színes) részre mutass rá, amikor felolvasod őket." },
      { slide: "3. dia – Adat és kiértékelési keret", on: "Három nagy szám (14 864 mondat, 749 cikk, 50/50), a felosztás sávja (tanító / validációs / teszt), alul három pipa.",
        say: "Az adathalmazunk 75 orvosi kérdéshez tartozó, 749 cikk absztraktjait tartalmazza, mondatonként igazított laikus átiratokkal. Tisztítás után 7432 mondatpár maradt, vagyis 14 864 mondat, pontosan fele-fele arányban.\n\nA legfontosabb döntésünk a felosztás volt: **cikkenként osztottunk**, így egy absztrakt mondatai és azok átiratai mindig ugyanabba a halmazba kerülnek, és a modell nem láthatja tanításkor a tesztmondat párját.\n\nKészítettem egy közös keretet, amelyet mind a nyolc modell használ: egy tokenizer, ugyanaz a validációs és teszthalmaz, és minden eredményfájlba bekerül a teszthalmaz ujjlenyomata. **Így a modellek eredményei közvetlenül összevethetők.**",
        handover: "Andrásé a szó." },
    ],
  },
  {
    name: "2. András", time: "2:00–4:00", slides: "4–5. dia", topic: "A nyolc modell, kiinduló eredmények",
    role: "Te mutatod be, milyen modelleket hasonlítottunk össze, és mi lett az első, meglepő eredmény. A végén feldobod a kérdést, amire Barni válaszol.",
    parts: [
      { slide: "4. dia – Nyolc modell", on: "Bal kártya: klasszikus modellek (TF-IDF + NB, LogReg, SVM, RF). Jobb, sötét kártya: a négy mélytanulásos modell egy-egy soros leírással. Alul a közös tanítási beállítások.",
        say: "Köszönöm! Nyolc modellt hasonlítottunk össze azonos feltételek mellett.\n\nA bal oldalon a négy klasszikus modell: TF-IDF jellemzőkön, vagyis szavak és szópárok súlyozott gyakoriságán tanul a naiv Bayes, a logisztikus regresszió, a lineáris SVM és a random forest.\n\nA jobb oldalon a négy mélytanulásos modell. Mindegyik egy tanított szóbeágyazással kezdődik, ami minden szóhoz egy 100 dimenziós vektort rendel. Utána jön a modellek saját része. A legegyszerűbb, a GAP-modell csak átlagolja a szóvektorokat, a szórendet nem látja. A Conv1D rövid kifejezéseket, n-gramokat keres. A BiLSTM, amit én készítettem, és Attila BiGRU-ja kétirányú rekurrens háló, ezek a mondatot mindkét irányból végigolvassák.\n\n**A hiperparamétereket mindenki a validációs halmazon, három seed átlagával választotta ki; a tesztet csak a végén, egyszer használtuk.**",
        tip: "A modelleknél a kártyán soronként haladj lefelé, így a közönség követni tud." },
      { slide: "5. dia – Kiinduló eredmények", on: "Vízszintes oszlopdiagram a nyolc modell teszt-pontosságával; kék = klasszikus, narancs = mélytanulás.",
        say: "Ez lett az első eredmény a teszthalmazon. Kék színnel a klasszikus, narancssárgával a mélytanulásos modellek.\n\n**Meglepő módon a három lineáris modell nyert, 81,1 és 81,4% között.** A mélytanulásos modellek mind alattuk maradtak, és közülük is a legegyszerűbb, a GAP volt a legjobb, 80,7%-kal. A szórendet is figyelő BiLSTM és BiGRU csak 77% körül teljesített.\n\nA BiLSTM-nél azt is láttam, hogy a második epoch után már romlott a validációs eredmény. Felmerült a kérdés: miért teljesítenek rosszabbul a bonyolultabb modellek?",
        handover: "Erre Barni mutatja meg a választ." },
    ],
  },
  {
    name: "3. Barni", time: "4:00–6:00", slides: "6–7. dia", topic: "A túltanulás diagnózisa, ablációs vizsgálat",
    role: "Te magyarázod el, miért voltak gyengébbek a hálók (túltanulás az embeddingben), és hogy melyik regularizációs technika segített.",
    parts: [
      { slide: "6. dia – Diagnózis: túltanulás", on: "Vonaldiagram: a négy háló validációs vesztesége epochonként; mind az 1–2. epoch után felfelé megy. Mellette a paraméterek megoszlása.",
        say: "Köszönöm! A grafikonon a négy háló validációs vesztesége látszik epochonként. **Mind a négy modell a legjobb értékét az első vagy második epochban éri el, utána a veszteség meredeken nő**, a Conv1D-nél három epoch alatt majdnem a háromszorosára. Közben a tanítóhalmazon a pontosság 92–94%-ra megy fel. Ez a túltanulás tipikus képe: a modell megtanulja a tanítóadatot, de nem általánosít.\n\nAz ok a paraméterek eloszlásában van. **A paraméterek 87–99%-a az embedding rétegben van**, ez körülbelül 1,2 millió szám, miközben csak 10 370 tanítómondatunk van. A modell így a ritka szavak vektoraiba egyszerűen bele tudja tanulni a címkét. A sima Dropout a Dense réteg után ezen alig segített, ezért az embedding szintjén kellett beavatkozni.",
        tip: "Mutasd meg ujjal a görbék „könyökét” az 1–2. epochnál." },
      { slide: "7. dia – Abláció", on: "Fent a három technika (SpatialDropout1D, word dropout, szókincs 5000) egy-egy mondatos leírással; alatta táblázat: négy modell × három technika, a cellákban a javulás százalékpontban, a sötétebb cella nagyobb javulást jelent.",
        say: "Három ilyen technikát próbáltunk ki, egyenként, mind a négy architektúrán. A SpatialDropout teljes embedding-dimenziókat kapcsol ki. A word dropout tanítás közben a szavak 20%-át ismeretlen tokenre cseréli. A szókincs szűkítésével pedig csak az 5000 leggyakoribb szó kap saját vektort.\n\nA táblázat a validációs pontosság változását mutatja, minél sötétebb a cella, annál nagyobb a javulás. **A word dropout és a szókincs szűkítése mindenhol segített, a BiLSTM-en a word dropout +4,1 százalékpontot hozott.** A SpatialDropout hatása kisebb volt.\n\nA két legjobb technika közös vonása, hogy a bemeneti szavak szintjén akadályozza meg, hogy a modell egy-egy ritka szóhoz kösse a címkét. Ez megerősíti a diagnózist.",
        handover: "Attila mutatja meg, mi történt, amikor a hármat kombináltuk." },
    ],
  },
  {
    name: "4. Attila", time: "6:00–8:00", slides: "8–10. dia", topic: "Regularizált eredmények, összegzés, kérdések",
    role: "Te hozod a végeredményt és az összegzést, és te vezeted át a kérdésekre. A záró mondat legyen lassú és határozott.",
    parts: [
      { slide: "8. dia – Regularizált eredmények", on: "Oszlopdiagram: referencia (világosszürke) és regularizált (kék) teszt-pontosság modellenként. Jobbra három szám: 82,97%, +1,1…6,2 pp, ½ paraméter.",
        say: "Köszönöm! A három technikát együtt alkalmaztuk, és ezt a beállítást egyszer, a teszthalmazon értékeltük. Világosszürke a referencia, kék a regularizált változat.\n\n**Mind a négy modell javult, 1,1 és 6,2 százalékpont között, a legtöbbet a rekurrens modellek.** A BiGRU, ami korábban a leggyengébb volt, 82,97%-kal a legjobb modell lett, és megelőzte a lineáris SVM 81,43%-át is.\n\nA modellek közben feleakkorák lettek a kisebb szókincs miatt, és a legjobb epoch az első helyett a harmadik–hatodik lett: tovább tanulnak általánosítható mintákat. Egy kis Optuna-kereséssel is ellenőriztük a baseline-on, hogy a kézzel összerakott beállítás a hangolt szint közelében van. Ott is a kis embedding és a word dropout bizonyult fontosnak.",
        tip: "A BiGRU oszlopára mutass, amikor a 82,97%-ot mondod." },
      { slide: "9. dia – Összegzés", on: "Bal oldalon három tanulság számozva, jobb oldalon a sötét dobozban a következő lépések. Alul apró betűs megjegyzés a seed-szórásról.",
        say: "Összefoglalva három dolgot tanultunk.\n\nEgy: ennél a feladatnál a szóhasználat dönt, ezért a TF-IDF-alapú lineáris modellek nagyon erős kiindulópontot adnak.\n\nKettő: kevés adaton a mélytanulásos modellek az embeddingben memorizálnak, és már egy-két epoch után túltanulnak.\n\nHárom: **ha a regularizációt erre a hibára szabjuk, a mélytanulásos modellek megelőzik a klasszikusokat.**\n\nFontos korlát, hogy ezek egy-egy futás eredményei, a seed-szórás fél–egy százalékpont, ezért a következő lépés a több seed és a keresztvalidáció. Utána előtanított szóvektorokat és orvosi transzformer-modelleket, például a BioBERT-et szeretnénk kipróbálni." },
      { slide: "10. dia – Záródia", on: "Köszönetnyilvánítás.",
        say: "Köszönjük a figyelmet! Szívesen válaszolunk a kérdésekre.",
        tip: "Ezután maradjatok mind a négyen elöl. A kérdést annak a témának a „gazdája” válaszolja meg, akinek a területe (lásd a másik dokumentumot); ha bizonytalan, Olivér veszi át." },
    ],
  },
];

const script = [
  new Paragraph({ children: [new TextRun({ text: "MedPlain – 8 perces előadás", font: FONT, size: 40, bold: true, color: NAVY })], spacing: { after: 60 } }),
  new Paragraph({ children: [new TextRun({ text: "Szövegkönyv személyenként: ki mit mond, melyik diánál", font: FONT, size: 26, color: GRAY })], spacing: { after: 240 } }),
  H2("Beosztás"),
  grid(["Előadó", "Diák", "Idő", "Téma"], SPEAKERS.map((s) => [`**${s.name}**`, s.slides, s.time, s.topic]), [1500, 1200, 1300, 5000]),
  gap(),
  H2("Közös szabályok"),
  B("Tempó: kb. 120–130 szó percenként; egy előadóra kb. 2 perc, azaz 250 szó jut. A szövegek erre vannak méretezve."),
  B("**Nem kell szó szerint mondani.** A kék dobozban lévő szöveg minta; a **félkövér** mondatok a kulcsmondatok, ezek akkor is maradjanak benne, ha rövidíteni kell."),
  B("Átadáskor mondjátok ki a következő előadó nevét, és ő kezdje egy rövid „Köszönöm!”-mel. Ez összeköti a részeket."),
  B("A számokat mondjátok kerekítve, ahogy a szövegben van (81,4%, 83%), kivéve a 82,97%-ot, mert az a fő eredmény."),
  B("Próba: legalább egyszer mondjátok el egyben, stopperrel. Ha valaki 2:15 fölé megy, a „tip” részeket és a mellékmondatokat hagyja el először."),
  ...SPEAKERS.flatMap((s) => [
    H1(s.name + "  ·  " + s.time, true),
    label("Diák:", s.slides + " – " + s.topic),
    label("A szereped:", s.role),
    ...s.parts.flatMap((p) => [
      H2(p.slide),
      label("A dián:", p.on),
      H3("Amit mondasz:"),
      box(p.say),
      ...(p.tip ? [gap(), label("Tipp:", p.tip)] : []),
      ...(p.handover ? [gap(), label("Átadás:", `„${p.handover}”`)] : []),
    ]),
  ]),
];

// ============================================================================
// 2. Projektösszefoglaló + várható kérdések
// ============================================================================
const summary = [
  new Paragraph({ children: [new TextRun({ text: "MedPlain – mit csináltunk?", font: FONT, size: 40, bold: true, color: NAVY })], spacing: { after: 60 } }),
  new Paragraph({ children: [new TextRun({ text: "Átolvasható összefoglaló az előadás előtt, a várható kérdésekkel és válaszokkal", font: FONT, size: 26, color: GRAY })], spacing: { after: 240 } }),

  H2("Egy bekezdésben"),
  P("Azt vizsgáltuk, hogy egy gép meg tudja-e mondani egy angol orvosi mondatról, hogy szakembereknek (tudományos absztraktból) vagy laikusoknak szól. A PLABA adathalmaz mondatpárjain (eredeti mondat és kézzel írt laikus átirata) nyolc modellt hasonlítottunk össze ugyanazon a teszthalmazon. Elsőre a legegyszerűbb, TF-IDF-alapú lineáris modellek nyertek (81,4%), a neurális hálók pedig 1–2 epoch után túltanultak. Kiderítettük, hogy a túltanulás a szóbeágyazás (embedding) rétegben történik, és célzott regularizációval (word dropout, kisebb szókincs, SpatialDropout) minden hálót feljavítottunk. A legjobb a regularizált BiGRU lett 82,97%-kal. Készült egy helyben futó webes felület is a klasszikus modellekhez."),

  H2("Lépésről lépésre"),
  H3("1. Az adat"),
  P("A PLABA (Plain Language Adaptation of Biomedical Abstracts) 75 egészségügyi kérdéshez gyűjtött 749 PubMed-absztraktot tartalmaz. Ezeket szakértők mondatonként laikus nyelvre írták át. Az eredeti mondat címkéje 1 (szakmai), az átiraté 0 (laikus), így a két osztály pontosan fele-fele arányú. Tisztítás: üres és ismétlődő párok törlése, valamint közel-duplikátum szűrés (TF-IDF koszinusz-hasonlóság legalább 0,85 → csak az elsőt tartjuk meg). Az eredmény 7432 mondatpár, azaz 14 864 mondat."),
  P("Érdekesség, amit érdemes tudni: a laikus mondatok átlagosan **hosszabbak** (24,9 vs. 22,6 szó), mert magyarázzák a szakszót. Ezért a mondathossz rossz jelző, és a klasszikus olvashatósági képletek (pl. Flesch–Kincaid) sem működnének jól."),
  H3("2. A felosztás (ez volt a legfontosabb módszertani döntés)"),
  P("Először véletlenszerűen osztottunk, de így ugyanannak a cikknek a mondatai a tanító- és a teszthalmazba is bekerülhettek, sőt néha egy mondatpár két fele is. Ez túl optimista eredményt ad. Ezért **cikkenként** osztottunk (GroupShuffleSplit, 20% teszt), és a tesztben szereplő mondatokat a tanítóból is kivettük. A neurális hálóknál a tanítóhalmaz 12%-a (szintén cikkenként) validációs halmaz lett."),
  grid(["Halmaz", "Mondat", "Cikk"], [["Tanító (klasszikus)", "11 816", "599"], ["– ebből tanító (DL)", "10 370", "527"], ["– ebből validációs (DL)", "1 446", "72"], ["Teszt (mindenki)", "3 048", "150"]], [4000, 1500, 1500]),
  gap(),
  H3("3. Klasszikus modellek (Olivér)"),
  P("TF-IDF vektorok (unigramok és bigramok, max. 15 000 jellemző, angol stopszavak nélkül), erre négy osztályozó: naiv Bayes, logisztikus regresszió, lineáris SVM, random forest (100 fa). Ezek pipeline-ként vannak elmentve, így a webes felület nyers szövegből tud jósolni."),
  H3("4. Közös keret a neurális hálókhoz (Olivér)"),
  P("Mivel négyen dolgoztunk párhuzamosan, mindenki ugyanazt a `dl_prep.py` modult használta: egy tokenizer (csak a tanítóhalmazon illesztve, a tényleges szókincs 11 893 szó), 48 tokenes mondathossz (a 95. percentilis), 100 dimenziós, véletlenül inicializált embedding, Adam optimalizáló, batch 64, korai leállítás a validációs veszteségen (türelem 3). A hiperparamétereket mindenki a validációs halmazon, **3 seed átlagával** választotta ki, mert egy-egy futás 1–3 százalékponttal is ingadozik. A tesztet modellenként egyszer használtuk. Minden eredményfájlban ott van a teszthalmaz ujjlenyomata (hash), így biztos, hogy mindenki ugyanazon mért."),
  H3("5. A négy háló és amit külön-külön találtunk"),
  B("**GAP – Olivér.** Átlagolja a szóvektorokat, a szórendet nem látja. A legfontosabb a padding maszkolása volt (`mask_zero`): vele 0,804, nélküle 0,760 validációs pontosság. A Dropout-arány nem számított."),
  B("**BiLSTM – András.** A kétirányú változat kicsit jobb volt az egyirányúnál. Meglepő módon **kevesebb egység volt jobb** (32: 0,793; 64: 0,783; 128: 0,767). A Dropout réteg ~2 pp-et javított, az LSTM saját rekurrens dropoutja nem, viszont ~47-szer lassabb lett tőle a tanítás (kikapcsolja a cuDNN-gyorsítást)."),
  B("**Conv1D – Barni.** A 7-es kernelméret volt a legjobb és legstabilabb. A legerősebben aktiválódó szűrők laikus fordulatokra („researchers also studied how well treatments…”) és statisztikai jelölésekre („p 0 001”) ugrottak, vagyis tényleg stílusjegyeket tanultak."),
  B("**BiGRU – Attila.** 128 egység, belső dropout nélkül volt a legjobb, de a különbségek a seed-szóráson belül maradtak. Azonos beállítással a BiLSTM és a BiGRU gyakorlatilag egyformán teljesített, a GRU kb. 21 000-rel kevesebb paraméterrel."),
  H3("6. Első összehasonlítás a teszten"),
  grid(["Modell", "Accuracy", "F1"], [
    ["Lineáris SVM", "**81,43%**", "81,85%"], ["Logisztikus regresszió", "81,33%", "81,75%"], ["Naiv Bayes", "81,10%", "81,37%"],
    ["Embedding + GAP", "80,71%", "80,44%"], ["Conv1D", "78,31%", "79,40%"], ["BiLSTM", "77,00%", "75,45%"],
    ["BiGRU", "76,74%", "75,24%"], ["Random forest", "75,95%", "74,66%"]], [4000, 1500, 1500]),
  gap(),
  P("A rekurrens modellek főleg a szakmai mondatokat sorolták tévesen laikusnak, a CNN fordítva, ezért nála az F1 nagyobb az accuracynél."),
  H3("7. Miért voltak gyengébbek a hálók? (diagnózis)"),
  P("Mind a négy háló a legjobb validációs veszteségét az 1–2. epochban érte el, utána a tanítási pontosság 92–94%-ra ment fel, a validációs veszteség pedig meredeken nőtt. A paraméterek **87–99%-a az embeddingben** van (~1,2 millió szám), miközben csak ~10 000 tanítómondatunk van. A háló így a ritka szavak vektoraiba „beírja” a címkét. Ezért a Dense réteg utáni sima Dropout nem segített: nem ott történik a memorizálás."),
  H3("8. Abláció: melyik technika segít?"),
  P("Három, a bemeneti szavakra ható technikát adtunk egyenként a négy modellhez (validációs halmaz, seed 42):"),
  grid(["Modell", "SpatialDropout 0,3", "Word dropout 0,2", "Szókincs 5000"], [
    ["GAP", "−0,4 pp", "+1,9 pp", "+1,1 pp"], ["Conv1D", "+1,0 pp", "+2,4 pp", "+2,0 pp"],
    ["BiLSTM", "+1,0 pp", "**+4,1 pp**", "+2,9 pp"], ["BiGRU", "+1,6 pp", "+2,4 pp", "+3,5 pp"]], [2000, 2300, 2300, 2300]),
  gap(),
  B("**SpatialDropout1D:** teljes embedding-dimenziókat kapcsol ki a mondat minden pozícióján."),
  B("**Word dropout:** tanításkor a szavak 20%-át az ismeretlen (OOV) tokenre cseréli, így a modell nem támaszkodhat egyetlen árulkodó szóra. Saját Keras-réteggel valósítottuk meg."),
  B("**Szókincs 5000:** csak az 5000 leggyakoribb szó kap saját vektort, a ritkák közöset. Az embedding ~58%-kal kisebb lesz."),
  P("Előzetesen kipróbáltunk mást is (L2, AdamW, kisebb embedding, label smoothing, kisebb tanulási ráta), de ezek legfeljebb ~0,8 pp-et hoztak, ezért kimaradtak."),
  H3("9. Kombinált regularizáció a teszten (a fő eredmény)"),
  grid(["Modell", "Referencia", "Regularizált", "Javulás", "Paraméter"], [
    ["GAP", "80,71%", "81,86%", "+1,1 pp", "1,20 M → 0,51 M"], ["Conv1D", "78,31%", "80,48%", "+2,2 pp", "1,28 M → 0,59 M"],
    ["BiLSTM", "77,00%", "81,99%", "+5,0 pp", "1,22 M → 0,53 M"], ["BiGRU", "76,74%", "**82,97%**", "**+6,2 pp**", "1,37 M → 0,68 M"],
    ["Lineáris SVM", "81,43%", "–", "–", "–"]], [1700, 1500, 1600, 1400, 2400]),
  gap(),
  P("A legjobb epoch 1–2 helyett 3–6 lett, vagyis a hálók tovább tanulnak általánosítható mintákat. A rekurrens modellek nyertek a legtöbbet: ha elvesszük a „ritka szó = címke” rövidítést, ki tudják használni a szórendet."),
  H3("10. Optuna-keresés"),
  P("A GAP-modellen egy kis (6 próbás) Optuna/TPE-keresést futtattunk ellenőrzésképpen. A legjobb próba 82,2% validációs pontosságot ért el (embedding 32, szókincs 10 000, word dropout 0,34), ami a kézi word dropout beállítás (82,5%) szintje. A legrosszabb próba a 2000 szavas szókincsé volt (78,8%), az már túl sok információt dob el."),
  H3("11. Webes alkalmazás (Olivér)"),
  P("`server.py` + böngészős felület: beírsz egy angol orvosi mondatot (vagy példát választasz), és a négy klasszikus modell döntését és valószínűségét látod egymás mellett. Indítás: `./start.sh`, majd http://localhost:8000. A neurális modellek nincsenek benne, mert a TensorFlow sokkal nehezebbé tenné az alkalmazást."),
  H3("12. Korlátok (ezt érdemes magunktól is kimondani)"),
  B("A regularizált eredmények egyetlen futásból (seed 42) vannak; a seed-szórás ~0,5–1 pp. A BiGRU +6 pp-es javulása ennél jóval nagyobb, de a GAP és a BiLSTM 0,4–0,6 pp-es előnye az SVM-mel szemben nem szignifikáns."),
  B("Egy felosztást használtunk, keresztvalidációt nem; a validációs halmaz kicsi (1446 mondat)."),
  B("Nem próbáltunk előtanított szóvektorokat (GloVe) és transzformereket (BioBERT)."),
  B("A címke azt jelzi, honnan jön a mondat (eredeti vagy átirat), nem azt, hogy egy ember mennyire találja olvashatónak."),

  H2("Kulcsszámok egy helyen"),
  grid(["Mi", "Szám"], [
    ["Mondatpár / mondat / cikk", "7432 / 14 864 / 749"], ["Teszthalmaz", "3048 mondat, 150 cikk"],
    ["Mondathossz (maxlen)", "48 token (95. percentilis), 4,7% levágva"], ["Szókincs (tényleges)", "11 893 szó"],
    ["Legjobb klasszikus", "Lineáris SVM, 81,43%"], ["Legjobb DL regularizálás nélkül", "GAP, 80,71%"],
    ["Legjobb összesen", "Regularizált BiGRU, 82,97% (F1 82,68%)"], ["Javulás regularizációval", "+1,1 … +6,2 pp"],
    ["Embedding aránya a paraméterekben", "87–99%"], ["Seed-szórás", "~0,5–1 pp (GAP: 79,6 ± 1,0%; BiLSTM: 77,6 ± 0,5%)"],
  ], [4200, 4800]),

  H2("Fogalomtár (ha rákérdeznek egy szóra)"),
  B("**TF-IDF:** egy szó súlya = mennyire gyakori a mondatban × mennyire ritka a teljes korpuszban. A ritka, de jellemző szavak (szakszavak) nagy súlyt kapnak."),
  B("**Embedding:** tanult vektor minden szóhoz (nálunk 100 szám). Hasonló szerepű szavak közeli vektorokat kapnak."),
  B("**Túltanulás (overfitting):** a modell a tanítóadatot megtanulja, de új adaton romlik. Jele: a tanító pontosság nő, a validációs veszteség nő."),
  B("**Korai leállítás:** ha a validációs veszteség 3 epochig nem javul, leállunk, és a legjobb epoch súlyait tartjuk meg."),
  B("**Dropout:** tanítás közben véletlenszerűen kikapcsolt neuronok, hogy a háló ne támaszkodjon egy-egy egységre."),
  B("**Seed:** a véletlenszám-generátor kezdőértéke; más seed más kezdősúlyokat és más eredményt ad."),
  B("**Accuracy / F1:** accuracy = a helyes döntések aránya; F1 = a precision és a recall harmonikus átlaga a szakmai (1) osztályra."),
  B("**Abláció:** egyszerre egy dolgot változtatunk, hogy lássuk, annak mi a hatása."),
  B("**GRU vs. LSTM:** mindkettő rekurrens cella; a GRU-nak két kapuja van, az LSTM-nek három és külön cellaállapota, ezért a GRU-nak kevesebb a paramétere."),

  H1("Várható kérdések és válaszok", true),
  P("Zárójelben, hogy kinek érdemes válaszolnia. Ha nem biztos a válasz, nyugodtan mondjátok, hogy „ezt nem mértük, de a következő lépés lehet…”. Ez mindig jobb, mint egy kitalált szám."),
];

const QA = [
  ["Az adat és a feladat", [
    ["Mire jó egy ilyen osztályozó a gyakorlatban?", "Olivér", "Szövegegyszerűsítő rendszerek kimenetének automatikus ellenőrzésére (tényleg laikus lett-e a szöveg), betegtájékoztatók előszűrésére, vagy annak jelzésére, hogy egy mondat még túl szakmai."],
    ["Honnan van az adat, szabadon használható?", "Olivér", "A PLABA adathalmazból (Attal és mtsai, Scientific Data, 2023), amelyet az amerikai National Library of Medicine kutatói tettek közzé. Kutatási célra nyilvánosan elérhető."],
    ["Miért kiegyensúlyozott pontosan az adat?", "Olivér", "Mert minden mondatpárból egy szakmai és egy laikus mondat lesz. Így nem kellett súlyozni vagy mintavételezni."],
    ["Mi volt a közel-duplikátum szűrés, és miért kellett?", "Olivér", "Ugyanaz az absztrakt több kérdéshez is szerepel, így sok mondat majdnem azonosan ismétlődött. Ha két eredeti mondat TF-IDF koszinusz-hasonlósága legalább 0,85, csak az elsőt tartottuk meg. Enélkül ugyanaz a mondat túl sokszor szerepelne, és torzítaná a tanítást és a mérést."],
    ["Miért nem jó jelző a mondathossz?", "Olivér", "Mert a laikus átiratok átlagosan hosszabbak (24,9 vs. 22,6 szó): a szakszót körülírják, nem csak lecserélik. A klasszikus olvashatósági képletek pont a hosszra építenek, ezért itt félrevezetők lennének."],
  ]],
  ["Módszertan és kiértékelés", [
    ["Miért cikkenként osztottatok, és mekkora volt a különbség?", "Olivér", "Véletlen felosztásnál egy cikk mondatai, sőt egy mondatpár két fele is kerülhet a tanítóba és a tesztbe, és a közös szókincs miatt a modell „csal”. Ez túl optimista eredményt ad. A pontos különbséget nem rögzítettük végleges számként, mert a véletlen felosztást elvetettük. A cikkenkénti felosztás a korrekt mérés."],
    ["Használtátok-e a teszthalmazt hangolásra?", "Olivér / András", "Nem. Minden döntés a validációs halmazon született, 3 seed átlagával. A tesztet modellenként egyszer használtuk a végső beállításon, és az ujjlenyomat garantálja, hogy mindenki ugyanazon mért."],
    ["Miért accuracy és F1?", "András", "Az osztályok kiegyensúlyozottak, így az accuracy jól értelmezhető. Az F1 a szakmai osztályra azt mutatja, hogy a hibák nem egy irányba csúsznak-e el. A CNN-nél ezért volt nagyobb az F1, mint az accuracy."],
    ["Miért 3 seed?", "Attila", "Mert egy-egy futás 1–3 százalékponttal is ingadozott csak a véletlen kezdősúlyok miatt. Három seed átlaga már elég stabil a döntésekhez, és még belefér a futási időbe."],
    ["Mennyire szignifikáns, hogy a BiGRU 82,97%-a több az SVM 81,43%-ánál?", "Attila", "Őszintén: ez egyetlen futás, a seed-szórás ~0,5–1 pp, így a 1,5 pp-es előny valószínű, de nem bizonyított. Ami biztos: a BiGRU saját referenciájához képest +6,2 pp-et javult, ami jóval nagyobb a zajnál. A következő lépés pont a több seed és a keresztvalidáció."],
    ["Miért 48 token a mondathossz?", "Olivér", "Ez a tanítómondatok hosszának 95. percentilise. Csak 4,7% hosszabb ennél, ezeknek a vége levágódik; a rövidebbeket nullákkal töltjük fel."],
  ]],
  ["Klasszikus modellek", [
    ["Miért ilyen erősek a lineáris modellek?", "Olivér", "Mert a feladatot főleg a szóhasználat dönti el: szakszavak, rövidítések, statisztikai jelölések kontra köznyelvi körülírás. A TF-IDF unigramok és bigramok pont ezt látják, és egy lineáris modell kevés adatból is jól súlyozza őket, alig tud túltanulni."],
    ["Miért gyenge a random forest?", "Olivér", "A TF-IDF 15 000 dimenziós és ritka (a legtöbb érték nulla). A döntési fák egyszerre kevés jellemzőt néznek, és 100 fával nem fedik le jól a sok, egyenként gyenge szó-jelet. A lineáris modellek minden szót egyszerre súlyoznak, ezért erre a reprezentációra jobbak."],
    ["Hangoltátok a klasszikus modellek hiperparamétereit?", "Olivér", "Alapbeállításokkal (C = 1, α = 1) futottak. A három lineáris modell 0,3 pp-en belül van egymáshoz, ezért nem vártunk tőle nagy javulást, de ez korrekt kiegészítés lehetne."],
  ]],
  ["Neurális hálók", [
    ["Miért volt fontos a mask_zero a GAP-nál?", "Olivér", "Maszk nélkül az átlagolás a kitöltő nullák vektorát is beszámítja, így rövid mondatoknál a vektor nagy része a mondathosszt kódolja, nem a tartalmat. Maszkkal 0,804, nélküle 0,760 volt a validációs pontosság."],
    ["Miért volt jobb a kevesebb LSTM-egység?", "András", "Kevés az adat, így a nagyobb kapacitás inkább túltanuláshoz vezet. 32 egység: 0,793; 64: 0,783; 128: 0,767 validációs pontosság."],
    ["Miért nem használtad a recurrent dropoutot?", "András", "Nem javított, és kikapcsolja a cuDNN-gyorsítást a GPU-n, amitől a tanítás kb. 47-szer lassabb lett."],
    ["Mit tanultak a CNN szűrői?", "Barni", "Megnéztük, mely tokenablakokra aktiválódnak a legerősebben. Laikus fordulatokra (pl. „researchers also studied how well treatments…”) és tipikus absztrakt-jelölésekre (pl. „p 0 001”), vagyis valódi stílusjegyekre."],
    ["Miért pont 7-es kernel?", "Barni", "A 3, 5 és 7 közül a 7 adta a legjobb és legstabilabb validációs F1-et (0,794 ± 0,008). A második konvolúciós réteg és a több szűrő nem segített."],
    ["Mi a különbség a GRU és az LSTM között, és mit mértetek?", "Attila", "A GRU-nak két kapuja van és nincs külön cellaállapota, ezért kevesebb a paramétere. Azonos beállítással (64 egység) gyakorlatilag ugyanolyan pontosak voltak (0,783 vs. 0,775), a GRU kb. 21 000-rel kevesebb paraméterrel. A futási időt nem tudtuk korrektül összevetni, mert a BiLSTM GPU-n, a BiGRU CPU-n futott."],
    ["Miért véletlenül inicializált az embedding, miért nem GloVe?", "Barni", "Az volt a cél, hogy a négy architektúrát azonos, egyszerű alapon hasonlítsuk össze. Az előtanított szóvektor (GloVe, BioWordVec) a további munka része, és valószínűleg pont a túltanuláson segítene."],
  ]],
  ["Túltanulás és regularizáció", [
    ["Honnan tudjátok, hogy a túltanulás az embeddingben van?", "Barni", "Három jelből. (1) A paraméterek 87–99%-a ott van. (2) A Dense utáni Dropout aránya alig számított. (3) A bemeneti szavakra ható technikák (word dropout, kisebb szókincs) segítettek a legtöbbet. Ez közvetett bizonyíték, de mindhárom ugyanabba az irányba mutat."],
    ["Mi a különbség a sima dropout, a SpatialDropout és a word dropout között?", "Barni", "A sima Dropout egyes neuronokat kapcsol ki egy rétegben. A SpatialDropout egy embedding-dimenziót a mondat összes szavánál egyszerre. A word dropout egész szavakat cserél le az ismeretlen tokenre. Ez utóbbi közvetlenül azt akadályozza meg, hogy a modell egy-egy szóra építsen."],
    ["Miért segít a kisebb szókincs?", "Barni", "A ritka szavak vektorai a legkönnyebben memorizálják a címkét, mert csak néhány mondatban fordulnak elő. Ha az 5000 leggyakoribb szón kívül minden közös vektort kap, ez a lehetőség eltűnik, és a modell ráadásul feleakkora lesz."],
    ["Miért a rekurrens modellek javultak a legtöbbet?", "Attila", "A mi értelmezésünk: regularizálás nélkül ők túltanultak a leggyorsabban. Ha elvesszük a „ritka szó = címke” rövidítést, ki tudják használni azt, amiben erősek: a szórendet és a kontextust."],
    ["Mit csinált az Optuna, és miért csak 6 próba?", "Attila", "Egy TPE-alapú hiperparaméter-kereső, amely a korábbi próbák alapján választja a következőt. A 6 próba csak ellenőrzés volt arra, hogy a kézi beállítás jó tartományban van-e. Az eredmény (82,2%) a kézi beállítás (82,5%) szintjén lett. Egy teljes keresés mind a négy modellre a további munka része."],
    ["Nem túltanultatok a validációs halmazra a sok kísérlettel?", "Attila", "Ez valós kockázat, ezért van külön teszthalmaz, amelyet csak a végén, egyszer használtunk. A regularizált modellek a teszten is javultak, tehát a nyereség nem csak a validációs halmazon látszik."],
  ]],
  ["Egyéb", [
    ["Miért nem BERT vagy más transzformer?", "Attila", "A projekt célja a klasszikus és az alap mélytanulásos architektúrák összevetése volt, és CPU-n, kevés idő alatt akartunk futtatni. Egy orvosi transzformer (BioBERT, PubMedBERT) valószínűleg jobb lenne; ez a legfontosabb következő lépés."],
    ["Működne magyar szövegen vagy más témán?", "Olivér", "Ebben a formában nem: angol orvosi absztraktokon tanult, a szókincse is ehhez kötött. Más nyelvhez vagy témához új adat kellene, a módszer viszont átvihető."],
    ["Milyen mondatokon hibáznak a modellek?", "Barni", "Szisztematikus hibaelemzést még nem végeztünk, ez a további munkában szerepel. A konfúziós mátrixokból annyi látszik, hogy a rekurrens modellek főleg szakmai mondatot neveztek laikusnak, a CNN inkább fordítva."],
    ["Hogyan dolgoztatok együtt?", "András", "Git-tárolóban, mindenki a saját notebookjában. A közös `dl_prep.py` modult senki nem módosította, így az adat, a tokenizer és a kiértékelés garantáltan azonos volt. A notebookokat és az eredményfájlokat commitoltuk, az összehasonlító notebook automatikusan összegyűjtötte őket."],
    ["Használtatok AI-eszközöket?", "bárki", "Őszinte válasz javasolt: igen, kódolási segédként (pl. notebook-vázak, ábrák kódja). A kísérleti tervet, a döntéseket (például a cikkenkénti felosztást) és az eredmények értelmezését mi hoztuk meg és ellenőriztük."],
    ["Mennyi ideig tart a tanítás?", "Attila", "Rövid ideig: CPU-n a GAP kb. 10 másodperc, a regularizált BiGRU kb. 1 perc, a teljes regularizációs notebook kb. 8 perc. A klasszikus modellek másodpercek alatt tanulnak."],
  ]],
];
QA.forEach(([topic, items]) => {
  summary.push(H2(topic));
  items.forEach(([q, who, a]) => {
    summary.push(new Paragraph({ keepNext: true, children: [new TextRun({ text: "K: " + q, font: FONT, bold: true }), new TextRun({ text: `  (${who})`, font: FONT, color: GRAY, italics: true })], spacing: { before: 140, after: 40 } }));
    summary.push(new Paragraph({ children: runs("V: " + a), indent: { left: 280 }, spacing: { after: 80, line: 276 } }));
  });
});

Promise.all([
  save("eloadas_szovegkonyv_szemelyenkent.docx", "MedPlain – szövegkönyv személyenként", script),
  save("projekt_osszefoglalo_es_kerdesek.docx", "MedPlain – összefoglaló és várható kérdések", summary),
]);
