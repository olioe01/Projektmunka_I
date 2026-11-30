# 8 perces előadás – szövegkönyv

Diasor: [`eloadas_8perc.pptx`](eloadas_8perc.pptx) (NIK-sablon, 10 dia). A beszédszöveg a diák jegyzeteiben (Előadói nézet) is benne van.
Újragenerálás: `.venv/bin/python slides/make_eloadas.py` (a jegyzeteket ebből a fájlból veszi).

## Beosztás

| Előadó | Diák | Idő | Téma |
|---|---|---|---|
| **1. Olivér** | 1–3. | 0:00–2:00 | Bevezetés, a feladat, adat és közös kiértékelési keret |
| **2. András** | 4–5. | 2:00–4:00 | A nyolc modell, kiinduló eredmények |
| **3. Barni** | 6–7. | 4:00–6:00 | A túltanulás diagnózisa, ablációs vizsgálat |
| **4. Attila** | 8–10. | 6:00–8:00 | Regularizált eredmények, összegzés, kérdések |

Tempó: kb. 120–130 szó percenként; egy előadóra kb. 250 szó jut. Az alábbi szövegek ehhez vannak méretezve, nem kell szó szerint mondani őket. A **félkövér** részek a kulcsmondatok, ezek maradjanak benne akkor is, ha rövidíteni kell. Átadáskor a következő előadó nevét mondjátok ki.

## 1. Olivér (0:00–2:00)

### 1. dia: Címdia

Jó napot kívánunk! A Projektmunka I keretében a MedPlain projektünket mutatjuk be. Olivér vagyok, és velem van András, Barni és Attila. A kérdésünk egyszerű: **meg tudja-e mondani egy gép egy orvosi mondatról, hogy szakembereknek vagy laikusoknak szól?**

### 2. dia: A feladat

Nézzünk egy példát az adatunkból. Bal oldalon az eredeti mondat egy PubMed-absztraktból: „respiratory arrest requiring intubation”. Jobb oldalon ugyanez laikusoknak: „abbahagyta a légzést, és csövet kellett a torkába vezetni”. **A két mondat tartalma azonos, csak a szóhasználat és a stílus más.** Ezért ez nehezebb, mint egy témaszerinti osztályozás: a modellnek a stílust kell felismernie. A laikus változat ráadásul gyakran hosszabb, mert magyarázatot fűz a szakszóhoz, így a mondathossz önmagában nem jó jelző. Egy ilyen osztályozó hasznos például orvosi szövegegyszerűsítő rendszerek kimenetének értékelésére vagy szövegek előszűrésére.

### 3. dia: Adat és kiértékelési keret

Az adathalmazunk 75 orvosi kérdéshez tartozó, 749 cikk absztraktjait tartalmazza, mondatonként igazított laikus átiratokkal. Tisztítás után 7432 mondatpár maradt, vagyis 14 864 mondat, pontosan fele-fele arányban. A legfontosabb döntésünk a felosztás volt: **cikkenként osztottunk**, így egy absztrakt mondatai és azok átiratai mindig ugyanabba a halmazba kerülnek, és a modell nem láthatja tanításkor a tesztmondat párját. Készítettem egy közös keretet, amelyet mind a nyolc modell használ: egy tokenizer, ugyanaz a validációs és teszthalmaz, és minden eredményfájlba bekerül a teszthalmaz ujjlenyomata. **Így a modellek eredményei közvetlenül összevethetők.** Andrásé a szó.

## 2. András (2:00–4:00)

### 4. dia: Nyolc modell

Köszönöm! Nyolc modellt hasonlítottunk össze azonos feltételek mellett. A bal oldalon a négy klasszikus modell: TF-IDF jellemzőkön, vagyis szavak és szópárok súlyozott gyakoriságán tanul a naiv Bayes, a logisztikus regresszió, a lineáris SVM és a random forest. A jobb oldalon a négy mélytanulásos modell. Mindegyik egy tanított szóbeágyazással kezdődik, ami minden szóhoz egy 100 dimenziós vektort rendel. Utána jön a modellek saját része. A legegyszerűbb, a GAP-modell csak átlagolja a szóvektorokat, a szórendet nem látja. A Conv1D rövid kifejezéseket, n-gramokat keres. A BiLSTM, amit én készítettem, és Attila BiGRU-ja kétirányú rekurrens háló, ezek a mondatot mindkét irányból végigolvassák. **A hiperparamétereket mindenki a validációs halmazon, három seed átlagával választotta ki; a tesztet csak a végén, egyszer használtuk.**

### 5. dia: Kiinduló eredmények

Ez lett az első eredmény a teszthalmazon. Kék színnel a klasszikus, narancssárgával a mélytanulásos modellek. **Meglepő módon a három lineáris modell nyert, 81,1 és 81,4% között.** A mélytanulásos modellek mind alattuk maradtak, és közülük is a legegyszerűbb, a GAP volt a legjobb, 80,7%-kal. A szórendet is figyelő BiLSTM és BiGRU csak 77% körül teljesített. A BiLSTM-nél azt is láttam, hogy a második epoch után már romlott a validációs eredmény. Felmerült a kérdés: miért teljesítenek rosszabbul a bonyolultabb modellek? Erre Barni mutatja meg a választ.

## 3. Barni (4:00–6:00)

### 6. dia: Diagnózis – túltanulás

Köszönöm! A grafikonon a négy háló validációs vesztesége látszik epochonként. **Mind a négy modell a legjobb értékét az első vagy második epochban éri el, utána a veszteség meredeken nő**, a Conv1D-nél három epoch alatt a háromszorosára. Közben a tanítóhalmazon a pontosság 92–94%-ra megy fel. Ez a túltanulás tipikus képe: a modell megtanulja a tanítóadatot, de nem általánosít. Az ok a paraméterek eloszlásában van. **A paraméterek 87–99%-a az embedding rétegben ül**, ez körülbelül 1,2 millió szám, miközben csak 10 370 tanítómondatunk van. A modell így a ritka szavak vektoraiba egyszerűen bele tudja tanulni a címkét. A sima Dropout a Dense réteg után ezen alig segített, ezért az embedding szintjén kellett beavatkozni.

### 7. dia: Abláció

Három ilyen technikát próbáltunk ki, egyenként, mind a négy architektúrán. A SpatialDropout teljes embedding-dimenziókat kapcsol ki. A word dropout tanítás közben a szavak 20%-át ismeretlen tokenre cseréli. A szókincs szűkítésével pedig csak az 5000 leggyakoribb szó kap saját vektort. A táblázat a validációs pontosság változását mutatja, minél sötétebb a cella, annál nagyobb a javulás. **A word dropout és a szókincs szűkítése mindenhol segített, a BiLSTM-en a word dropout +4,1 százalékpontot hozott.** A SpatialDropout hatása kisebb volt. A két legjobb technika közös vonása, hogy a bemeneti szavak szintjén akadályozza meg, hogy a modell egy-egy ritka szóhoz kösse a címkét. Ez megerősíti a diagnózist. Attila mutatja meg, mi történt, amikor a hármat kombináltuk.

## 4. Attila (6:00–8:00)

### 8. dia: Regularizált eredmények

Köszönöm! A három technikát együtt alkalmaztuk, és ezt a beállítást egyszer, a teszthalmazon értékeltük. Világosszürke a referencia, kék a regularizált változat. **Mind a négy modell javult, 1,1 és 6,2 százalékpont között, a legtöbbet a rekurrens modellek.** A BiGRU, ami korábban a leggyengébb volt, 82,97%-kal a legjobb modell lett, és megelőzte a lineáris SVM 81,43%-át is. A modellek közben feleakkorák lettek a kisebb szókincs miatt, és a legjobb epoch az első helyett a harmadik–hatodik lett: tovább tanulnak általánosítható mintákat. Egy kis Optuna-kereséssel is ellenőriztük a baseline-on, hogy a kézzel összerakott beállítás a hangolt szint közelében van. Ott is a kis embedding és a word dropout bizonyult fontosnak.

### 9. dia: Összegzés

Összefoglalva három dolgot tanultunk. Egy: ennél a feladatnál a szóhasználat dönt, ezért a TF-IDF-alapú lineáris modellek nagyon erős kiindulópontot adnak. Kettő: kevés adaton a mélytanulásos modellek az embeddingben memorizálnak, és már egy-két epoch után túltanulnak. Három: **ha a regularizációt erre a hibára szabjuk, a mélytanulásos modellek megelőzik a klasszikusokat.** Fontos korlát, hogy ezek egy-egy futás eredményei, a seed-szórás fél–egy százalékpont, ezért a következő lépés a több seed és a keresztvalidáció. Utána előtanított szóvektorokat és orvosi transzformer-modelleket, például a BioBERT-et szeretnénk kipróbálni.

### 10. dia: Záródia

Köszönjük a figyelmet! Szívesen válaszolunk a kérdésekre.
