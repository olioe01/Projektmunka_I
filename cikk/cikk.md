---
title: "Szakmai és laikus orvosi mondatok automatikus megkülönböztetése: klasszikus és mélytanulásos modellek összehasonlítása, a túltanulás csökkentése"
author: "[Szerző 1], [Szerző 2], [Szerző 3], [Szerző 4] – [Intézmény, kar]"
date: "Munkaváltozat – 2026. november"
lang: hu
---

> **Munkaváltozat.** A `[…]` jelölésű helyek kitöltésre várnak. A számok a repó `results/`, `models/training_report.json` és `hpo/` fájljaiból származnak, az ábrák a `cikk/abrak/` mappában vannak (a `dl_5_regularizacio.ipynb` generálja őket). PDF/Word: `pandoc cikk/cikk.md -o cikk.pdf` (vagy `-o cikk.docx`).

## Absztrakt

Az orvosi szakszövegek a laikus olvasók számára gyakran nehezen érthetők. A szöveg-egyszerűsítő rendszerek fejlesztéséhez és értékeléséhez hasznos egy olyan osztályozó, amely megmondja, hogy egy mondat szakmai vagy laikus stílusú. Ebben a munkában angol nyelvű orvosi mondatokat (PubMed-absztraktok eredeti mondatai és azok kézzel készült, laikusoknak szóló átiratai) sorolunk két osztályba. A 7432 tisztított mondatpáron (14 864 mondat) négy klasszikus, TF-IDF jellemzőkre épülő modellt (naiv Bayes, logisztikus regresszió, lineáris SVM, random forest) és négy mélytanulásos modellt (átlagoló embedding-modell, Conv1D, kétirányú LSTM és GRU) hasonlítunk össze, cikkenként szétválasztott teszthalmazon. A klasszikus lineáris modellek 81,1–81,4%-os pontosságot értek el. A mélytanulásos modellek alapváltozatai (76,7–80,7%) ennél gyengébbek voltak, és mind erősen túltanultak: a validációs veszteség már az 1–2. epoch után nőni kezdett. Ezért ablációs vizsgálatban és Optuna-alapú hiperparaméter-optimalizálással megvizsgáltuk a túltanulás elleni technikák hatását. Az embedding szintjén ható technikák közül a word dropout és a szókincs szűkítése segített a legtöbbet. A kettő SpatialDropouttal kombinálva mind a négy mélytanulásos modellen 1,2–6,2 százalékponttal javította a teszt-pontosságot. A legjobb modell, a regularizált BiGRU 82,97%-ot ért el, ezzel megelőzte a legjobb klasszikus modellt (lineáris SVM, 81,43%).

**Kulcsszavak:** szövegosztályozás, orvosi szövegegyszerűsítés, mélytanulás, túltanulás, regularizáció, hiperparaméter-optimalizálás

## 1. Bevezetés

Az egészségügyi információk közérthetősége közvetlenül befolyásolja, hogy a betegek mennyire értik meg a diagnózisukat, a kezelési lehetőségeket és a kutatási eredményeket. A tudományos absztraktok nyelvezete – szakkifejezések, rövidítések, tömör, nominális szerkezetek – a laikus olvasó számára nehezen hozzáférhető. Az automatikus orvosi szövegegyszerűsítés ezért aktív kutatási terület (Devaraj et al., 2021; Attal et al., 2023).

Egy egyszerűsítő rendszer kimenetének értékeléséhez, illetve a szövegek előszűréséhez szükség van egy olyan modellre, amely egy mondatról eldönti, hogy *szakmai* vagy *laikus* stílusú. Ez bináris szövegosztályozási feladat, amelynek nehézsége abban áll, hogy a két osztály mondatai tartalmilag azonosak: a laikus mondat ugyanazt állítja, mint a szakmai párja, csak más szavakkal.

Munkánk hozzájárulásai:

1. Egységes, adatszivárgástól mentes kiértékelési keretet adunk (cikkenkénti felosztás, közös tokenizer, közös teszthalmaz-ujjlenyomat), amelyen klasszikus és mélytanulásos modellek közvetlenül összevethetők.
2. Négy klasszikus és négy mélytanulásos modellt hasonlítunk össze azonos feltételek mellett.
3. Megmutatjuk, hogy kis adathalmazon a mélytanulásos modellek túltanulása az embedding rétegben koncentrálódik, és ablációs vizsgálattal mérjük, mely regularizációs technikák csökkentik ezt hatékonyan.
4. Kis léptékű Optuna-alapú hiperparaméter-kereséssel (Akiba et al., 2019) ellenőrizzük, hogy a kézzel összeállított regularizáció a hangolt beállítások szintjén van-e.

## 2. Kapcsolódó munkák

**Orvosi szövegegyszerűsítés.** Devaraj et al. (2021) Cochrane-összefoglalók szakmai és laikus változatain vizsgálták a bekezdésszintű egyszerűsítést, és egy szakmai/laikus osztályozó kimenetét az egyszerűsítés mértékének mérésére is használták. Attal et al. (2023) a PLABA adathalmazban PubMed-absztraktok mondatonként igazított, kézzel készített laikus adaptációit tették közzé, munkánk ezt az adatszerkezetet használja. [Pár mondat a hagyományos olvashatósági mutatókról (pl. Flesch–Kincaid; Kincaid et al., 1975) és korlátaikról.]

**Szövegosztályozás.** Rövid szövegeken a TF-IDF vagy n-gram jellemzőkre épülő lineáris modellek (naiv Bayes, SVM) erős kiindulópontot jelentenek (Joachims, 1998; Wang & Manning, 2012). A mélytanulásos megközelítések közül az átlagoló embedding-modellek (Iyyer et al., 2015), a konvolúciós hálók (Kim, 2014) és a rekurrens hálók – LSTM (Hochreiter & Schmidhuber, 1997), GRU (Cho et al., 2014), kétirányú változatban (Schuster & Paliwal, 1997) – a legelterjedtebbek. Nagy adathalmazokon ma az előtanított transzformer-modellek (orvosi szövegekre pl. BioBERT, Lee et al., 2020; PubMedBERT, Gu et al., 2021) adják a legjobb eredményt.

**Túltanulás és regularizáció.** Kis adathalmazon a sokparaméteres neurális hálók a tanító adatot memorizálhatják (Zhang et al., 2017). A bevett védekezések: korai leállítás (Prechelt, 1998), dropout (Srivastava et al., 2014) és változatai – SpatialDropout (Tompson et al., 2015), word/embedding dropout (Iyyer et al., 2015; Merity et al., 2018), variációs RNN-dropout (Gal & Ghahramani, 2016) –, L2-regularizáció (Krogh & Hertz, 1992), a súlycsökkentés adaptív optimalizálótól elválasztott változata, az AdamW (Loshchilov & Hutter, 2019), a címkesimítás (Szegedy et al., 2016; Müller et al., 2019), valamint a modellkapacitás csökkentése (Goodfellow et al., 2016, 7. fejezet).

**Hiperparaméter-optimalizálás.** A rácskeresésnél a véletlen keresés hatékonyabb, mert kevés hiperparaméter számít igazán (Bergstra & Bengio, 2012). A szekvenciális modellalapú módszerek, például a Tree-structured Parzen Estimator (TPE; Bergstra et al., 2011), a korábbi próbák alapján választják a következőt. Az Optuna (Akiba et al., 2019) ezt valósítja meg. A validációs halmazon való sok próba optimista torzítást okozhat (Cawley & Talbot, 2010), ezért a végső értékelés külön teszthalmazon történik.

## 3. Adat

### 3.1 Forrás és szerkezet

Az adathalmaz (`data.json`) 75 orvosi kérdéshez tartozó PubMed-absztraktokat tartalmaz. Az absztraktok mondatai mellett mondatonként igazított, kézzel írt laikus adaptációk (egy absztrakthoz több is) szerepelnek. Az adatszerkezet a PLABA adathalmazét követi (Attal et al., 2023). [Ellenőrizni és a pontos forrást/licencet megadni.]

Minden (eredeti mondat, adaptált mondat) párból két minta keletkezik: az eredeti mondat a **szakmai (1)**, az adaptált mondat a **laikus (0)** osztályba kerül. Az osztályok így pontosan kiegyensúlyozottak.

### 3.2 Tisztítás

1. Az üres mondatokat és a pontos (eredeti, adaptált) duplikátumokat töröltük.
2. Közel-duplikátum szűrés: az eredeti mondatok TF-IDF-vektorainak koszinusz-hasonlósága alapján a ≥ 0,85 hasonlóságú párokból csak az elsőt tartottuk meg (ugyanaz az eredeti mondat több adaptációval ne szerepeljen sokszor).
3. Eredmény: **7432 mondatpár, 14 864 mondat, 749 cikk**.

### 3.3 Felosztás

A felosztás **cikkenként** történik (`GroupShuffleSplit`, `random_state = 42`), így egy absztrakt mondatai és azok adaptációi ugyanabba a halmazba kerülnek. Ez kizárja, hogy a modell egy mondat párját a tanítóhalmazban lássa. A tesztben előforduló pontos mondatokat a tanítóhalmazból is töröltük.

**1. táblázat.** A felosztás.

| Halmaz | Mondat | Cikk | Szakmai arány |
|---|---:|---:|---:|
| Tanító (train) | 10 370 | 527 | 0,50 |
| Validációs (val, a train 12%-a cikkenként) | 1 446 | 72 | 0,50 |
| Teszt | 3 048 | 150 | 0,50 |

A klasszikus modellek a train + val halmazon (11 816 mondat) tanulnak, a mélytanulásos modellek a train halmazon, és a val halmazon figyelik a korai leállítást, illetve itt választjuk ki a hiperparamétereiket. A teszthalmazt minden modellnél csak a végső kiértékeléshez használtuk. Az eredményfájlok a teszthalmaz SHA-256 ujjlenyomatát is tárolják, így az összehasonlító notebook ellenőrzi, hogy minden modellt ugyanazon a halmazon mértünk.

Érdemes megjegyezni, hogy a laikus mondatok átlagosan *hosszabbak* (24,9 vs. 22,6 szó), mert az adaptációk gyakran magyarázatot fűznek a szakkifejezésekhez. A mondathossz tehát önmagában nem jó jelző.

## 4. Módszerek

### 4.1 Klasszikus modellek

TF-IDF jellemzők (unigramok és bigramok, legfeljebb 15 000 jellemző, angol stopszó-szűrés) felett négy osztályozót tanítottunk: multinomiális naiv Bayes (α = 1), logisztikus regresszió (C = 1), lineáris kernelű SVM (C = 1, Platt-féle valószínűségbecsléssel) és random forest (100 fa). A modellek teljes pipeline-ként (vektorizáló + osztályozó) a webes alkalmazásban is futnak.

### 4.2 Mélytanulásos modellek

Közös előfeldolgozás: egyetlen Keras-tokenizer, csak a tanítóhalmazon illesztve (`num_words = 20 000`, `<OOV>` token; a tényleges szókincs 11 893 szó), a mondatok hossza a tanítóhalmaz 95. percentilisére (48 token) vágva/kitöltve. Mind a négy modell 100 dimenziós, véletlenül inicializált, tanított embeddinggel kezdődik, és egy szigmoid kimeneti neuronnal végződik:

| # | Modell | Architektúra (referencia-beállítás) | Paraméter |
|---|---|---|---:|
| 1 | Embedding + GAP | `Embedding(mask) → GlobalAveragePooling1D → Dense(64, ReLU) → Dropout(0,3) → Dense(1)` | 1 195 929 |
| 2 | Conv1D | `Embedding → Conv1D(128, k = 7, ReLU) → GlobalMaxPooling1D → Dropout(0,3) → Dense(1)` | 1 279 257 |
| 3 | BiLSTM | `Embedding(mask) → Bidirectional(LSTM(32)) → Dropout(0,3) → Dense(1)` | 1 223 513 |
| 4 | BiGRU | `Embedding(mask) → Bidirectional(GRU(128)) → Dropout(0,3) → Dense(1)` | 1 366 297 |

A referencia-beállításokat a csapattagok a saját architektúrájukon, a validációs halmazon, 3 seed átlagával választották ki (maszkolás, Dropout-arány, egységszám, kernelméret).

**Tanítás.** Adam (η = 10⁻³), bináris kereszt-entrópia, batch = 64, legfeljebb 30 epoch, korai leállítás a validációs veszteségen (`patience = 3`, a legjobb súlyok visszaállításával).

### 4.3 A túltanulás csökkentése

A referencia-modellek paramétereinek 87–99%-a az embedding rétegben van (11 894 × 100 = 1 189 400 paraméter), miközben a tanítóhalmaz 10 370 mondat. Ezért az embedding szintjén ható technikákat is vizsgáltuk:

- **SpatialDropout1D** (p = 0,3): az embedding-vektorok teljes dimenzióit (csatornáit) ejti ki a mondat összes pozícióján.
- **Word dropout** (p = 0,2): tanítás közben a tokenek *p* hányadát véletlenszerűen `<OOV>`-ra cseréljük (saját Keras-réteg). Így a modell nem támaszkodhat egyetlen árulkodó szóra.
- **Szókincs szűkítése** (5000 leggyakoribb szó, a többi `<OOV>`): a ritka szavak, amelyek embeddingje a címkét a legkönnyebben memorizálja, közös vektort kapnak, és az embedding mátrix ~58%-kal kisebb lesz.

Egy előzetes próbában (baseline, 2 seed) további technikákat is kipróbáltunk: embedding-L2 (10⁻⁵, 10⁻⁴), AdamW (súlycsökkentés 0,05 és 0,3), 32 dimenziós embedding, label smoothing (0,1), valamint kisebb tanulási rátát (3·10⁻⁴) ReduceLROnPlateau-val. Ezek legfeljebb ~0,8 pp-et javítottak, az L2 pedig 10⁻⁴-nél ~1 pp-et rontott, ezért a fő kísérletből kihagytuk őket.

**Ablációs protokoll.** A három technikát külön-külön adtuk hozzá a referencia-beállításhoz, mind a négy architektúrán, és a validációs pontosságot vetettük össze a referenciáéval (seed 42). Ezután a hármat együtt alkalmaztuk (*kombinált regularizáció*), és ezt a beállítást értékeltük egyszer a teszthalmazon.

### 4.4 Hiperparaméter-keresés

A baseline-modellen Optuna TPE-mintavételezővel (3 véletlen indító próba, összesen 6 próba, `seed = 42`) kerestünk a következő térben: tanulási ráta 3·10⁻⁴ … 3·10⁻³ (log), embedding-dimenzió {32, 64, 100}, szókincs {2000, 5000, 10 000}, word dropout, SpatialDropout1D és Dropout 0 … 0,5. A célfüggvény a validációs pontosság volt. A keresés bemutató jellegű; egy teljesebb változat (több próba, mind a négy architektúra, a legjobb próbák több seeddel való újraértékelése) a további munka része.

**Környezet.** Python 3.14, TensorFlow/Keras 2.22 (CPU), scikit-learn 1.9, Optuna 5.1. A kód és a notebookok: [repó URL].

## 5. Eredmények

### 5.1 Klasszikus és referencia mélytanulásos modellek

**3. táblázat.** Teszteredmények (3048 mondat, 150 cikk).

| Modell | Típus | Accuracy | F1 |
|---|---|---:|---:|
| Lineáris SVM | TF-IDF | 81,43% | 81,85% |
| Logisztikus regresszió | TF-IDF | 81,33% | 81,75% |
| Naiv Bayes | TF-IDF | 81,10% | 81,37% |
| Embedding + GAP | DL | 80,71% | 80,44% |
| Conv1D | DL | 78,31% | 79,40% |
| BiLSTM | DL | 77,00% | 75,45% |
| BiGRU | DL | 76,74% | 75,24% |
| Random forest | TF-IDF | 75,95% | 74,66% |

A három lineáris klasszikus modell gyakorlatilag azonos szinten teljesít, és megelőzi az összes mélytanulásos modellt. Regularizáció nélkül a legjobb DL modell a legegyszerűbb, a szórendet figyelmen kívül hagyó átlagoló modell, a szórendet is kezelő rekurrens modellek 3–4 százalékponttal gyengébbek nála. A seed-érzékenység sem elhanyagolható: a GAP-modell 3 seed átlaga a teszten 79,64 ± 1,00%, a BiLSTM-é 77,56 ± 0,49%.

### 5.2 A túltanulás diagnózisa

**4. táblázat.** A referencia-modellek tanulási görbéi (`results/*.json`).

| Modell | Paraméter (embedding aránya) | Legjobb epoch | Train acc (legjobb → utolsó) | Val acc (legjobb → utolsó) | Val loss (legjobb → utolsó) |
|---|---:|---:|---|---|---|
| Embedding + GAP | 1 195 929 (99%) | 2 | 0,849 → 0,938 | 0,815 → 0,803 | 0,413 → 0,532 |
| Conv1D | 1 279 257 (93%) | 1 | 0,683 → 0,938 | 0,792 → 0,706 | 0,439 → 1,237 |
| BiLSTM | 1 223 513 (97%) | 1 | 0,728 → 0,924 | 0,793 → 0,728 | 0,444 → 0,932 |
| BiGRU | 1 366 297 (87%) | 1 | 0,722 → 0,939 | 0,789 → 0,746 | 0,450 → 1,038 |

A legjobb validációs veszteség a GAP-modellnél a 2., a másik háromnál már az 1. epochnál van. Utána a tanítási pontosság 92–94%-ra nő, a validációs veszteség viszont meredeken emelkedik (Conv1D-nél három epoch alatt a háromszorosára). A paraméterek 87–99%-a az embeddingben van. A baseline-kísérletben a Dense utáni Dropout aránya (0–0,5) nem változtatott érdemben a validációs pontosságon. Mindez arra utal, hogy a túltanulás az embeddingben, a ritka szavak vektoraiban történik.

### 5.3 Ablációs vizsgálat

**5. táblázat.** Validációs pontosság (seed 42); zárójelben az eltérés a referenciától, százalékpontban.

| Modell | Referencia | SpatialDropout1D 0,3 | Word dropout 0,2 | Szókincs 5000 |
|---|---:|---:|---:|---:|
| Embedding + GAP | 80,57% | 80,15% (−0,4) | 82,50% (+1,9) | 81,67% (+1,1) |
| Conv1D | 79,46% | 80,43% (+1,0) | 81,88% (+2,4) | 81,47% (+2,0) |
| BiLSTM | 79,05% | 80,08% (+1,0) | **83,20% (+4,2)** | 81,95% (+2,9) |
| BiGRU | 78,63% | 80,22% (+1,6) | 81,05% (+2,4) | 82,16% (+3,5) |

![1. ábra. Az egyes regularizációs technikák hatása a referenciához képest (validációs halmaz).](abrak/ablacio_heatmap.png)

A **word dropout** három architektúrán a leghatékonyabb technika volt, a BiLSTM-en +4,2 pp-tel. A **szókincs szűkítése** mind a négy modellen javított, a BiGRU-n ez adta a legnagyobb nyereséget (+3,5 pp). A **SpatialDropout1D** hatása kisebb: a GAP-modellen nem javított, a többin 1–1,6 pp-tel. A két legjobb technika közös vonása, hogy a *bemeneti szavak* szintjén akadályozza meg, hogy a modell egyes ritka szavakhoz kösse a címkét. Ez összhangban van a diagnózissal, amely szerint a túltanulás az embeddingben történik.

### 5.4 Kombinált regularizáció a teszthalmazon

**6. táblázat.** Teszteredmények: referencia vs. kombinált regularizáció (word dropout 0,2 + SpatialDropout1D 0,3 + szókincs 5000).

| Modell | Referencia acc | Regularizált acc | Regularizált F1 | Δ acc | Legjobb epoch (ref → reg.) | Paraméter (reg.) |
|---|---:|---:|---:|---:|---|---:|
| Embedding + GAP | 80,71% | 81,86% | 81,22% | +1,2 pp | 2 → 3 | 506 529 |
| Conv1D | 78,31% | 80,48% | 80,43% | +2,2 pp | 1 → 3 | 589 857 |
| BiLSTM | 77,00% | 81,99% | 81,41% | +5,0 pp | 1 → 3 | 534 113 |
| BiGRU | 76,74% | **82,97%** | **82,68%** | +6,2 pp | 1 → 6 | 676 897 |
| *Lineáris SVM (TF-IDF)* | *81,43%* | | *81,85%* | | | |

![2. ábra. Teszt-pontosság a referencia- és a regularizált modellekkel; szaggatott vonal: a legjobb klasszikus modell.](abrak/teszt_osszehasonlitas.png)

A regularizáció mind a négy modellen javított, a rekurrens modelleken a legtöbbet (+5,0 és +6,2 pp). A legjobb validációs epoch 1–2 helyett 3–6 lett, tehát a modellek több epochon át tanulnak általánosítható mintázatot, mielőtt túltanulnának. A paraméterszám közben a szókincs szűkítése miatt a felére csökkent. A rangsor megfordult: a regularizált BiGRU, BiLSTM és GAP-modell megelőzi a klasszikus lineáris modelleket, a Conv1D pedig közel került hozzájuk.

### 5.5 Hiperparaméter-keresés

A 6 próbás Optuna-keresés legjobb beállítása (embedding-dimenzió 32, szókincs 10 000, word dropout 0,34, SpatialDropout 0,02, Dropout 0,17, η = 1,3·10⁻³) 82,23%-os validációs pontosságot ért el a baseline-on. Ez a kézi word dropout-kísérlet (82,50%) szintje. Mind a hat próbában a 32 dimenziós embedding és a nem nulla word dropout szerepelt a jobbak között, a 2000 szavas szókincs pedig a leggyengébb próbában (78,77%). Ez megerősíti, hogy ennél a feladatnál a regularizáció és az embedding kapacitása a meghatározó hiperparaméter.

## 6. Megvitatás

- **Miért voltak erősek a lineáris modellek, és miért előzték meg őket mégis a regularizált hálók?** A feladatot nagyrészt a szóhasználat dönti el (szakkifejezések, rövidítések kontra köznyelvi körülírás), amit a TF-IDF unigram/bigram jellemzők közvetlenül megragadnak. A regularizálatlan hálók ugyanezt a jelet a ritka szavak embeddingjeibe memorizálták, és már az első epoch után túltanultak. Ha a word dropout és a kisebb szókincs ezt megakadályozza, a hálóknak általánosabb mintázatokat kell tanulniuk (szócsaládok, kontextus). Ebben a rekurrens modellek, amelyek a szórendet is látják, nyertek a legtöbbet.
- **Adatmennyiség.** ~10 000 tanítómondat kevés egy ~1,2 millió paraméteres, véletlenül inicializált embeddinghez. A kapacitás csökkentése (szókincs) és a bemeneti zaj (word dropout) ezért hatékonyabb volt, mint a Dense réteg utáni Dropout.
- **Korlátok:** minden DL-eredmény egyetlen futás (seed 42); a seed-szórás a korábbi mérések szerint ±0,5–1 pp, ezért a 2 pp alatti különbségek (pl. GAP vs. SVM) nem tekinthetők szignifikánsnak, a BiGRU és a BiLSTM +5–6 pp-es javulása viszont ennél jóval nagyobb. Egyetlen cikkenkénti felosztást használtunk, és a validációs halmaz kicsi (1446 mondat). A technikák értékeit nem hangoltuk architektúránként. Előtanított embeddinget és transzformer-modellt nem vizsgáltunk. A címke a forrást jelöli (eredeti vagy adaptált), nem egy emberi olvashatósági ítéletet.

## 7. Összegzés és további munka

Angol orvosi mondatok szakmai/laikus osztályozásán összehasonlítottunk négy klasszikus és négy mélytanulásos modellt. Regularizálatlanul a mélytanulásos modellek erősen túltanultak, és elmaradtak a TF-IDF-alapú lineáris modellektől. A túltanulás az embedding rétegben koncentrálódott. Az ennek megfelelően választott technikák, a word dropout és a szókincs szűkítése (SpatialDropouttal kiegészítve), 1,2–6,2 pp-tel javították a teszt-pontosságot. A legjobb modell, a regularizált BiGRU 82,97%-ot ért el, a legjobb klasszikus modell 81,43%-ot.

További irányok: az eredmények megerősítése több seeddel és cikkenkénti keresztvalidációval; teljesebb hiperparaméter-keresés mind a négy architektúrán; előtanított szóvektorok (GloVe, BioWordVec); orvosi transzformer-modellek (BioBERT, PubMedBERT) finomhangolása; a hibásan osztályozott mondatok kvalitatív elemzése; a klasszikus és DL modellek együttese.

## Hivatkozások

- Akiba, T., Sano, S., Yanase, T., Ohta, T., & Koyama, M. (2019). Optuna: A next-generation hyperparameter optimization framework. *Proceedings of the 25th ACM SIGKDD International Conference on Knowledge Discovery & Data Mining*, 2623–2631.
- Attal, K., Ondov, B., & Demner-Fushman, D. (2023). A dataset for plain language adaptation of biomedical abstracts. *Scientific Data, 10*, 8.
- Bergstra, J., Bardenet, R., Bengio, Y., & Kégl, B. (2011). Algorithms for hyper-parameter optimization. *Advances in Neural Information Processing Systems 24*.
- Bergstra, J., & Bengio, Y. (2012). Random search for hyper-parameter optimization. *Journal of Machine Learning Research, 13*, 281–305.
- Cawley, G. C., & Talbot, N. L. C. (2010). On over-fitting in model selection and subsequent selection bias in performance evaluation. *Journal of Machine Learning Research, 11*, 2079–2107.
- Cho, K., van Merriënboer, B., Gulcehre, C., Bahdanau, D., Bougares, F., Schwenk, H., & Bengio, Y. (2014). Learning phrase representations using RNN encoder–decoder for statistical machine translation. *Proceedings of EMNLP 2014*, 1724–1734.
- Devaraj, A., Marshall, I. J., Wallace, B. C., & Li, J. J. (2021). Paragraph-level simplification of medical texts. *Proceedings of NAACL-HLT 2021*, 4972–4984.
- Gal, Y., & Ghahramani, Z. (2016). A theoretically grounded application of dropout in recurrent neural networks. *Advances in Neural Information Processing Systems 29*.
- Goodfellow, I., Bengio, Y., & Courville, A. (2016). *Deep Learning*. MIT Press.
- Gu, Y., Tinn, R., Cheng, H., Lucas, M., Usuyama, N., Liu, X., Naumann, T., Gao, J., & Poon, H. (2021). Domain-specific language model pretraining for biomedical natural language processing. *ACM Transactions on Computing for Healthcare, 3*(1), 1–23.
- Hochreiter, S., & Schmidhuber, J. (1997). Long short-term memory. *Neural Computation, 9*(8), 1735–1780.
- Hutter, F., Hoos, H., & Leyton-Brown, K. (2014). An efficient approach for assessing hyperparameter importance. *Proceedings of the 31st International Conference on Machine Learning*, 754–762.
- Iyyer, M., Manjunatha, V., Boyd-Graber, J., & Daumé III, H. (2015). Deep unordered composition rivals syntactic methods for text classification. *Proceedings of ACL-IJCNLP 2015*, 1681–1691.
- Joachims, T. (1998). Text categorization with support vector machines: Learning with many relevant features. *Proceedings of ECML-98*, 137–142.
- Kim, Y. (2014). Convolutional neural networks for sentence classification. *Proceedings of EMNLP 2014*, 1746–1751.
- Kincaid, J. P., Fishburne, R. P., Rogers, R. L., & Chissom, B. S. (1975). *Derivation of new readability formulas for Navy enlisted personnel* (Research Branch Report 8-75). Naval Technical Training Command.
- Krogh, A., & Hertz, J. A. (1992). A simple weight decay can improve generalization. *Advances in Neural Information Processing Systems 4*, 950–957.
- Lee, J., Yoon, W., Kim, S., Kim, D., Kim, S., So, C. H., & Kang, J. (2020). BioBERT: A pre-trained biomedical language representation model for biomedical text mining. *Bioinformatics, 36*(4), 1234–1240.
- Loshchilov, I., & Hutter, F. (2019). Decoupled weight decay regularization. *International Conference on Learning Representations (ICLR)*.
- Merity, S., Keskar, N. S., & Socher, R. (2018). Regularizing and optimizing LSTM language models. *International Conference on Learning Representations (ICLR)*.
- Müller, R., Kornblith, S., & Hinton, G. (2019). When does label smoothing help? *Advances in Neural Information Processing Systems 32*.
- Pennington, J., Socher, R., & Manning, C. D. (2014). GloVe: Global vectors for word representation. *Proceedings of EMNLP 2014*, 1532–1543.
- Prechelt, L. (1998). Early stopping – but when? In G. B. Orr & K.-R. Müller (Eds.), *Neural Networks: Tricks of the Trade* (LNCS 1524, pp. 55–69). Springer.
- Schuster, M., & Paliwal, K. K. (1997). Bidirectional recurrent neural networks. *IEEE Transactions on Signal Processing, 45*(11), 2673–2681.
- Smith, L. N. (2018). A disciplined approach to neural network hyper-parameters: Part 1 – learning rate, batch size, momentum, and weight decay. *arXiv:1803.09820*.
- Srivastava, N., Hinton, G., Krizhevsky, A., Sutskever, I., & Salakhutdinov, R. (2014). Dropout: A simple way to prevent neural networks from overfitting. *Journal of Machine Learning Research, 15*, 1929–1958.
- Szegedy, C., Vanhoucke, V., Ioffe, S., Shlens, J., & Wojna, Z. (2016). Rethinking the Inception architecture for computer vision. *Proceedings of CVPR 2016*, 2818–2826.
- Tompson, J., Goroshin, R., Jain, A., LeCun, Y., & Bregler, C. (2015). Efficient object localization using convolutional networks. *Proceedings of CVPR 2015*, 648–656.
- Wang, S., & Manning, C. D. (2012). Baselines and bigrams: Simple, good sentiment and topic classification. *Proceedings of ACL 2012*, 90–94.
- Zhang, C., Bengio, S., Hardt, M., Recht, B., & Vinyals, O. (2017). Understanding deep learning requires rethinking generalization. *International Conference on Learning Representations (ICLR)*.
