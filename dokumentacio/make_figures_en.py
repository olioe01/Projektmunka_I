"""Figures for the English documentation (figures/en_*.png|pdf).

Inputs: models/training_report.json, results/*.json, hpo/ablacio.csv
Run from the repo root:  .venv/bin/python dokumentacio/make_figures_en.py
"""
import csv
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
BLUE, ORANGE, GREY = "#2b6cb0", "#dd8452", "#9aa5b1"


def load(key):
    return json.loads((ROOT / "results" / f"{key}.json").read_text(encoding="utf-8"))


def save(fig, name):
    fig.tight_layout()
    fig.savefig(OUT / f"{name}.pdf")
    fig.savefig(OUT / f"{name}.png", dpi=300)
    plt.close(fig)


report = json.loads((ROOT / "models" / "training_report.json").read_text(encoding="utf-8"))
short = {"Naiv Bayes": "NB", "Logisztikus regresszió": "LogReg", "Lineáris SVM": "SVM",
         "Random Forest": "RF"}
classic = [(short[m["name"]], m["metrics"]["accuracy"], m["metrics"]["f1"]) for m in report["models"]]
ARCH = [("baseline", "GAP"), ("cnn", "CNN"), ("bilstm", "BiLSTM"), ("bigru", "BiGRU")]
ref = {k: load(k) for k, _ in ARCH}
reg = {k: load(f"{k}_tuned") for k, _ in ARCH}

# 1. Baseline comparison of all eight models (accuracy and F1)
labels = [n for n, _, _ in classic] + [lbl for _, lbl in ARCH]
acc = [a for _, a, _ in classic] + [ref[k]["accuracy"] for k, _ in ARCH]
f1 = [f for _, _, f in classic] + [ref[k]["f1"] for k, _ in ARCH]
fig, ax = plt.subplots(figsize=(3.4, 2.1))
x = range(len(labels))
w = 0.38
ax.bar([i - w / 2 for i in x], acc, w, label="Accuracy", color=BLUE)
ax.bar([i + w / 2 for i in x], f1, w, label="F1", color=ORANGE)
ax.axvline(3.5, color="grey", lw=0.6, ls="--")
ax.text(1.5, 0.835, "TF-IDF", ha="center", fontsize=7, color="grey")
ax.text(5.5, 0.835, "deep learning", ha="center", fontsize=7, color="grey")
ax.set_xticks(list(x), labels, rotation=30)
ax.set_ylim(0.70, 0.845)
ax.set_ylabel("Test score")
ax.legend(loc="upper center", bbox_to_anchor=(0.5, 1.22), ncol=2, fontsize=7, frameon=False)
save(fig, "en_baseline_comparison")

# 2. Validation loss of the reference vs. regularized networks
fig, axes = plt.subplots(1, 2, figsize=(3.4, 1.9), sharey=True)
colors = ["#2b6cb0", "#2f855a", "#c53030", "#805ad5"]
for ax, runs, title in [(axes[0], ref, "Reference"), (axes[1], reg, "Regularized")]:
    for (k, lbl), c in zip(ARCH, colors):
        h = runs[k]["history"]
        ep = range(1, len(h["val_loss"]) + 1)
        ax.plot(ep, h["val_loss"], marker="o", ms=2.5, lw=1, color=c, label=lbl)
    ax.set_title(title, fontsize=8)
    ax.set_xlabel("Epoch")
    ax.set_ylim(0.3, 1.3)
axes[0].set_ylabel("Validation loss")
axes[1].set_xticks(range(1, 10, 2))
fig.legend(*axes[0].get_legend_handles_labels(), loc="upper center", ncol=4, fontsize=6.5,
           frameon=False, bbox_to_anchor=(0.55, 1.02), handlelength=1.5, columnspacing=1.0)
fig.tight_layout(rect=(0, 0, 1, 0.9))
fig.savefig(OUT / "en_learning_curves.pdf")
fig.savefig(OUT / "en_learning_curves.png", dpi=300)
plt.close(fig)

# 3. Ablation heatmap: change in validation accuracy (percentage points)
tech = {"SpatialDropout1D 0,3": "Spatial\ndropout 0.3", "Word dropout 0,2": "Word dropout\n0.2",
        "Szókincs 5000": "Vocabulary\n5000"}
delta = {}
with open(ROOT / "hpo" / "ablacio.csv", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        if row["technika"] in tech:
            delta[(row["arch"], row["technika"])] = 100 * float(row["Δ val_acc"])
fig, ax = plt.subplots(figsize=(3.4, 1.85))
M = [[delta[(k, t)] for t in tech] for k, _ in ARCH]
im = ax.imshow(M, cmap="Blues", vmin=-1, vmax=4.5, aspect="auto")
for i in range(len(ARCH)):
    for j in range(len(tech)):
        v = M[i][j]
        ax.text(j, i, f"{v:+.1f}", ha="center", va="center", fontsize=7.5,
                color="white" if v > 2.5 else "black")
ax.set_xticks(range(len(tech)), list(tech.values()), fontsize=7)
ax.set_yticks(range(len(ARCH)), [lbl for _, lbl in ARCH])
ax.tick_params(length=0)
for s in ax.spines.values():
    s.set_visible(False)
cb = fig.colorbar(im, ax=ax, fraction=0.05, pad=0.03)
cb.set_label("Δ val. accuracy (pp)", fontsize=7)
cb.ax.tick_params(labelsize=6.5)
save(fig, "en_ablation")

# 4. Test accuracy: reference vs. regularized, SVM as a dashed line
svm = dict((n, a) for n, a, _ in classic)["SVM"]
fig, ax = plt.subplots(figsize=(3.4, 2.0))
x = range(len(ARCH))
ax.bar([i - w / 2 for i in x], [ref[k]["accuracy"] for k, _ in ARCH], w, color=GREY, label="Reference")
ax.bar([i + w / 2 for i in x], [reg[k]["accuracy"] for k, _ in ARCH], w, color=BLUE, label="Regularized")
for i, (k, _) in enumerate(ARCH):
    ax.text(i + w / 2, reg[k]["accuracy"] + 0.002, f"{100 * reg[k]['accuracy']:.1f}", ha="center", fontsize=6.5)
ax.axhline(svm, color=ORANGE, ls="--", lw=1, label="Linear SVM")
ax.set_xticks(list(x), [lbl for _, lbl in ARCH])
ax.set_ylim(0.74, 0.845)
ax.set_ylabel("Test accuracy")
ax.legend(loc="upper center", bbox_to_anchor=(0.5, 1.2), ncol=3, fontsize=7, frameon=False)
save(fig, "en_regularized_test")

print("Figures:", sorted(p.name for p in OUT.glob("en_*")))
