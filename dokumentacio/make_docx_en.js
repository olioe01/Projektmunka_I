// English, IEEE conference-style Word version of the project documentation.
// Run from the repo root:  npm install docx  &&  node dokumentacio/make_docx_en.js
// Figures come from dokumentacio/make_figures_en.py (figures/en_*.png).
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell,
  AlignmentType, SectionType, WidthType, BorderStyle, FootnoteReferenceRun,
  VerticalAlign, LevelFormat,
} = require("docx");

const DIR = __dirname;
const OUT = path.join(DIR, "MedPlain_documentation_EN.docx");
const FONT = "Times New Roman";

// --- Page geometry (IEEE A4: 14.32 mm side margins, 19 mm top, 43 mm bottom) ---
const PAGE_W = 11906, PAGE_H = 16838;
const M_LR = 812, M_TOP = 1077, M_BOT = 2438, COL_GAP = 239;
const COL_W = Math.floor((PAGE_W - 2 * M_LR - COL_GAP) / 2); // ~5021 DXA

// --- Inline markup: `code`, *italic*, **bold** ---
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

// --- Figures and tables ---
let figNo = 0, tabNo = 0;
function figure(file, w, h, caption) {
  figNo += 1;
  return [
    new Paragraph({
      children: [new ImageRun({ type: "png", data: fs.readFileSync(path.join(DIR, "figures", file)), transformation: { width: w, height: h } })],
      alignment: AlignmentType.CENTER, spacing: { before: 120, after: 40 }, keepNext: true,
    }),
    new Paragraph({
      children: [new TextRun({ text: `Fig. ${figNo}. `, font: FONT, size: 16 }), ...runs(caption, { size: 16 })],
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
      children: [new TextRun({ text: `Table ${ROMAN[tabNo - 1]}`, font: FONT, size: 16, smallCaps: true })],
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

// --- Title block (single column) ---
const AUTHORS = ["Olivér Tohai", "Barnabás Metzger", "András Horváth", "Attila Gábor Milán"];
const AFFIL = ["Computer Science Engineering BSc", "John von Neumann Faculty of Informatics", "Óbuda University", "Budapest, Hungary"];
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

const TITLE = "MedPlain: Telling Expert and Lay Medical Sentences Apart with Classical and Deep Learning Models";
const header = [
  new Paragraph({
    children: [new TextRun({ text: TITLE, font: FONT, size: 48 })],
    alignment: AlignmentType.CENTER, spacing: { after: 240 },
  }),
  authorTable,
  new Paragraph({ children: [], spacing: { before: 120, after: 120 } }),
];

// --- Body (two columns) ---
const abstractPara = new Paragraph({
  children: [
    new TextRun({ text: "Abstract—", font: FONT, size: 18, bold: true, italics: true }),
    new TextRun({ text: "Medical research is written for experts, and most patients struggle to read it. In this project we asked how reliably a model can tell whether an English medical sentence comes from a scientific abstract or from a version rewritten for lay readers. We used the PLABA dataset, which after cleaning and near-duplicate filtering gave us 7,432 sentence pairs (14,864 labelled sentences). Eight models were compared on the same article-level test split: four classical classifiers on TF-IDF features (naive Bayes, logistic regression, linear SVM, random forest) and four neural networks (an averaged-embedding model, a 1D CNN, a bidirectional LSTM and a bidirectional GRU). Out of the box, the linear models won (best: linear SVM, 81.4% accuracy), and the neural networks overfitted within one or two epochs. We traced this to the embedding layer, which holds 87–99% of their parameters, and tested regularization that acts directly on the input words. Word dropout and a smaller vocabulary helped every architecture. Combined with spatial dropout, they raised test accuracy by 1.1–6.2 percentage points, and the regularized BiGRU reached 83.0%, ahead of the best classical model. We also built a small local web application that runs the classical models.", font: FONT, size: 18, bold: true }),
  ],
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 },
});
const keywords = new Paragraph({
  children: [
    new TextRun({ text: "Index Terms—", font: FONT, size: 18, bold: true, italics: true }),
    new TextRun({ text: "text classification, medical text, plain language, TF-IDF, LSTM, GRU, convolutional neural network, overfitting, word dropout", font: FONT, size: 18, bold: true }),
  ],
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 120 },
});

const REFS = [
  /* 1 */ "K. Attal, B. Ondov, and D. Demner-Fushman, “A dataset for plain language adaptation of biomedical abstracts,” *Scientific Data*, vol. 10, no. 8, 2023.",
  /* 2 */ "A. Devaraj, I. J. Marshall, B. C. Wallace, and J. J. Li, “Paragraph-level simplification of medical texts,” in *Proc. NAACL-HLT*, 2021, pp. 4972–4984.",
  /* 3 */ "J. P. Kincaid, R. P. Fishburne, R. L. Rogers, and B. S. Chissom, “Derivation of new readability formulas for Navy enlisted personnel,” Naval Technical Training Command, Research Branch Report 8-75, 1975.",
  /* 4 */ "T. Joachims, “Text categorization with support vector machines: Learning with many relevant features,” in *Proc. ECML*, 1998, pp. 137–142.",
  /* 5 */ "S. Wang and C. D. Manning, “Baselines and bigrams: Simple, good sentiment and topic classification,” in *Proc. ACL*, 2012, pp. 90–94.",
  /* 6 */ "F. Pedregosa *et al.*, “Scikit-learn: Machine learning in Python,” *J. Mach. Learn. Res.*, vol. 12, pp. 2825–2830, 2011.",
  /* 7 */ "L. Breiman, “Random forests,” *Machine Learning*, vol. 45, no. 1, pp. 5–32, 2001.",
  /* 8 */ "D. P. Kingma and J. Ba, “Adam: A method for stochastic optimization,” in *Proc. ICLR*, 2015.",
  /* 9 */ "M. Iyyer, V. Manjunatha, J. Boyd-Graber, and H. Daumé III, “Deep unordered composition rivals syntactic methods for text classification,” in *Proc. ACL-IJCNLP*, 2015, pp. 1681–1691.",
  /* 10 */ "A. Joulin, E. Grave, P. Bojanowski, and T. Mikolov, “Bag of tricks for efficient text classification,” in *Proc. EACL*, 2017, pp. 427–431.",
  /* 11 */ "N. Srivastava, G. Hinton, A. Krizhevsky, I. Sutskever, and R. Salakhutdinov, “Dropout: A simple way to prevent neural networks from overfitting,” *J. Mach. Learn. Res.*, vol. 15, pp. 1929–1958, 2014.",
  /* 12 */ "S. Hochreiter and J. Schmidhuber, “Long short-term memory,” *Neural Computation*, vol. 9, no. 8, pp. 1735–1780, 1997.",
  /* 13 */ "M. Schuster and K. K. Paliwal, “Bidirectional recurrent neural networks,” *IEEE Trans. Signal Process.*, vol. 45, no. 11, pp. 2673–2681, 1997.",
  /* 14 */ "Y. Kim, “Convolutional neural networks for sentence classification,” in *Proc. EMNLP*, 2014, pp. 1746–1751.",
  /* 15 */ "K. Cho *et al.*, “Learning phrase representations using RNN encoder-decoder for statistical machine translation,” in *Proc. EMNLP*, 2014, pp. 1724–1734.",
  /* 16 */ "J. Tompson, R. Goroshin, A. Jain, Y. LeCun, and C. Bregler, “Efficient object localization using convolutional networks,” in *Proc. CVPR*, 2015, pp. 648–656.",
  /* 17 */ "Y. Gal and Z. Ghahramani, “A theoretically grounded application of dropout in recurrent neural networks,” in *Advances in NeurIPS 29*, 2016.",
  /* 18 */ "C. Zhang, S. Bengio, M. Hardt, B. Recht, and O. Vinyals, “Understanding deep learning requires rethinking generalization,” in *Proc. ICLR*, 2017.",
  /* 19 */ "L. Prechelt, “Early stopping – but when?” in *Neural Networks: Tricks of the Trade*, LNCS 1524. Springer, 1998, pp. 55–69.",
  /* 20 */ "T. Akiba, S. Sano, T. Yanase, T. Ohta, and M. Koyama, “Optuna: A next-generation hyperparameter optimization framework,” in *Proc. ACM SIGKDD*, 2019, pp. 2623–2631.",
  /* 21 */ "J. Bergstra, R. Bardenet, Y. Bengio, and B. Kégl, “Algorithms for hyper-parameter optimization,” in *Advances in NIPS 24*, 2011.",
  /* 22 */ "J. Lee *et al.*, “BioBERT: a pre-trained biomedical language representation model for biomedical text mining,” *Bioinformatics*, vol. 36, no. 4, pp. 1234–1240, 2020.",
  /* 23 */ "Y. Gu *et al.*, “Domain-specific language model pretraining for biomedical natural language processing,” *ACM Trans. Comput. Healthcare*, vol. 3, no. 1, pp. 1–23, 2021.",
];
const refParas = REFS.map((r, i) => new Paragraph({
  children: [new TextRun({ text: `[${i + 1}]\t`, font: FONT, size: 16 }), ...runs(r, { size: 16 })],
  tabStops: [{ type: "left", position: 400 }],
  indent: { left: 400, hanging: 400 },
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 40 },
}));

const content = [
  abstractPara, keywords,

  section("Introduction"),
  body("Anyone who has tried to read a clinical study about their own condition knows the problem: the information is there, but it is wrapped in terminology, abbreviations and dense noun phrases. Plain-language summaries exist to close this gap, and in recent years automatic simplification of medical text has become an active research topic [1], [2]. A system like that needs some way of checking its output. One simple check is a classifier that looks at a sentence and says whether it still reads like expert text or already reads like something written for a patient."),
  body("Building such a classifier was the goal of our project. The task is binary (expert or lay), but it is less trivial than it first looks. In our data every lay sentence is a rewrite of an expert sentence, so the two classes talk about exactly the same things. A model cannot rely on the topic; it has to pick up on style and word choice. To make it harder still, the lay versions are often *longer* than the originals, because the writers explain the technical term instead of just replacing it."),
  body("We approached the problem in two rounds. First we trained classical machine learning models on TF-IDF features, because they are fast, well understood and give a strong reference point. Then each of the four team members took one neural architecture and developed it within a shared framework, so that all eight models were trained and evaluated on exactly the same data. When the neural networks turned out to be weaker than the linear models, we added a third round focused on why they overfit and how to stop it. This paper describes all three rounds, including the things that did not work. Our code, trained models and notebooks are public in the project repository.", [new FootnoteReferenceRun(1)]),

  section("Related Work"),
  body("**Medical text simplification.** Devaraj et al. [2] studied paragraph-level simplification of Cochrane reviews and pointed out that measuring how technical a text is remains an open problem in evaluation. The PLABA dataset [1], which we used, goes one step further and aligns each sentence of a PubMed abstract with a hand-written lay adaptation. Traditional readability formulas such as Flesch–Kincaid [3] are an older alternative. They rely only on word and sentence length, which, as noted above, does not work well when the simplified sentence is the longer one."),
  body("**Text classification.** On short texts, linear models over bag-of-words or n-gram features (naive Bayes, SVM) are hard to beat [4], [5]. Among neural approaches, the most common choices are averaged word embeddings [9], [10], convolutional networks over word windows [14] and recurrent networks such as the LSTM [12] and GRU [15], often in a bidirectional form [13]. On larger datasets, pretrained transformers, including biomedical ones such as BioBERT [22] and PubMedBERT [23], now give the best results, but they were outside the scope of this course project."),
  body("**Overfitting and regularization.** Large neural networks can memorize small training sets almost perfectly [18]. Standard countermeasures include early stopping [19], dropout [11], spatial dropout that removes whole feature channels [16], dropout on the words or embeddings themselves [9] and variational dropout for recurrent layers [17]. For hyperparameter search we used Optuna [20], which implements the Tree-structured Parzen Estimator [21]."),

  section("Dataset and Preprocessing"),
  subsection("The PLABA Dataset"),
  body("PLABA (*Plain Language Adaptation of Biomedical Abstracts*) [1] contains 749 PubMed abstracts collected for 75 consumer health questions. Each abstract was adapted sentence by sentence into plain language by experts, in some cases by more than one annotator (919 adaptations in total). We labelled every original abstract sentence as *expert* (1) and every adapted sentence as *lay* (0). Since every pair contributes one sentence to each class, the classes are balanced by construction."),
  body("Before any modelling we looked at what separates the two classes. The difference is mostly lexical. A typical example from the data is the expert phrase “respiratory arrest requiring intubation”, which became “stopped breathing and needed a tube inserted in his throat to help him breathe” in the lay version. Lay sentences are on average longer (24.9 versus 22.6 words), so sentence length alone is a poor signal."),
  subsection("Cleaning"),
  body("We paired original and adapted sentences by their identifiers and removed empty sentences and exact duplicate pairs. The same abstract can appear under several questions, so we also filtered near-duplicates: if the TF-IDF vectors of two original sentences had a cosine similarity of 0.85 or more, we kept only the first one. After filtering, 7,432 sentence pairs (14,864 labelled sentences) remained."),
  subsection("Splitting the Data"),
  body("Our first experiments used a plain random split (`train_test_split`). We later realized that this lets sentences from the same article end up in both the training and the test set, and sometimes even the two halves of the same expert/lay pair. Because sentences from one article share vocabulary and topic, the resulting scores were too optimistic. For all final experiments we therefore split by article (`GroupShuffleSplit`, `test_size=0.2`, `random_state=42`), and additionally removed from the training set any sentence that also appeared word for word in the test set. For the neural networks, 12% of the training articles were held out as a validation set, used for early stopping and for choosing hyperparameters. Table I shows the resulting sizes; all subsets stay close to a 50/50 class ratio."),
  ...table("Data split", [3000, 1000, 1000],
    ["Subset", "Sentences", "Articles"],
    [["Training (classical models)", "11,816", "599"],
     ["   of which training (DL models)", "10,370", "527"],
     ["   of which validation (DL models)", "1,446", "72"],
     ["Test (all models)", "3,048", "150"]],
    ["l", "r", "r"]),

  section("Methods"),
  subsection("Classical Models"),
  body("Sentences were turned into TF-IDF vectors with at most 15,000 features (unigrams and bigrams, English stop words removed). The vectorizer was fitted on the training set only. On top of it we trained four classifiers with scikit-learn [6]:"),
  bullet("multinomial naive Bayes (α = 1),"),
  bullet("logistic regression (C = 1),"),
  bullet("linear support vector machine (C = 1, with Platt scaling for probabilities),"),
  bullet("random forest with 100 trees [7]."),
  body("Each vectorizer and classifier was saved as a single pipeline, so the web application can make predictions directly from raw text."),
  subsection("Shared Framework for the Neural Models"),
  body("Since four people were building four networks in parallel, we agreed early on that nobody would write their own preprocessing. Instead, a shared module (`dl_prep.py`) fixes every common step, and the individual notebooks only define the model itself. Tokenization is done by one Keras tokenizer fitted on the training sentences (vocabulary limit 20,000, with an out-of-vocabulary token; the actual vocabulary has 11,893 words). Sequences are cut or padded to 48 tokens, the 95th percentile of training sentence length; only 4.7% of sentences are longer. Every network starts with a trainable 100-dimensional embedding layer initialized at random and ends with a single sigmoid unit."),
  body("Training used Adam [8] (η = 10⁻³), binary cross-entropy, batch size 64 and at most 30 epochs. Early stopping monitored validation loss with a patience of 3 epochs and restored the best weights. We noticed quickly that two runs of the same model could differ by 1–3 percentage points depending only on the random seed, so all hyperparameter decisions were made on the validation set using the mean of three seeds (42, 43, 44). The test set was used once per model, on the final configuration. Each result file stores a fingerprint (hash) of the test set, and the comparison notebook checks these fingerprints before putting two results side by side."),
  subsection("The Four Architectures"),
  body("**Embedding + GlobalAveragePooling1D (GAP).** The simplest network averages the word embeddings of the sentence and passes the result through a 64-unit ReLU layer and dropout [10]. It ignores word order completely, so it is essentially a learned bag of words. We tested whether masking the padding (`mask_zero`) matters, and dropout rates of 0, 0.2, 0.3 and 0.5 [11]."),
  body("**Bidirectional LSTM.** Here the embeddings are read by an LSTM [12] in both directions [13], and the two final states are concatenated into a sentence vector. We compared one-directional and bidirectional variants, 32, 64 and 128 units, the rate of a separate dropout layer, and the LSTM's own input and recurrent dropout."),
  body("**1D convolutional network.** Following Kim [14], a `Conv1D` layer with 128 filters slides over windows of neighbouring tokens (in effect, n-grams), and `GlobalMaxPooling1D` keeps the strongest response of each filter. We varied the kernel size (3, 5, 7), the number of filters (64, 128, 256), and tried a second convolutional layer. We also looked at which token windows activate individual filters the most."),
  body("**Bidirectional GRU.** The fourth model has the same structure as the BiLSTM but uses GRU cells [15], which have fewer gates and parameters. To compare the two recurrent cells fairly, both were also run with an identical shared setting (64 units, dropout 0.3, batch size 64). The other GRU experiments covered its input dropout, the number of units and a `SpatialDropout1D` layer after the embedding."),
  subsection("Reducing Overfitting"),
  body("After the first comparison (Section V-B) it was clear that all four networks overfit very early, and that ordinary dropout after the dense layer did little about it. Because most of the parameters sit in the embedding matrix, we tested three techniques that act at the level of the input words:"),
  bullet("**SpatialDropout1D** (p = 0.3) [16] drops entire embedding dimensions across all positions of a sentence;"),
  bullet("**Word dropout** (p = 0.2) replaces a random 20% of tokens with the out-of-vocabulary token during training, implemented as a small custom Keras layer, so the model cannot rely on any single giveaway word;"),
  bullet("**Smaller vocabulary**: only the 5,000 most frequent words get their own vector and the rest share the out-of-vocabulary vector. This shrinks the embedding matrix by about 58% and removes exactly the rare words that are easiest to memorize."),
  body("In a short preliminary round on the GAP model we also tried L2 penalties on the embedding, AdamW weight decay, a 32-dimensional embedding, label smoothing, and a lower learning rate with `ReduceLROnPlateau`. None of them gained more than about 0.8 points, and the stronger L2 setting actually hurt, so we left them out of the main experiment."),
  body("The main experiment was an ablation: each of the three techniques was added on its own to the reference configuration of each architecture, and validation accuracy was compared with the reference (seed 42). Afterwards all three were applied together, and this combined setting was evaluated once on the test set."),
  subsection("Hyperparameter Search"),
  body("To check whether our hand-picked values were in a sensible range, we ran a small Optuna search [20] on the GAP model with the TPE sampler [21] (3 random start-up trials, 6 trials in total, seed 42). The search space covered the learning rate (3·10⁻⁴ to 3·10⁻³, log scale), embedding size (32, 64, 100), vocabulary size (2,000, 5,000, 10,000) and the rates of word dropout, spatial dropout and ordinary dropout (0 to 0.5). The objective was validation accuracy. With only six trials this is a sanity check rather than a real optimization."),

  section("Results"),
  subsection("Hyperparameter Experiments per Model"),
  body("For the GAP model, padding masking was by far the most important setting: with `mask_zero=True` the mean validation accuracy was 0.804, without it 0.760. Without the mask the average also includes the padding vectors, so for short sentences a large part of the representation just encodes sentence length. Differences between dropout rates (0.800–0.804) were within seed noise, and we kept 0.3."),
  body("For the BiLSTM, the bidirectional version was slightly better than the one-directional one (0.783 vs. 0.778). Somewhat to our surprise, fewer units worked better: 32 units gave 0.793, 64 gave 0.783 and 128 gave 0.767. A separate dropout layer added about 2 points (0.773 → 0.793), while the LSTM's own dropout added nothing. Recurrent dropout also disables the cuDNN kernel, which made training roughly 47 times slower, so we dropped it."),
  body("For the CNN, kernel size 7 gave the best and most stable result (validation F1 0.794 ± 0.008); a second convolutional layer and more filters did not help. The windows that activated the filters most strongly were telling. Some were typical lay phrasings (“researchers also studied how well treatments…”, “how the body handles or responds to”), others were statistical notation that only appears in abstracts (“p 0 001”). So the filters really had learned stylistic markers."),
  body("For the BiGRU, 128 units without internal dropout gave the highest validation accuracy (0.785 ± 0.015), but again the differences were within the noise, and `SpatialDropout1D` alone did not help in this setting. Under the shared 64-unit setting the BiLSTM (0.783 ± 0.003) and the BiGRU (0.775 ± 0.017) performed practically the same, with the GRU using about 21,000 fewer parameters. Training times are not directly comparable, because the BiLSTM was trained on a GPU in Colab and the BiGRU on a CPU."),
  subsection("First Comparison on the Test Set"),
  body("Table II and Fig. 1 show the test results of the eight models before any extra regularization. The three linear classical models came out on top, within 0.3 points of each other. Among the networks, the simplest one (GAP) was the best and only slightly behind the linear models. The two recurrent models were 3–4 points weaker. Their confusion matrices show that they mostly misclassified expert sentences as lay. The CNN made the opposite kind of error, which is why its F1 is higher than its accuracy."),
  ...table("Test results before regularization (3,048 sentences, 150 articles)", [2300, 850, 850, 900],
    ["Model", "Acc.", "F1", "Params"],
    [["TF-IDF + Naive Bayes", "0.811", "0.814", "–"],
     ["TF-IDF + Logistic regression", "0.813", "0.817", "–"],
     ["TF-IDF + Linear SVM", "**0.814**", "**0.818**", "–"],
     ["TF-IDF + Random forest", "0.760", "0.747", "–"],
     "---",
     ["Embedding + GAP", "0.807", "0.804", "1.20 M"],
     ["Embedding + Conv1D (k = 7)", "0.783", "0.794", "1.28 M"],
     ["Embedding + BiLSTM (32)", "0.770", "0.754", "1.22 M"],
     ["Embedding + BiGRU (128)", "0.767", "0.752", "1.37 M"]],
    ["l", "r", "r", "r"]),
  ...figure("en_baseline_comparison.png", 326, 201, "Test accuracy and F1 of the eight models before regularization."),
  body("These numbers have to be read with the noise in mind. Running the GAP model with three seeds on the test set gave 0.796 ± 0.010, and the BiLSTM gave 0.776 ± 0.005. Differences below about one point are therefore not a real ranking. Note also that the networks were trained on only 88% of the data the classical models saw, since the validation set was taken out of their training set."),
  subsection("Diagnosis: Where the Overfitting Happens"),
  body("Table III and the left half of Fig. 2 show the training curves of the reference networks. The best validation loss is reached at epoch 2 for GAP and already at epoch 1 for the other three. After that, training accuracy climbs to 92–94% while validation loss rises steeply; for the CNN it almost triples within three epochs. In longer runs without early stopping, training accuracy reached about 98%. The parameter counts point to the cause: 87–99% of each network's parameters are in the embedding layer (11,894 × 100 = 1.19 M values), trained from scratch on about 10,000 sentences. Our interpretation is that the networks store the label in the vectors of rare words, which explains why dropout after the dense layer had almost no effect."),
  ...table("Learning curves of the reference networks (best → last epoch)", [1150, 700, 500, 1150, 1150],
    ["Model", "Emb. share", "Best ep.", "Train acc.", "Val. loss"],
    [["GAP", "99%", "2", "0.849 → 0.938", "0.413 → 0.532"],
     ["Conv1D", "93%", "1", "0.683 → 0.938", "0.439 → 1.237"],
     ["BiLSTM", "97%", "1", "0.728 → 0.924", "0.444 → 0.932"],
     ["BiGRU", "87%", "1", "0.722 → 0.939", "0.450 → 1.038"]],
    ["l", "r", "r", "r", "r"]),
  ...figure("en_learning_curves.png", 326, 182, "Validation loss per epoch of the reference (left) and the regularized (right) networks, with early stopping."),
  subsection("Ablation of the Regularization Techniques"),
  body("Fig. 3 shows how much each technique changed validation accuracy on its own. Word dropout was the most effective technique on three of the four architectures, with the largest gain on the BiLSTM (+4.1 points). The smaller vocabulary helped every model and was the best choice for the BiGRU (+3.5). Spatial dropout had a smaller effect: about +1 to +1.6 points on the CNN and the recurrent models, and a slight loss on GAP. The two techniques that worked best both stop the model from tying the label to individual rare words, which fits the diagnosis above."),
  ...figure("en_ablation.png", 326, 177, "Change in validation accuracy (percentage points) when one technique is added to the reference configuration (seed 42)."),
  subsection("Combined Regularization on the Test Set"),
  body("With all three techniques applied together, every network improved on the test set (Table IV, Fig. 4). The recurrent models gained the most, 5.0 and 6.2 points, and the BiGRU, previously the weakest network, became the best model overall at 83.0% accuracy, ahead of the linear SVM (81.4%). The regularized BiLSTM and GAP also passed the SVM, although by margins that are within seed noise. The CNN moved close to the linear models. The networks became about half the size because of the smaller vocabulary, and the best epoch moved from 1–2 to 3–6, meaning they now keep learning generalizable patterns for several epochs before they start to overfit (Fig. 2, right)."),
  ...table("Test accuracy: reference vs. combined regularization", [1150, 800, 800, 700, 1150],
    ["Model", "Ref.", "Reg.", "Δ (pp)", "Params (reg.)"],
    [["GAP", "0.807", "0.819", "+1.1", "507 k"],
     ["Conv1D", "0.783", "0.805", "+2.2", "590 k"],
     ["BiLSTM", "0.770", "0.820", "+5.0", "534 k"],
     ["BiGRU", "0.767", "**0.830**", "**+6.2**", "677 k"],
     "---",
     ["Linear SVM", "0.814", "–", "–", "–"]],
    ["l", "r", "r", "r", "r"]),
  ...figure("en_regularized_test.png", 326, 192, "Test accuracy of the reference and the regularized networks. The dashed line marks the best classical model."),
  subsection("Hyperparameter Search"),
  body("The best of the six Optuna trials (embedding size 32, vocabulary 10,000, word dropout 0.34, spatial dropout 0.02, dropout 0.17, η = 1.3·10⁻³) reached 82.2% validation accuracy on the GAP model. This is on the level of our manual word dropout setting (82.5%), so the hand-picked values were not far off. The better trials all used a small embedding and non-zero word dropout, while the weakest trial (78.8%) used a 2,000-word vocabulary, which seems to throw away too much information."),

  section("Discussion"),
  body("**Why the linear models were so strong.** The task is decided mostly by vocabulary: technical terms, abbreviations and statistical notation on one side, everyday paraphrases on the other. TF-IDF unigrams and bigrams capture exactly this signal, and a linear model can weigh it with very few chances to overfit. This also explains why the order-blind GAP model was the best network before regularization."),
  body("**Why the regularized networks overtook them.** Without regularization the networks learned the same lexical signal, but they learned it by memorizing rare words in the embedding. Word dropout and a smaller vocabulary take this shortcut away, so the networks have to use broader patterns such as word families and context. The recurrent models, which can actually use word order, profited most once the shortcut was gone. Our take-away is that, at least for small datasets, the regularization should target the place where the memorization happens; generic dropout further up the network did not do this."),
  body("**Limitations.** The results in Sections V-D to V-F come from a single run with seed 42, while seed noise in our earlier measurements was about 0.5–1 point. Gains of 5–6 points for the recurrent models are well above this, but the 0.4–0.6 point lead of the regularized GAP and BiLSTM over the SVM is not significant. We used a single article-level split, and the validation set (1,446 sentences) is small. The regularization values were not tuned per architecture, and we did not try pretrained embeddings or transformers. Finally, the label records where a sentence came from (original or adaptation), not a human judgement of how readable it is, so some “expert” sentences are in fact easy to read."),

  section("Web Application"),
  body("For the classical models we built a small web application that runs locally. A Python server (`server.py`) loads the saved pipelines on demand, caches them, and returns the predictions and probability estimates of all four models through a simple JSON API. In the browser the user can type an English medical sentence or pick one of the examples, and sees the four decisions side by side. One command (`start.sh`) installs and starts everything. Adding the neural models to the interface is left for future work, mainly because they would pull TensorFlow into an otherwise lightweight application."),

  section("Conclusion and Future Work"),
  body("We compared four classical and four neural models for separating expert and lay medical sentences, on a shared, article-level evaluation setup. Out of the box, word choice dominated and the TF-IDF linear models were the best, at about 81% accuracy. The neural networks overfitted within one or two epochs, and we showed that this overfitting is concentrated in the embedding layer. Regularization aimed at that layer (word dropout and a smaller vocabulary, plus spatial dropout) improved every network by 1.1–6.2 points, and the regularized BiGRU reached 83.0%, the best result in the project. Another lesson came from the data split: without splitting by article, all of our models would have looked better than they really are."),
  body("The next steps we see are: repeating the final experiments with several seeds and article-level cross-validation; a proper hyperparameter search for all four architectures; pretrained word vectors and biomedical transformers such as BioBERT [22] or PubMedBERT [23]; a qualitative look at the sentences all models get wrong; and adding the neural models to the web application."),

  section("Contributions", false),
  body("Olivér Tohai: data cleaning, classical models, web application, the shared DL framework (`dl_prep.py`), the GAP model, the comparison notebook and the regularization notebook. András Horváth: bidirectional LSTM and its experiments. Barnabás Metzger: convolutional model and filter analysis. Attila Gábor Milán: bidirectional GRU and the LSTM–GRU comparison."),

  section("References", false),
  ...refParas,
];

const pageProps = {
  page: { size: { width: PAGE_W, height: PAGE_H }, margin: { top: M_TOP, bottom: M_BOT, left: M_LR, right: M_LR } },
};

const doc = new Document({
  creator: AUTHORS.join(", "),
  title: "MedPlain – Project Work I documentation",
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
    // Closing continuous section break: balances the two columns on the last page.
    { properties: { ...pageProps, type: SectionType.CONTINUOUS }, children: [new Paragraph({ children: [] })] },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  console.log("Saved:", OUT, "| column width:", COL_W, "DXA");
});
