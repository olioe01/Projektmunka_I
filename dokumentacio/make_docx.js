// IEEE konferencia-stílusú Word dokumentum generálása (a main.tex tartalmával).
// Futtatás a repó gyökeréből:  npm install docx  &&  node dokumentacio/make_docx.js
// Az ábrákat előbb a make_figures.py készíti el (figures/*.png).
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell,
  AlignmentType, SectionType, WidthType, BorderStyle, FootnoteReferenceRun,
  VerticalAlign, LevelFormat,
} = require("docx");

const DIR = __dirname;
const OUT = path.join(DIR, "MedPlain_dokumentacio.docx");
const FONT = "Times New Roman";

// --- Oldalgeometria (IEEE A4: 14,32 mm oldalmargó, 19 mm fent, 43 mm lent) ---
const PAGE_W = 11906, PAGE_H = 16838;
const M_LR = 812, M_TOP = 1077, M_BOT = 2438, COL_GAP = 239;
const COL_W = Math.floor((PAGE_W - 2 * M_LR - COL_GAP) / 2); // ≈ 5021 DXA

// --- Inline jelölés: `kód`, *dőlt*, **félkövér** ---
function runs(text, base = {}) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), font: FONT, ...base }));
    const t = m[0];
    if (t.startsWith("**")) out.push(new TextRun({ text: t.slice(2, -2), font: FONT, ...base, bold: true }));
    else if (t.startsWith("*")) out.push(new TextRun({ text: t.slice(1, -1), font: FONT, ...base, italics: true }));
    else out.push(new TextRun({ text: t.slice(1, -1), font: "Courier New", ...base, size: (base.size || 20) - 2 }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), font: FONT, ...base }));
  return out;
}

const body = (text, extra = []) => new Paragraph({
  children: [...runs(text), ...extra],
  alignment: AlignmentType.JUSTIFIED,
  indent: { firstLine: 202 },
  spacing: { after: 0, line: 228, lineRule: "auto" },
});

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
let secNo = 0, subNo = 0;
const section = (title, numbered = true) => {
  if (numbered) { secNo += 1; subNo = 0; }
  return new Paragraph({
    children: [new TextRun({ text: (numbered ? ROMAN[secNo - 1] + ". " : "") + title, font: FONT, size: 20, smallCaps: true })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 160, after: 80 },
    keepNext: true,
  });
};
const subsection = (title) => {
  subNo += 1;
  return new Paragraph({
    children: [new TextRun({ text: String.fromCharCode(64 + subNo) + ". " + title, font: FONT, size: 20, italics: true })],
    spacing: { before: 120, after: 60 },
    keepNext: true,
  });
};
const bullet = (text) => new Paragraph({
  children: runs(text),
  numbering: { reference: "bullets", level: 0 },
  alignment: AlignmentType.JUSTIFIED,
  spacing: { after: 0, line: 228, lineRule: "auto" },
});

// --- Ábrák és táblázatok ---
let figNo = 0, tabNo = 0;
function figure(file, w, h, caption) {
  figNo += 1;
  return [
    new Paragraph({
      children: [new ImageRun({ type: "png", data: fs.readFileSync(path.join(DIR, "figures", file)), transformation: { width: w, height: h } })],
      alignment: AlignmentType.CENTER, spacing: { before: 120, after: 40 }, keepNext: true,
    }),
    new Paragraph({
      children: [new TextRun({ text: `${figNo}. ábra. `, font: FONT, size: 16 }), ...runs(caption, { size: 16 })],
      alignment: AlignmentType.JUSTIFIED, spacing: { after: 160 },
    }),
  ];
}

const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const RULE = { style: BorderStyle.SINGLE, size: 6, color: "000000" };
function table(caption, widths, header, rows, aligns) {
  tabNo += 1;
  const total = widths.reduce((a, b) => a + b, 0);
  const mkRow = (cells, opts = {}) => new TableRow({
    cantSplit: true,
    children: cells.map((c, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA },
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 30, bottom: 30, left: 60, right: 60 },
      borders: { left: NONE, right: NONE, top: opts.top ? RULE : NONE, bottom: opts.bottom ? RULE : NONE },
      children: [new Paragraph({
        children: runs(c, { size: 16, bold: !!opts.bold }),
        alignment: aligns[i] === "r" ? AlignmentType.RIGHT : AlignmentType.LEFT,
        keepNext: true,
      })],
    })),
  });
  const trs = [mkRow(header, { top: true, bottom: true, bold: true })];
  rows.forEach((r, k) => {
    if (r === "---") return;
    const sepAfter = rows[k + 1] === "---" || k === rows.length - 1;
    trs.push(mkRow(r, { bottom: sepAfter }));
  });
  return [
    new Paragraph({
      children: [new TextRun({ text: `${ROMAN[tabNo - 1]}. táblázat`, font: FONT, size: 16, smallCaps: true })],
      alignment: AlignmentType.CENTER, spacing: { before: 160, after: 0 }, keepNext: true,
    }),
    new Paragraph({
      children: [new TextRun({ text: caption, font: FONT, size: 16, smallCaps: true })],
      alignment: AlignmentType.CENTER, spacing: { after: 60 }, keepNext: true,
    }),
    new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths, rows: trs, alignment: AlignmentType.CENTER }),
    new Paragraph({ children: [], spacing: { after: 120 } }),
  ];
}

// --- Fejléc: cím és szerzők (egyhasábos rész) ---
const AUTHORS = ["Tohai Olivér", "Metzger Barnabás", "Horváth András", "Milán Attila Gábor"];
const AFFIL = ["Mérnökinformatika szak", "Neumann János Informatikai Kar", "Óbudai Egyetem", "Budapest, Magyarország"];
const authorW = Math.floor((PAGE_W - 2 * M_LR) / 4);
const authorTable = new Table({
  width: { size: authorW * 4, type: WidthType.DXA },
  columnWidths: [authorW, authorW, authorW, authorW],
  rows: [new TableRow({
    children: AUTHORS.map((name) => new TableCell({
      width: { size: authorW, type: WidthType.DXA },
      borders: { top: NONE, bottom: NONE, left: NONE, right: NONE },
      margins: { left: 0, right: 0, bottom: 280 },
      children: [
        new Paragraph({ children: [new TextRun({ text: name, font: FONT, size: 22 })], alignment: AlignmentType.CENTER, spacing: { after: 20 } }),
        ...AFFIL.map((a, i) => new Paragraph({
          children: [new TextRun({ text: a, font: FONT, size: 17, italics: i < 3 })],
          alignment: AlignmentType.CENTER, spacing: { after: 0 },
        })),
      ],
    })),
  })],
});

const header = [
  new Paragraph({
    children: [new TextRun({ text: "MedPlain: angol nyelvű orvosi mondatok szakmai és laikus osztályozása klasszikus és mélytanulásos modellekkel", font: FONT, size: 48 })],
    alignment: AlignmentType.CENTER, spacing: { after: 240 },
  }),
  authorTable,
  new Paragraph({ children: [], spacing: { before: 120, after: 120 } }),
];

// --- Törzs (kéthasábos rész) ---
const abstractPara = new Paragraph({
  children: [
    new TextRun({ text: "Absztrakt—", font: FONT, size: 18, bold: true, italics: true }),
    new TextRun({ text: "A projektben azt vizsgáltuk, hogy egy angol nyelvű orvosi mondatról mennyire megbízhatóan dönthető el automatikusan, hogy szakmai (tudományos absztraktból származó) vagy laikusoknak szóló, egyszerűsített szöveg. Az adatokat a PLABA adathalmaz biztosította, amelyből tisztítás és közel-duplikátum szűrés után 7432 mondatpárt, azaz 14 864 címkézett mondatot kaptunk. Nyolc modellt hasonlítottunk össze azonos, cikkenként leválasztott teszthalmazon: négy TF-IDF alapú klasszikus osztályozót (naiv Bayes, logisztikus regresszió, lineáris SVM, Random Forest) és négy mélytanulásos architektúrát (átlagolt embedding, kétirányú LSTM, egydimenziós konvolúciós háló, kétirányú GRU). A legjobb eredményt a lineáris SVM érte el (accuracy 0,814, F1 0,818), a mélytanulásos modellek közül az egyszerű, átlagolt embeddinges alapmodell teljesített a legjobban (0,807 / 0,804). Eredményeink szerint ezen a feladaton a szókincs dominál, a szórendet modellező rekurrens hálók nem hoznak javulást, viszont gyorsabban túltanulnak. A klasszikus modellekhez helyben futtatható webes felületet is készítettünk.", font: FONT, size: 18, bold: true }),
  ],
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 },
});
const keywords = new Paragraph({
  children: [
    new TextRun({ text: "Kulcsszavak—", font: FONT, size: 18, bold: true, italics: true }),
    new TextRun({ text: "szövegosztályozás, orvosi szövegek, egyszerűsített nyelv, TF-IDF, LSTM, GRU, konvolúciós neurális háló", font: FONT, size: 18, bold: true }),
  ],
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 },
});

const REFS = [
  "K. Attal, B. Ondov, and D. Demner-Fushman, „A dataset for plain language adaptation of biomedical abstracts,” *Scientific Data*, vol. 10, no. 8, 2023.",
  "F. Pedregosa *et al.*, „Scikit-learn: Machine learning in Python,” *J. Mach. Learn. Res.*, vol. 12, pp. 2825–2830, 2011.",
  "L. Breiman, „Random forests,” *Machine Learning*, vol. 45, no. 1, pp. 5–32, 2001.",
  "D. P. Kingma and J. Ba, „Adam: A method for stochastic optimization,” in *Proc. ICLR*, 2015.",
  "A. Joulin, E. Grave, P. Bojanowski, and T. Mikolov, „Bag of tricks for efficient text classification,” in *Proc. EACL*, 2017, pp. 427–431.",
  "N. Srivastava, G. Hinton, A. Krizhevsky, I. Sutskever, and R. Salakhutdinov, „Dropout: A simple way to prevent neural networks from overfitting,” *J. Mach. Learn. Res.*, vol. 15, pp. 1929–1958, 2014.",
  "S. Hochreiter and J. Schmidhuber, „Long short-term memory,” *Neural Computation*, vol. 9, no. 8, pp. 1735–1780, 1997.",
  "M. Schuster and K. K. Paliwal, „Bidirectional recurrent neural networks,” *IEEE Trans. Signal Process.*, vol. 45, no. 11, pp. 2673–2681, 1997.",
  "Y. Kim, „Convolutional neural networks for sentence classification,” in *Proc. EMNLP*, 2014, pp. 1746–1751.",
  "K. Cho *et al.*, „Learning phrase representations using RNN encoder-decoder for statistical machine translation,” in *Proc. EMNLP*, 2014, pp. 1724–1734.",
  "J. Lee *et al.*, „BioBERT: a pre-trained biomedical language representation model for biomedical text mining,” *Bioinformatics*, vol. 36, no. 4, pp. 1234–1240, 2020.",
];
const refParas = REFS.map((r, i) => new Paragraph({
  children: [new TextRun({ text: `[${i + 1}]\t`, font: FONT, size: 16 }), ...runs(r, { size: 16 })],
  tabStops: [{ type: "left", position: 360 }],
  indent: { left: 360, hanging: 360 },
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 40 },
}));

const content = [
  abstractPara, keywords,

  section("Bevezetés"),
  body("Az orvosi szakirodalom nyelvezete a nem szakemberek számára nehezen érthető, ezért egyre fontosabb, hogy a betegek számára készült tájékoztatók valóban közérthetők legyenek. Egy automatikus osztályozó, amely egy mondatról megmondja, hogy szakmai vagy laikus stílusú, hasznos lehet például szövegegyszerűsítő rendszerek kimenetének ellenőrzésére vagy betegtájékoztatók szűrésére."),
  body("A projekt célja egy ilyen bináris osztályozó elkészítése és a lehetséges megközelítések összevetése volt. A feladatot két részre bontottuk: először klasszikus gépi tanulási módszereket alkalmaztunk TF-IDF jellemzőkön, majd négy mélytanulásos architektúrát vizsgáltunk közös adat-előkészítési és kiértékelési keretben. Mivel minden modellt ugyanazon a felosztáson mértünk, a kapott számok közvetlenül összevethetők. Az elkészült forráskód, a betanított modellek és a kísérleti notebookok nyilvánosan elérhetők a projekt GitHub-tárolójában.", [new FootnoteReferenceRun(1)]),

  section("Adathalmaz és előfeldolgozás"),
  subsection("A PLABA adathalmaz"),
  body("A munkához a PLABA (*Plain Language Adaptation of Biomedical Abstracts*) adathalmazt használtuk [1]. Ez 75 egészségügyi kérdéshez kapcsolódóan 749 PubMed-absztraktot tartalmaz, amelyeket szakértők mondatonként laikus nyelvre adaptáltak (összesen 919 adaptáció). Az eredeti absztrakt mondatai kapták az 1-es (*szakmai*), az adaptált mondatok a 0-s (*laikus*) címkét. Így a két osztály természetesen kiegyensúlyozott."),
  subsection("Tisztítás"),
  body("Az eredeti és az adaptált mondatokat azonosítójuk alapján párosítottuk, majd eltávolítottuk az üres és a pontosan ismétlődő párokat. Mivel ugyanaz az absztrakt több kérdéshez is tartozhat, közel-duplikátum szűrést is végeztünk: ha két eredeti mondat TF-IDF vektorainak koszinusz-hasonlósága legalább 0,85 volt, a későbbit elhagytuk. A szűrés után 7432 mondatpár maradt, ami 14 864 címkézett mondatot jelent."),
  subsection("Felosztás"),
  body("A korai kísérletekben egyszerű véletlen felosztást (`train_test_split`) használtunk. Ennél azonban ugyanannak a cikknek a mondatai a tanító- és a teszthalmazba is bekerülhettek, ami a téma és a szókincs átfedése miatt túl optimista becslést ad. Ezért a végleges kísérletekben cikkenkénti csoportos felosztást (`GroupShuffleSplit`, `test_size=0.2`, `random_state=42`) alkalmaztunk, és a tanítóhalmazból a tesztben is szereplő, pontosan egyező mondatokat is kivettük. A mélytanulásos modelleknél a tanítóhalmaz 12%-át (szintén cikkenként) validációs halmazként választottuk le a korai leállításhoz és a hiperparaméterek kiválasztásához. A kapott halmazok méretét az I. táblázat mutatja."),
  ...table("Az adathalmaz felosztása", [3000, 1000, 1000],
    ["Halmaz", "Mondat", "Cikk"],
    [["Tanító (klasszikus modellek)", "11 816", "599"],
     ["   ebből tanító (DL modellek)", "10 370", "527"],
     ["   ebből validációs (DL modellek)", "1 446", "72"],
     ["Teszt (minden modell)", "3 048", "150"]],
    ["l", "r", "r"]),

  section("Módszerek"),
  subsection("Klasszikus modellek"),
  body("A szövegeket TF-IDF vektorokká alakítottuk (legfeljebb 15 000 jellemző, unigramok és bigramok, angol stopszavak elhagyásával), a vektorizálót kizárólag a tanítóhalmazon illesztve. Erre négy osztályozót tanítottunk a scikit-learn könyvtárral [2]:"),
  bullet("multinomiális naiv Bayes (α = 1),"),
  bullet("logisztikus regresszió (C = 1),"),
  bullet("lineáris kernelű tartóvektor-gép (C = 1, Platt-féle valószínűségbecsléssel),"),
  bullet("Random Forest 100 döntési fával [3]."),
  body("A vektorizálót és az osztályozót egyetlen pipeline-ként mentettük, így a webes felület közvetlenül nyers szövegből tud jósolni."),
  subsection("Közös keret a mélytanulásos modellekhez"),
  body("A négy neurális modellt a csapat négy tagja külön-külön fejlesztette, ezért egy közös modult (`dl_prep.py`) készítettünk, amely rögzíti az összes közös lépést. A tokenizálást egyetlen, csak a tanítóhalmazon illesztett Keras tokenizer végzi (20 000 szavas szótár, ismeretlen szavakhoz OOV token). A sorozatok hossza a tanító mondatok token-hosszának 95. percentilise, azaz 48 token; az ennél hosszabb mondatok (4,7%) végét levágtuk, a rövidebbeket a végükön nullákkal töltöttük fel. Minden modell 100 dimenziós, véletlenül inicializált, tanítható embeddinggel indul, és szigmoid kimenetű neuronnal zárul."),
  body("A tanítás Adam optimalizálóval [4] (η = 10⁻³), bináris keresztentrópia veszteséggel, 64-es kötegmérettel, legfeljebb 30 epochon át történt. A korai leállítás a validációs veszteséget figyelte 3 epoch türelemmel, és a legjobb epoch súlyait állította vissza. A hiperparaméter-kísérleteket kizárólag a validációs halmazon, három különböző seed (42, 43, 44) átlagával értékeltük, mert egy-egy futás eredménye 1–3 százalékponttal is ingadozhat. A teszthalmazt minden modellnél csak egyszer, a kiválasztott végső konfiguráción használtuk. A teszthalmaz egyezését egy ujjlenyomat (hash) ellenőrzi az összesítéskor."),
  subsection("Embedding + GlobalAveragePooling1D (alapmodell)"),
  body("Az alapmodell a mondat szavainak embeddingjét átlagolja (GAP), majd egy 64 neuronos ReLU réteg és Dropout után osztályoz [5]. Ez a modell a szórendet figyelmen kívül hagyja, gyakorlatilag egy tanult „szózsák”. Vizsgáltuk a padding maszkolását (`mask_zero`), valamint a Dropout arányát (0; 0,2; 0,3; 0,5) [6]."),
  subsection("Kétirányú LSTM"),
  body("A második modell az embedding után egy kétirányú LSTM réteget [7], [8] alkalmaz, amely a mondatot mindkét irányból olvassa, és a két végállapot összefűzésével kapott mondatvektort osztályozza. Kísérleteink: egyirányú és kétirányú LSTM összevetése, egységszám (32/64/128), a külön Dropout réteg aránya, valamint az LSTM saját bemeneti és rekurrens dropoutja."),
  subsection("Egydimenziós konvolúciós háló"),
  body("A harmadik modell [9] egy 128 szűrős `Conv1D` réteggel szomszédos tokenekből álló ablakokat (n-gramokat) dolgoz fel, majd `GlobalMaxPooling1D` réteggel szűrőnként a legerősebb aktivációt tartja meg. Vizsgáltuk a kernelméretet (3/5/7), a szűrők számát (64/128/256), egy második konvolúciós réteg és a Dropout hatását. Kiegészítésként megnéztük, hogy az egyes szűrők mely tokenablakokra aktiválódnak a legerősebben."),
  subsection("Kétirányú GRU"),
  body("A negyedik modell a BiLSTM-mel azonos szerkezetű, de GRU cellákat [10] használ, amelyek kevesebb kapuval és paraméterrel dolgoznak. A közvetlen összevethetőség érdekében a BiLSTM-mel azonos alapbeállítást (64 egység, Dropout 0,3, kötegméret 64) is lefuttattuk. A további kísérletek a GRU bemeneti dropoutjára, az egységszámra és az embedding utáni `SpatialDropout1D` rétegre vonatkoztak."),

  section("Eredmények"),
  subsection("Hiperparaméter-kísérletek"),
  body("Az alapmodellnél a padding maszkolása volt a legfontosabb beállítás: `mask_zero=True` mellett a validációs accuracy átlagosan 0,804, nélküle 0,760 volt. Maszk nélkül az átlagolás a padding-tokenek embeddingjét is beszámítja, így rövid mondatoknál a reprezentáció nagy része a mondathosszt kódolja. A Dropout aránya közötti különbségek (0,800–0,804) a seedek közötti szóráson belül maradtak; a végső modell Dropout 0,3-at használ."),
  body("A BiLSTM-nél a kétirányú változat kis mértékben jobb volt az egyirányúnál (0,783 vs. 0,778), és meglepő módon a kevesebb egység bizonyult jobbnak: 32 egységgel 0,793, 64-gyel 0,783, 128-cal 0,767 validációs accuracyt mértünk. A Dropout réteg kb. 2 százalékpontot javított (0,773 → 0,793), az LSTM saját dropoutja viszont nem hozott további javulást. A rekurrens dropout ráadásul kikapcsolja a cuDNN-gyorsítást, ezért a tanítás kb. 47-szer lassabb lett."),
  body("A CNN-nél a 7-es kernelméret adta a legjobb és legstabilabb eredményt (validációs F1 0,794 ± 0,008), a második konvolúciós réteg és a szűrőszám változtatása nem javított. A legerősebben aktiválódó ablakok között jellemzően laikus megfogalmazások (pl. „researchers also studied how well treatments…”, „how the body handles or responds to”) és szakmai statisztikai kifejezések (pl. „p 0 001”) szerepeltek, vagyis a szűrők valóban stílusjegyeket tanultak meg."),
  body("A BiGRU-nál a 128 egységes, belső dropout nélküli konfiguráció adta a legmagasabb validációs accuracyt (0,785 ± 0,015), de a különbségek itt is a szóráson belül maradtak; a `SpatialDropout1D` nem javított. A közös 64 egységes beállításon a BiLSTM (0,783 ± 0,003) és a BiGRU (0,775 ± 0,017) gyakorlatilag azonosan teljesített, a GRU kb. 21 000-rel kevesebb paramétert használt. A tanítási idők nem vethetők össze közvetlenül, mert a BiLSTM GPU-n, a BiGRU CPU-n futott."),
  subsection("Összehasonlítás a teszthalmazon"),
  body("A nyolc modell teszteredményét a II. táblázat és az 1. ábra foglalja össze. A legjobb eredményt a három lineáris klasszikus modell érte el, közöttük a különbség mindössze 0,3 százalékpont. A mélytanulásos modellek közül az egyszerű GAP alapmodell volt a legjobb, és alig maradt el a klasszikus modellektől. A szekvenciális modellek (BiLSTM, BiGRU) 3–4 százalékponttal gyengébben teljesítettek, és a konfúziós mátrixuk alapján főleg a szakmai mondatokat sorolták tévesen a laikus osztályba. A CNN ezzel szemben a laikus mondatoknál hibázott többet, ezért nála az F1 magasabb az accuracynél."),
  ...table("Teszteredmények (3048 mondat, 150 cikk)", [2300, 850, 850, 900],
    ["Modell", "Acc.", "F1", "Param."],
    [["TF-IDF + Naiv Bayes", "0,811", "0,814", "–"],
     ["TF-IDF + Logisztikus regresszió", "0,813", "0,817", "–"],
     ["TF-IDF + Lineáris SVM", "**0,814**", "**0,818**", "–"],
     ["TF-IDF + Random Forest", "0,760", "0,747", "–"],
     "---",
     ["Embedding + GAP", "0,807", "0,804", "1,20 M"],
     ["Embedding + BiLSTM(32)", "0,770", "0,754", "1,22 M"],
     ["Embedding + Conv1D (k = 7)", "0,783", "0,794", "1,28 M"],
     ["Embedding + BiGRU(128)", "0,767", "0,752", "1,37 M"]],
    ["l", "r", "r", "r"]),
  ...figure("osszehasonlitas.png", 326, 201, "A nyolc modell accuracy és F1 értéke a közös teszthalmazon."),
  body("Az eredmények értelmezésekor figyelembe kell venni a zajt: az alapmodellt három seeddel a teszten is lefuttatva 0,796 ± 0,010 accuracyt kaptunk, a BiLSTM-nél ugyanez 0,776 ± 0,005 volt. Az 1 százalékpontnál kisebb különbségek tehát nem jelentenek valódi rangsort. Figyelembe kell venni azt is, hogy a mélytanulásos modellek a validációs halmaz leválasztása miatt a klasszikus modellek tanítóhalmazának csak 88%-án tanultak."),
  subsection("Túltanulás"),
  body("A 2. ábra a végső modellek tanulási görbéit mutatja. Minden neurális modellnél a validációs veszteség már az 1–2. epochban eléri a minimumát, utána a tanító veszteség tovább csökken, a validációs pedig meredeken nő. Korai leállítás nélküli, 30 epochos futásoknál a tanító accuracy elérte a kb. 98%-ot, miközben a validációs veszteség a többszörösére nőtt. A paraméterek 87–99%-a az embedding rétegben van (11 894 szó × 100 dimenzió), így a Dropout csak kis mértékben segít, a fő védekezés a korai leállítás. A rekurrens modellek túltanulnak a leggyorsabban."),
  ...figure("tanulasi_gorbek.png", 326, 201, "A végső DL modellek tanító (pontozott) és validációs (folytonos) vesztesége korai leállítással."),

  section("Webes alkalmazás"),
  body("A klasszikus modellekhez helyben futtatható webes felületet készítettünk. A Python szerver (`server.py`) a mentett pipeline-okat igény szerint tölti be és gyorsítótárazza, és egy egyszerű JSON API-n keresztül adja vissza a négy modell jóslatát és becsült valószínűségét. A böngészős felületen a felhasználó beírhat vagy példamondatok közül választhat egy angol orvosi mondatot, és a négy modell döntését egymás mellett látja. Az alkalmazás egyetlen paranccsal (`start.sh`) telepíthető és indítható."),

  section("Következtetések"),
  body("Eredményeink szerint a szakmai és a laikus orvosi mondatok elkülönítésében a szókincs a meghatározó: a szakszavak jelenléte vagy hiánya önmagában elég a kb. 81%-os pontossághoz. Ezt jelzi, hogy a TF-IDF alapú lineáris modellek és az embeddingeket átlagoló, szórendet figyelmen kívül hagyó neurális alapmodell érte el a legjobb eredményt. A bonyolultabb, szekvenciális modellek nem javítottak, viszont lassabban tanultak és gyorsabban túltanultak a viszonylag kis, kb. 10 000 mondatos tanítóhalmazon. Fontos tanulság volt az is, hogy a cikkenkénti felosztás nélkül a modellek teljesítménye túlbecsülhető."),
  body("A továbbfejlesztés lehetséges irányai: előtanított szóbeágyazások vagy orvosi szövegeken előtanított transzformer modellek (pl. BioBERT [11]) alkalmazása, a mélytanulásos modellek integrálása a webes felületbe, valamint olvashatósági mérőszámok bevonása kiegészítő jellemzőként."),

  section("Munkamegosztás", false),
  body("Tohai Olivér: adattisztítás, klasszikus modellek, webes alkalmazás, a közös DL keret (`dl_prep.py`), az alapmodell és az összehasonlító kiértékelés. Horváth András: kétirányú LSTM modell és kísérletei. Metzger Barnabás: konvolúciós modell és a szűrők elemzése. Milán Attila Gábor: kétirányú GRU modell és az LSTM–GRU összevetés."),

  section("Hivatkozások", false),
  ...refParas,
];

const pageProps = {
  page: { size: { width: PAGE_W, height: PAGE_H }, margin: { top: M_TOP, bottom: M_BOT, left: M_LR, right: M_LR } },
};

const doc = new Document({
  creator: "Tohai Olivér, Metzger Barnabás, Horváth András, Milán Attila Gábor",
  title: "MedPlain – Projektmunka I dokumentáció",
  styles: { default: { document: { run: { font: FONT, size: 20 } } } },
  numbering: {
    config: [{
      reference: "bullets",
      levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 360, hanging: 200 } } } }],
    }],
  },
  footnotes: {
    1: { children: [new Paragraph({ children: [new TextRun({ text: "https://github.com/olioe01/Projektmunka_I", font: FONT, size: 16 })] })] },
  },
  sections: [
    { properties: { ...pageProps }, children: header },
    { properties: { ...pageProps, type: SectionType.CONTINUOUS, column: { count: 2, space: COL_GAP, equalWidth: true } }, children: content },
    // Záró folyamatos szakasztörés: kiegyenlíti az utolsó oldal két hasábját.
    { properties: { ...pageProps, type: SectionType.CONTINUOUS }, children: [new Paragraph({ children: [] })] },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  console.log("Mentve:", OUT, "| hasábszélesség:", COL_W, "DXA");
});
