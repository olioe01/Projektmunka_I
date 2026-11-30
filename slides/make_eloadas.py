"""8 perces projektbemutató a NIK-sablonnal: slides/eloadas_8perc.pptx

Futtatás a repó gyökeréből (python-pptx kell hozzá):
    .venv/bin/python -m pip install python-pptx
    .venv/bin/python slides/make_eloadas.py

Sablon: slides/NIK_prezentacio_sablon_2025.pptx (4:3).
Adatok: results/*.json, models/training_report.json, hpo/ablacio.csv.
A beszédszöveg a diák jegyzeteiben és a slides/eloadas_szovegkonyv.md fájlban van.
"""
import csv
import json
from pathlib import Path

from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_LEGEND_POSITION, XL_MARKER_STYLE
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = ROOT / "slides" / "NIK_prezentacio_sablon_2025.pptx"
OUT = ROOT / "slides" / "eloadas_8perc.pptx"

# --- adatok ---------------------------------------------------------------
R = {k: json.loads((ROOT / "results" / f"{k}.json").read_text(encoding="utf-8"))
     for k in ["baseline", "cnn", "bilstm", "bigru",
               "baseline_tuned", "cnn_tuned", "bilstm_tuned", "bigru_tuned"]}
REPORT = json.loads((ROOT / "models" / "training_report.json").read_text(encoding="utf-8"))
CLASSIC = {m["name"]: m["metrics"]["accuracy"] for m in REPORT["models"]}
with open(ROOT / "hpo" / "ablacio.csv", encoding="utf-8") as f:
    ABL = {(r["arch"], r["technika"]): float(r["Δ val_acc"]) for r in csv.DictReader(f)}

DL = [("baseline", "Embedding + GAP"), ("cnn", "Conv1D"), ("bilstm", "BiLSTM"), ("bigru", "BiGRU")]

# --- stílus ---------------------------------------------------------------
NAVY = RGBColor(0x1D, 0x29, 0x4D)    # a sablon színe
CORAL = RGBColor(0xE4, 0x57, 0x2E)   # kiemelés
MUTED = RGBColor(0xA8, 0xB3, 0xCB)   # másodlagos oszlopok
TINT = RGBColor(0xEC, 0xEF, 0xF6)    # kártyák háttere
GRAY = RGBColor(0x5A, 0x63, 0x78)    # másodlagos szöveg
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
FONT = "Open Sans"                   # a sablon betűtípusa

L, CW = 0.5, 9.0                     # bal margó, tartalomszélesség (4:3, 10" széles)


def hu(x, d=1):
    return f"{x:.{d}f}".replace(".", ",")


def pct(x, d=2):
    return hu(100 * x, d) + "%"


def text(slide, x, y, w, h, paras, size=16, color=NAVY, bold=False, align=PP_ALIGN.LEFT,
         anchor=MSO_ANCHOR.TOP, name=None, space=0):
    """paras: str vagy bekezdések listája; egy bekezdés str vagy [(szöveg, {opciók}), ...]."""
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    if name:
        tb.name = name
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    for i, para in enumerate(paras if isinstance(paras, list) else [paras]):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_after = Pt(space)
        for t, o in ([(para, {})] if isinstance(para, str) else para):
            r = p.add_run()
            r.text = t
            r.font.name = FONT
            r.font.size = Pt(o.get("size", size))
            r.font.bold = o.get("bold", bold)
            r.font.italic = o.get("italic", False)
            r.font.color.rgb = o.get("color", color)
    return tb


def box(slide, x, y, w, h, fill=TINT, shape=MSO_SHAPE.ROUNDED_RECTANGLE, name=None):
    s = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    s.fill.solid()
    s.fill.fore_color.rgb = fill
    s.line.fill.background()
    s.shadow.inherit = False
    if shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = 0.08
    if name:
        s.name = name
    return s


def badge(slide, x, y, label, d=0.45, fill=NAVY, color=WHITE, size=16):
    c = box(slide, x, y, d, d, fill=fill, shape=MSO_SHAPE.OVAL)
    tf = c.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    r = p.add_run()
    r.text = label
    r.font.name, r.font.size, r.font.bold, r.font.color.rgb = FONT, Pt(size), True, color
    return c


def stat(slide, x, y, w, big, small, color=NAVY, big_size=40, small_size=14):
    text(slide, x, y, w, 0.75, big, size=big_size, bold=True, color=color)
    text(slide, x, y + 0.8, w, 0.8, small, size=small_size, color=GRAY)


def style_chart(chart, size=12):
    chart.font.name = FONT
    chart.font.size = Pt(size)
    chart.font.color.rgb = NAVY


# --- sablon előkészítése -----------------------------------------------------
prs = Presentation(TEMPLATE)
for sld in list(prs.slides._sldIdLst):          # a sablon 3 üres mintadiája ki
    prs.part.drop_rel(sld.rId)
    prs.slides._sldIdLst.remove(sld)

M = prs.slide_masters[0].slide_layouts
LAY_TITLE, LAY_CONTENT, LAY_END = M[0], M[8], M[37]


def content_slide(title, notes):
    s = prs.slides.add_slide(LAY_CONTENT)
    for ph in list(s.placeholders):
        if ph.placeholder_format.idx == 0:
            ph.text_frame.text = title
            for r in ph.text_frame.paragraphs[0].runs:
                r.font.size = Pt(26)
                r.font.bold = True
        else:
            ph._element.getparent().remove(ph._element)
    s.notes_slide.notes_text_frame.text = notes
    return s


def load_notes():
    """A szövegkönyv '### N. dia: …' szakaszai → {"N": "Előadó (idő)\\n\\nszöveg"}."""
    notes, speaker, cur = {}, "", None
    for line in (ROOT / "slides" / "eloadas_szovegkonyv.md").read_text(encoding="utf-8").splitlines():
        if line.startswith("## ") and line[3:4].isdigit():
            speaker, cur = line[3:].strip(), None
        elif line.startswith("## "):
            speaker, cur = "", None
        elif line.startswith("### "):
            cur = line[4:].split(".", 1)[0]
            notes[cur] = [f"Előadó: {speaker}", ""]
        elif cur and line.strip():
            notes[cur].append(line.replace("**", ""))
    return {k: "\n".join(v) for k, v in notes.items()}


NOTES = load_notes()

# --- 1. Címdia ---------------------------------------------------------------
s = prs.slides.add_slide(LAY_TITLE)
for ph in list(s.placeholders):
    idx = ph.placeholder_format.idx
    if idx == 0:
        ph.text_frame.text = "Szakmai vagy laikus? Orvosi mondatok osztályozása klasszikus és mélytanulásos modellekkel"
    elif idx == 13:
        ph.text_frame.text = "Projektmunka I – MedPlain\vOlivér · András · Barni · Attila"
    else:
        ph._element.getparent().remove(ph._element)
s.notes_slide.notes_text_frame.text = NOTES["1"]

# --- 2. A feladat ------------------------------------------------------------
s = content_slide("A feladat: ugyanaz a tartalom, kétféle stílus", NOTES["2"])
for i, (lab, fill, fg, runs) in enumerate([
    ("SZAKMAI (1) – PubMed-absztrakt", NAVY, WHITE,
     [("Two days after starting these feeds, he developed ", {}),
      ("respiratory arrest requiring intubation", {"bold": True, "color": RGBColor(0xFF, 0xB4, 0x9C)}), (".", {})]),
    ("LAIKUS (0) – kézzel írt átirat", TINT, NAVY,
     [("Two days after starting these feeds, he ", {}),
      ("stopped breathing and needed a tube inserted in his throat to help him breathe", {"bold": True, "color": CORAL}),
      (".", {})]),
]):
    x = L + i * 4.65
    box(s, x, 1.85, 4.35, 2.3, fill=fill, name=f"Példa {i + 1}")
    text(s, x + 0.25, 2.05, 3.85, 0.35, lab, size=12, bold=True, color=fg)
    text(s, x + 0.25, 2.5, 3.85, 2.0, [runs], size=16, color=fg)
for i, (head, body) in enumerate([
    ("Bináris osztályozás", "egy angol orvosi mondatról: szakmai vagy laikus?"),
    ("A tartalom azonos", "csak a szóhasználat és a stílus különbözik"),
    ("Felhasználás", "egyszerűsítő rendszerek értékelése, szövegek előszűrése"),
]):
    x = L + i * 3.05
    badge(s, x, 4.75, str(i + 1))
    text(s, x + 0.6, 4.73, 2.3, 0.4, head, size=15, bold=True)
    text(s, x + 0.6, 5.15, 2.3, 1.2, body, size=13, color=GRAY)

# --- 3. Adat és kiértékelési keret ---------------------------------------
s = content_slide("Adat és egységes kiértékelési keret", NOTES["3"])
for i, (big, small) in enumerate([
    ("14 864", "mondat (7432 tisztított mondatpár)"),
    ("749", "PubMed-cikk, 75 orvosi kérdés"),
    ("50 / 50", "kiegyensúlyozott osztályok"),
]):
    stat(s, L + i * 3.05, 1.8, 2.8, big, small)
text(s, L, 3.55, CW, 0.35, "Cikkenkénti felosztás (GroupShuffleSplit)", size=13, bold=True, color=GRAY)
parts = [("Tanító", 10370, NAVY, WHITE), ("Valid.", 1446, MUTED, NAVY), ("Teszt", 3048, CORAL, WHITE)]
tot, x = sum(p[1] for p in parts), L
for lab, n, fill, fg in parts:
    w = CW * n / tot
    box(s, x, 3.95, w - 0.04, 0.8, fill=fill, shape=MSO_SHAPE.RECTANGLE, name=f"Felosztás {lab}")
    text(s, x + 0.12, 3.95, w - 0.2, 0.8, [lab, f"{n:,}".replace(",", "\u00a0") + " mondat" * (n > 2000)],
         size=13, bold=True, color=fg, anchor=MSO_ANCHOR.MIDDLE)
    x += w
for i, (head, body) in enumerate([
    ("Nincs adatszivárgás", "egy cikk mondatai és átiratai egy halmazban"),
    ("Közös előfeldolgozás", "egy tokenizer, csak a tanítóhalmazon illesztve"),
    ("Azonos teszthalmaz", "SHA-256 ujjlenyomat minden eredményfájlban"),
]):
    x = L + i * 3.05
    badge(s, x, 5.2, "✓", size=15)
    text(s, x + 0.6, 5.18, 2.3, 0.4, head, size=15, bold=True)
    text(s, x + 0.6, 5.6, 2.3, 1.2, body, size=13, color=GRAY)

# --- 4. Modellek -------------------------------------------------------------
s = content_slide("Nyolc modell, azonos feltételek mellett", NOTES["4"])
box(s, L, 1.85, 3.6, 4.1, fill=TINT, name="Klasszikus kártya")
text(s, L + 0.3, 2.05, 3.0, 0.4, "Klasszikus", size=18, bold=True)
text(s, L + 0.3, 2.5, 3.0, 0.6, "TF-IDF (1–2-gramok, 15 000 jellemző)", size=12, color=GRAY)
text(s, L + 0.3, 3.15, 3.0, 2.6,
     ["Naiv Bayes", "Logisztikus regresszió", "Lineáris SVM", "Random forest"], size=15, space=10)
box(s, 4.3, 1.85, 5.2, 4.1, fill=NAVY, name="DL kártya")
text(s, 4.6, 2.05, 4.6, 0.4, "Mélytanulás", size=18, bold=True, color=WHITE)
text(s, 4.6, 2.5, 4.6, 0.6, "Embedding (100 dim.) → … → szigmoid", size=12, color=MUTED)
for i, (name, what) in enumerate([
    ("Embedding + GAP", "szóvektorok átlaga, szórend nélkül"),
    ("Conv1D", "n-gram-szűrők (k = 7) + max-pooling"),
    ("BiLSTM", "kétirányú rekurrens háló (32 egység)"),
    ("BiGRU", "kétirányú rekurrens háló (128 egység)"),
]):
    y = 3.15 + i * 0.68
    text(s, 4.6, y, 1.75, 0.6, name, size=14, bold=True, color=WHITE)
    text(s, 6.4, y, 2.85, 0.6, what, size=12, color=WHITE)
text(s, L, 6.2, CW, 0.5,
     "Adam · batch 64 · korai leállítás a validációs veszteségen · hiperparaméterek a validáción, 3 seed",
     size=12, color=GRAY, align=PP_ALIGN.CENTER)

# --- 5. Kiinduló eredmények ----------------------------------------------
s = content_slide("Kiindulás: a lineáris modellek nyertek", NOTES["5"])
rows = [(n, a, "TF-IDF") for n, a in CLASSIC.items()] + [(lab, R[k]["accuracy"], "DL") for k, lab in DL]
rows.sort(key=lambda r: r[1])
cd = CategoryChartData()
cd.categories = [n.replace("Random Forest", "Random forest") for n, _, _ in rows]
cd.add_series("Teszt-pontosság", [a for _, a, _ in rows])
gf = s.shapes.add_chart(XL_CHART_TYPE.BAR_CLUSTERED, Inches(L), Inches(1.75), Inches(6.0), Inches(4.95), cd)
gf.name = "Kiinduló pontosságok"
ch = gf.chart
style_chart(ch)
ch.has_legend = False
pl = ch.plots[0]
pl.gap_width = 45
pl.has_data_labels = True
dl = pl.data_labels
dl.number_format, dl.number_format_is_linked = '0.0%', False
dl.position = XL_LABEL_POSITION.OUTSIDE_END
dl.font.size, dl.font.name = Pt(12), FONT
for i, (_, _, typ) in enumerate(rows):
    pt = pl.series[0].points[i]
    pt.format.fill.solid()
    pt.format.fill.fore_color.rgb = NAVY if typ == "TF-IDF" else CORAL
va = ch.value_axis
va.minimum_scale, va.maximum_scale = 0.70, 0.84
va.visible = False
va.has_major_gridlines = False
ch.category_axis.format.line.fill.background()
ch.category_axis.tick_labels.font.size = Pt(12)
for i, (lab, col) in enumerate([("TF-IDF (klasszikus)", NAVY), ("Mélytanulás", CORAL)]):
    box(s, 6.85, 2.0 + i * 0.45, 0.25, 0.25, fill=col, shape=MSO_SHAPE.RECTANGLE)
    text(s, 7.2, 1.96 + i * 0.45, 2.3, 0.35, lab, size=12)
text(s, 6.85, 3.25, 2.65, 3.2,
     [[("81,1–81,4%", {"bold": True, "size": 22})],
      "a három lineáris modell",
      "",
      [("76,7–80,7%", {"bold": True, "size": 22, "color": CORAL})],
      "a négy mélytanulásos modell regularizálás nélkül"],
     size=13, color=GRAY)

# --- 6. Túltanulás ---------------------------------------------------------
s = content_slide("Diagnózis: túltanulás az embedding rétegben", NOTES["6"])
cd = CategoryChartData()
cd.categories = ["1", "2", "3", "4", "5"]
for k, lab in DL:
    v = R[k]["history"]["val_loss"]
    cd.add_series(lab, v + [None] * (5 - len(v)))
gf = s.shapes.add_chart(XL_CHART_TYPE.LINE_MARKERS, Inches(L), Inches(1.75), Inches(5.4), Inches(4.95), cd)
gf.name = "Validációs veszteség"
ch = gf.chart
style_chart(ch)
ch.has_title = True
ch.chart_title.text_frame.text = "Validációs veszteség epochonként"
for r in ch.chart_title.text_frame.paragraphs[0].runs:
    r.font.size, r.font.bold, r.font.name, r.font.color.rgb = Pt(13), True, FONT, NAVY
ch.has_legend = True
ch.legend.position = XL_LEGEND_POSITION.BOTTOM
ch.legend.include_in_layout = False
ch.legend.font.size = Pt(11)
for ser, col in zip(ch.plots[0].series, [MUTED, GRAY, NAVY, CORAL]):
    ser.format.line.color.rgb = col
    ser.format.line.width = Pt(2.5)
    ser.smooth = False
    ser.marker.style = XL_MARKER_STYLE.CIRCLE
    ser.marker.size = 7
    ser.marker.format.fill.solid()
    ser.marker.format.fill.fore_color.rgb = col
    ser.marker.format.line.color.rgb = col
va = ch.value_axis
va.minimum_scale, va.maximum_scale = 0.3, 1.3
va.major_gridlines.format.line.color.rgb = TINT
va.format.line.fill.background()
va.tick_labels.number_format, va.tick_labels.number_format_is_linked = '0.0', False
ch.category_axis.has_title = True
ch.category_axis.axis_title.text_frame.text = "epoch"
for r in ch.category_axis.axis_title.text_frame.paragraphs[0].runs:
    r.font.size, r.font.bold, r.font.name, r.font.color.rgb = Pt(11), False, FONT, GRAY
stat(s, 6.25, 1.85, 3.25, "1–2. epoch", "után nő a validációs veszteség, közben a tanító-pontosság 92–94%")
stat(s, 6.25, 3.55, 3.25, "87–99%", "a paraméterek az embeddingben (≈\u00a01,2\u00a0M), és csak 10\u00a0370 tanítómondat van")
stat(s, 6.25, 5.25, 3.25, "×3", "a Conv1D validációs vesztesége három epoch alatt", color=CORAL)

# --- 7. Abláció ---------------------------------------------------------------
s = content_slide("Abláció: a bemeneti szavak szintjén kell regularizálni", NOTES["7"])
techs = [("SpatialDropout1D 0,3", "SpatialDropout1D", "teljes embedding-dimenziókat ejt ki"),
         ("Word dropout 0,2", "Word dropout", "a szavak 20%-a ismeretlen tokenné válik"),
         ("Szókincs 5000", "Szókincs 5000", "ritka szavak közös vektort kapnak")]
for i, (_, head, body) in enumerate(techs):
    x = L + i * 3.05
    box(s, x, 1.8, 2.85, 1.3, fill=TINT, name=f"Technika {i + 1}")
    text(s, x + 0.2, 1.92, 2.45, 0.4, head, size=15, bold=True)
    text(s, x + 0.2, 2.35, 2.45, 0.7, body, size=12, color=GRAY)
tbl_shape = s.shapes.add_table(5, 4, Inches(L), Inches(3.4), Inches(CW), Inches(2.6))
tbl_shape.name = "Ablációs táblázat"
tbl = tbl_shape.table
tbl.first_row = True
widths = [2.4, 2.2, 2.2, 2.2]
for j, w in enumerate(widths):
    tbl.columns[j].width = Inches(w)


def cell(c, t, fill, fg, bold=False, align=PP_ALIGN.CENTER):
    c.fill.solid()
    c.fill.fore_color.rgb = fill
    c.vertical_anchor = MSO_ANCHOR.MIDDLE
    c.margin_left = c.margin_right = Inches(0.12)
    tf = c.text_frame
    tf.text = ""
    p = tf.paragraphs[0]
    p.alignment = align
    r = p.add_run()
    r.text = t
    r.font.name, r.font.size, r.font.bold, r.font.color.rgb = FONT, Pt(14), bold, fg


def heat(d):
    """Δ (pp) → háttérszín: fehértől a sablon kékjéig; negatív: halvány korall."""
    if d < 0:
        return RGBColor(0xF8, 0xDD, 0xD3), NAVY
    t = min(d / 4.2, 1.0)
    lo, hi = (0xEC, 0xEF, 0xF6), (0x1D, 0x29, 0x4D)
    rgb = RGBColor(*[round(a + (b - a) * t) for a, b in zip(lo, hi)])
    return rgb, (WHITE if t > 0.45 else NAVY)


cell(tbl.cell(0, 0), "Δ validációs pontosság", NAVY, WHITE, True, PP_ALIGN.LEFT)
for j, (_, head, _) in enumerate(techs):
    cell(tbl.cell(0, j + 1), head, NAVY, WHITE, True)
for i, (k, lab) in enumerate(DL):
    cell(tbl.cell(i + 1, 0), lab, WHITE, NAVY, True, PP_ALIGN.LEFT)
    for j, (key, _, _) in enumerate(techs):
        d = 100 * ABL[(k, key)]
        bg, fg = heat(d)
        cell(tbl.cell(i + 1, j + 1), ("+" if d >= 0 else "−") + hu(abs(d)) + " pp", bg, fg, d >= 3.0)
for r in tbl.rows:
    r.height = Inches(0.52)
text(s, L, 6.25, CW, 0.45, "Validációs halmaz, seed 42; az eltérés a referencia-beállításhoz képest, százalékpontban.",
     size=11, color=GRAY)

# --- 8. Regularizált eredmények ---------------------------------------------
s = content_slide("Regularizálva a mélytanulás került előre", NOTES["8"])
cd = CategoryChartData()
cd.categories = [lab.replace("Embedding + ", "") for _, lab in DL]
cd.add_series("Referencia", [R[k]["accuracy"] for k, _ in DL])
cd.add_series("Regularizált", [R[k + "_tuned"]["accuracy"] for k, _ in DL])
gf = s.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(L), Inches(1.75), Inches(5.7), Inches(4.95), cd)
gf.name = "Referencia vs regularizált"
ch = gf.chart
style_chart(ch)
ch.has_legend = True
ch.legend.position = XL_LEGEND_POSITION.TOP
ch.legend.include_in_layout = False
ch.legend.font.size = Pt(12)
pl = ch.plots[0]
pl.gap_width, pl.overlap = 60, -10
pl.has_data_labels = True
dl = pl.data_labels
dl.number_format, dl.number_format_is_linked = '0.0%', False
dl.position = XL_LABEL_POSITION.OUTSIDE_END
dl.font.size, dl.font.name = Pt(11), FONT
for ser, col in zip(pl.series, [MUTED, NAVY]):
    ser.format.fill.solid()
    ser.format.fill.fore_color.rgb = col
best = pl.series[1].points[3]
best.format.fill.solid()
best.format.fill.fore_color.rgb = CORAL
va = ch.value_axis
va.minimum_scale, va.maximum_scale = 0.70, 0.86
va.visible = False
va.has_major_gridlines = False
ch.category_axis.format.line.color.rgb = MUTED
ch.category_axis.tick_labels.font.size = Pt(12)
stat(s, 6.55, 1.85, 2.95, pct(R["bigru_tuned"]["accuracy"]),
     f"regularizált BiGRU – a legjobb klasszikus (lin. SVM) {pct(CLASSIC['Lineáris SVM'])}", color=CORAL)
gains = [100 * (R[k + "_tuned"]["accuracy"] - R[k]["accuracy"]) for k, _ in DL]
stat(s, 6.55, 3.55, 2.95, f"+{hu(min(gains))}…{hu(max(gains))} pp",
     "javulás mind a négy modellen, a rekurrenseken a legtöbb", big_size=28)
stat(s, 6.55, 5.25, 2.95, "½", "annyi paraméter; a legjobb epoch 3–6 (korábban 1–2)")

# --- 9. Összegzés --------------------------------------------------------------
s = content_slide("Összegzés és további munka", NOTES["9"])
for i, (head, body) in enumerate([
    ("Erős klasszikus kiindulópont", "a szóhasználat dönti el a feladatot – ezt a TF-IDF közvetlenül látja"),
    ("A hálók az embeddingben memorizálnak", "kevés adat, ~1,2 M embedding-paraméter → túltanulás 1–2 epoch után"),
    ("Célzott regularizáció", "word dropout + kisebb szókincs + SpatialDropout: BiGRU 82,97% > SVM 81,43%"),
]):
    y = 1.9 + i * 1.5
    badge(s, L, y, str(i + 1), d=0.55, size=18)
    text(s, L + 0.8, y - 0.02, 4.2, 0.45, head, size=16, bold=True)
    text(s, L + 0.8, y + 0.45, 4.2, 0.9, body, size=13, color=GRAY)
box(s, 5.85, 1.85, 3.65, 4.55, fill=NAVY, name="További munka")
text(s, 6.15, 2.05, 3.1, 0.45, "Következő lépések", size=17, bold=True, color=WHITE)
text(s, 6.15, 2.65, 3.1, 3.6,
     ["Több seed, cikkenkénti keresztvalidáció",
      "Optuna-keresés mind a négy architektúrán",
      "Előtanított szóvektorok (GloVe, BioWordVec)",
      "Orvosi transzformerek (BioBERT, PubMedBERT)",
      "Hibaelemzés, klasszikus + DL együttes"],
     size=13, color=WHITE, space=9)
text(s, L, 6.45, 5.0, 0.4, "Egyetlen futás (seed 42); a seed-szórás ±0,5–1 pp.", size=11, color=GRAY)

# --- 10. Záródia -------------------------------------------------------------------
s = prs.slides.add_slide(LAY_END)
for ph in s.placeholders:
    if ph.placeholder_format.idx == 0:
        ph.text_frame.text = "KÖSZÖNJÜK A FIGYELMET!"
s.notes_slide.notes_text_frame.text = NOTES["10"]

prs.save(OUT)
print("Mentve:", OUT.relative_to(ROOT))
