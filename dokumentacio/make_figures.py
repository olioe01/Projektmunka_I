"""A dokumentáció ábráinak generálása a results/*.json és models/training_report.json alapján.

Futtatás a repó gyökeréből:  .venv/bin/python dokumentacio/make_figures.py
"""
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(__file__).resolve().parent / "figures"
OUT.mkdir(exist_ok=True)

plt.rcParams.update({"font.size": 8, "font.family": "serif", "axes.spines.top": False,
                     "axes.spines.right": False})

report = json.loads((ROOT / "models" / "training_report.json").read_text(encoding="utf-8"))
classic = [(m["name"], m["metrics"]["accuracy"], m["metrics"]["f1"]) for m in report["models"]]
short = {"Naiv Bayes": "NB", "Logisztikus regresszió": "LogReg", "Lineáris SVM": "SVM",
         "Random Forest": "RF"}
keys = [("baseline", "GAP"), ("bilstm", "BiLSTM"), ("cnn", "CNN"), ("bigru", "BiGRU")]
dl = {k: json.loads((ROOT / "results" / f"{k}.json").read_text(encoding="utf-8")) for k, _ in keys}

# 1. Összehasonlító oszlopdiagram
labels = [short[n] for n, _, _ in classic] + [lbl for _, lbl in keys]
acc = [a for _, a, _ in classic] + [dl[k]["accuracy"] for k, _ in keys]
f1 = [f for _, _, f in classic] + [dl[k]["f1"] for k, _ in keys]
fig, ax = plt.subplots(figsize=(3.4, 2.1))
x = range(len(labels))
w = 0.38
ax.bar([i - w / 2 for i in x], acc, w, label="Accuracy", color="#2b6cb0")
ax.bar([i + w / 2 for i in x], f1, w, label="F1", color="#dd8452")
ax.axvline(3.5, color="grey", lw=0.6, ls="--")
ax.text(1.5, 0.835, "TF-IDF", ha="center", fontsize=7, color="grey")
ax.text(5.5, 0.835, "mélytanulás", ha="center", fontsize=7, color="grey")
ax.set_xticks(list(x), labels, rotation=30)
ax.set_ylim(0.70, 0.845)
ax.set_ylabel("Teszt metrika")
ax.legend(loc="upper center", bbox_to_anchor=(0.5, 1.22), ncol=2, fontsize=7, frameon=False)
fig.tight_layout()
fig.savefig(OUT / "osszehasonlitas.pdf")
fig.savefig(OUT / "osszehasonlitas.png", dpi=300)

# 2. Validációs loss görbék (végső modellek, EarlyStopping-gal)
fig, ax = plt.subplots(figsize=(3.4, 2.1))
for (k, lbl), c in zip(keys, ["#2b6cb0", "#c53030", "#2f855a", "#805ad5"]):
    h = dl[k]["history"]
    ep = range(1, len(h["val_loss"]) + 1)
    ax.plot(ep, h["val_loss"], marker="o", ms=3, color=c, label=f"{lbl} (val)")
    ax.plot(ep, h["loss"], ls=":", color=c, lw=0.9)
ax.set_xlabel("Epoch")
ax.set_ylabel("Bináris keresztentrópia")
ax.set_xticks(range(1, 6))
ax.legend(loc="upper center", bbox_to_anchor=(0.5, 1.2), ncol=4, fontsize=6.5, frameon=False, handlelength=1.5, columnspacing=1.0)
fig.tight_layout()
fig.savefig(OUT / "tanulasi_gorbek.pdf")
fig.savefig(OUT / "tanulasi_gorbek.png", dpi=300)
print("Ábrák:", sorted(p.name for p in OUT.iterdir()))
