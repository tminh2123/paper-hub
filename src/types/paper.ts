export type PaperStatus = "to_read" | "reading" | "done" | "key";

export interface MatrixColumn {
  key: string;
  label: string;
  placeholder?: string;
}

export interface Paper {
  id: string;
  title: string;
  authors: string;
  year: number | null;
  venue: string;
  arxiv_id: string;
  doi: string;
  url: string;
  pdf_url: string;
  pdf_storage_path: string;
  status: PaperStatus;
  rating: number;
  tags: string[];
  abstract: string;
  notes_md: string;
  bibtex: string;
  matrix_fields: Record<string, string>;
  created_at: string;
  updated_at: string;
}

export type NewPaperInput = Omit<Paper, "id" | "created_at" | "updated_at">;

export const STATUS_META: Record<
  PaperStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  to_read: {
    label: "To Read",
    badgeClass:
      "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800/80 dark:text-zinc-300 dark:border-zinc-700",
    dotClass: "bg-zinc-400",
  },
  reading: {
    label: "Reading",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
    dotClass: "bg-amber-500",
  },
  done: {
    label: "Done",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
    dotClass: "bg-emerald-500",
  },
  key: {
    label: "Key Baseline",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70",
    dotClass: "bg-indigo-500",
  },
};

export const DEFAULT_MATRIX_COLUMNS: MatrixColumn[] = [
  { key: "task", label: "Task / Domain", placeholder: "e.g., Text-guided MedSeg" },
  { key: "backbone", label: "Backbone", placeholder: "e.g., ConvNeXt + BioBERT" },
  { key: "method", label: "Core Method / Fusion", placeholder: "e.g., Cross-Attention + Prompts" },
  { key: "loss", label: "Loss Function", placeholder: "e.g., SoftDice + BCE + Align" },
  { key: "datasets", label: "Datasets", placeholder: "e.g., QaTa-COV19, MosMedData+" },
  { key: "metrics", label: "Key Metrics", placeholder: "e.g., gDice 91.5%, HD95 12.8" },
  { key: "strengths", label: "Strengths", placeholder: "What works well?" },
  { key: "limitations", label: "Limitations / Gap", placeholder: "Weakness or research gap..." },
];

export const RESEARCH_NOTE_TEMPLATE = `## 1. Problem & Motivation
- What gap or failure mode does this paper address?

## 2. Core Idea & Architecture
- Key modules, representation, and mathematical formulation:

$$
\\mathcal{L} = \\mathcal{L}_{\\text{seg}} + \\lambda \\mathcal{L}_{\\text{aux}}
$$

## 3. Experimental Setup & Results
- Datasets & splits:
- Metrics (check Macro vs. Micro/Global definitions):

## 4. Strengths & Limitations
- **Strengths:**
- **Limitations / Weaknesses:**

## 5. Relevance to My Research
- Ideas to borrow or compare against:
`;

export const SAMPLE_PAPERS: Paper[] = [
  {
    id: "sample-lseg-med",
    title: "LViT: Language Meets Vision Transformer in Medical Image Segmentation",
    authors: "Zihan Li, Yunxiang Li, Qingde Li, Puyang Wang, Dazhou Guo, Le Lu, Dakai Jin, You Zhang, Qingqi Hong",
    year: 2023,
    venue: "IEEE TMI",
    arxiv_id: "2206.14718",
    doi: "10.1109/TMI.2023.3291719",
    url: "https://arxiv.org/abs/2206.14718",
    pdf_url: "https://arxiv.org/pdf/2206.14718.pdf",
    pdf_storage_path: "",
    status: "key",
    rating: 5,
    tags: ["text-guided", "medical-seg", "qata-cov19", "mosmed"],
    abstract:
      "Hybrid CNN-Transformer architecture incorporating clinical text annotations into medical image segmentation, establishing the widely used QaTa-COV19 and MosMedData+ benchmarks.",
    notes_md: `## 1. Problem & Motivation
- Introduces text-guided medical image segmentation to compensate for scarce pixel-level annotations.

## 2. Core Idea
- Uses a pixel-level attention module (PLAM) and exponential pseudo-label iteration (EPI) for semi-supervised learning.
- Fuses BERT text embeddings with early U-Net CNN stages and passes through ViT blocks:

$$
F_{\\text{fused}} = \\text{PLAM}(F_v, F_t)
$$

## 3. Relevance to My Research
- Standard benchmark protocol on **QaTa-COV19** and **MosMedData+**.
- Note: always verify whether reported Dice is Macro (per-image) or Global (micro).`,
    bibtex: `@article{li2023lvit,
  title={LViT: Language Meets Vision Transformer in Medical Image Segmentation},
  author={Li, Zihan and Li, Yunxiang and Li, Qingde and Wang, Puyang and Guo, Dazhou and Lu, Le and Jin, Dakai and Zhang, You and Hong, Qingqi},
  journal={IEEE Transactions on Medical Imaging},
  year={2023}
}`,
    matrix_fields: {
      task: "Text-guided Medical Seg",
      backbone: "CNN + ViT + BERT",
      method: "Pixel-Level Attention Module (PLAM)",
      loss: "Dice + BCE",
      datasets: "QaTa-COV19, MosMedData+",
      metrics: "Dice 83.66% (QaTa), 74.57% (MosMed)",
      strengths: "Established clean text-image medical benchmarks",
      limitations: "Early fusion only; misses fine small-lesion boundaries",
    },
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    updated_at: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: "sample-attention-all",
    title: "Attention Is All You Need",
    authors: "Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Lukasz Kaiser, Illia Polosukhin",
    year: 2017,
    venue: "NeurIPS",
    arxiv_id: "1706.03762",
    doi: "",
    url: "https://arxiv.org/abs/1706.03762",
    pdf_url: "https://arxiv.org/pdf/1706.03762.pdf",
    pdf_storage_path: "",
    status: "done",
    rating: 5,
    tags: ["transformer", "foundation", "attention"],
    abstract:
      "Proposes the Transformer architecture based solely on scaled dot-product multi-head self-attention mechanisms, dispensing with recurrence and convolutions entirely.",
    notes_md: `## Core Formulation
Scaled dot-product attention:

$$
\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V
$$

- Multi-head attention projects $Q, K, V$ into $h$ subspaces to capture diverse dependencies in parallel.`,
    bibtex: `@inproceedings{vaswani2017attention,
  title={Attention Is All You Need},
  author={Vaswani, Ashish and Shazeer, Noam and Parmar, Niki and Uszkoreit, Jakob and Jones, Llion and Gomez, Aidan N and Kaiser, Lukasz and Polosukhin, Illia},
  booktitle={NeurIPS},
  year={2017}
}`,
    matrix_fields: {
      task: "Sequence Modeling / Attention",
      backbone: "Encoder-Decoder Transformer",
      method: "Multi-Head Scaled Dot-Product Attention",
      loss: "Label-smoothed Cross-Entropy",
      datasets: "WMT 2014 EN-DE, EN-FR",
      metrics: "28.4 BLEU (EN-DE)",
      strengths: "Parallelizable global context modeling",
      limitations: "Quadratic complexity O(N^2) in sequence length",
    },
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
    updated_at: new Date(Date.now() - 86400000).toISOString(),
  },
];
