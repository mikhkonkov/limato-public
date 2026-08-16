# AI detector false positives on short email — 2026-08

Raw data behind [Is ZeroGPT Accurate? We Tested It on 30 Short Emails](https://limato.app/blog/is-zerogpt-accurate/).

30 short business emails were scored by five AI detectors — ZeroGPT, GPTZero, QuillBot, Grammarly and Limato's own AI Detector — one run per detector per item. What it measures is the false-positive rate (a detector calling non-AI text AI) and the false-negative rate (a detector missing AI text) at real-email length, under two threshold conventions. Anyone can recompute every table on that page from these files.

## Sample

15 non-AI items (`hw-01`..`hw-15`, 64-86 words) and 15 AI-written items (`ai-*`, 73-79 words).

The 15 non-AI items were produced by one person, a non-native English speaker with a single first language, in two ways. Five (`provenance: "hand"`) he typed in English from scratch. Ten (`provenance: "model-draft-hand-edited"`) started from drafts a model generated against a pattern taken from those five, and he edited every one of them. The two labels are kept separate in `corpus-hw.json` because the split is a robustness check the post publishes alongside the pooled figures — the set is not all hand-written and is not described as such. The first language is not recorded in these files: fifteen emails from one author is too thin to support any claim about it.

The 15 AI items are the longest `kind: "ai"` items from the corpus of the earlier rewrite measurement, and they are published in this repository already, in [`../esl-email-2026-08/corpus.json`](../esl-email-2026-08/corpus.json). They are not duplicated here.

Two thresholds are scored for every item: `flag` at >=50% AI, the default convention in these tools' own interfaces, and `strict` at >=20%, the stricter reading some of them invite. Both are declared in `sample.json`.

## Run dates

The non-AI half was collected on **2026-08-15**. The AI half was carried over from the previous day's run, **2026-08-14**, and not re-scored. `results.csv` was regenerated wholesale for the current sample, so it stamps its own rebuild date, 2026-08-15, on all 120 rows; the `*.jsonl` collector logs carry the true per-call dates and are the file to read if the date matters.

## Files

| File | What it is |
|---|---|
| `sample.json` | The manifest: the 15 `hw-*` and 15 `ai-*` ids with word counts, the detector list, and the two thresholds. |
| `corpus-hw.json` | The 15 non-AI items verbatim, with `provenance` and `intent`. |
| `results.csv` | 120 rows, one per item per third-party detector: `item_id,kind,words,detector,score_ai_pct,verdict,below_min_length,run_date`. `verdict` is the tool's own wording. |
| `limato.jsonl` | Limato's own detector, one line per item. 60 lines: the 30 current items plus the 30 superseded `esl-*` items from the withdrawn run. |
| `zerogpt.jsonl`, `gptzero.jsonl`, `quillbot.jsonl`, `grammarly.jsonl` | The per-detector collector logs, unedited. Score fields only — the collectors projected the score out of each response and stored nothing else. They still hold the withdrawn `esl-*` run. |
| `score.js` | Every number on the page: false-positive and false-negative rates, overall accuracy, the >=80-word subset, coverage, and Wilson 95% confidence intervals. No dependencies, Node 22+. |

## Reproducing the tables

```bash
node score.js               # all tables, offline, from the three files above
node score.js --markdown    # same tables as markdown
node score.js --selftest    # assert the metric functions against fixtures
```

`score.js` reads only `sample.json`, `results.csv` and `limato.jsonl`, all from its own directory.

**A cosmetic wrinkle, not a fault:** `limato.jsonl` still carries the 30 superseded `esl-*` rows, deliberately, because the post cites them. They are not in `sample.json`, so a plain `node score.js` prints about 30 `WARNING: row for unknown item_id "esl-…" — ignored` lines before the first table. That is the script refusing to score rows it was not asked about. `node score.js 2>/dev/null` hides them.

The harness that made the runs is not published — the `*.jsonl` files are its verbatim output, and every published number is derived from them by the script above.

## The withdrawn earlier result

An earlier version of this study, run on 2026-08-14, used a different non-AI half: 30 "non-native" business email drafts, and it found false-positive rates of **63.3% (ZeroGPT), 100.0% (GPTZero), 76.7% (QuillBot), 80.0% (Grammarly) and 0.0% (Limato)** at >=50%.

That result has been withdrawn. Those 30 drafts were model-generated end to end — a model wrote every word, and no person wrote or edited any of them. Flagging them was the detectors working correctly, not a false positive, so the figures measure nothing about non-native writers. The corpus was replaced with the 15 human-produced items described above, and every number in the post and in `results.csv` comes from that replacement run.

The withdrawn scores are still recoverable, from the `esl-*` lines in the five `*.jsonl` logs. For 9 of those 150 item-by-detector cells (8 ZeroGPT, 1 GPTZero) only a repeat-run reading survived, most likely because the primary reading was lost to a quota wall mid-collection; the repeat reading was used rather than dropping the item.

One correction inside the withdrawn set still stands for anyone reading its raw lines: `esl-01` carried `provenance: "real"` until 2026-08-15. It is a demonstration draft written for an earlier post, not an email anyone sent, and it is labelled `constructed` in [`../esl-email-2026-08/corpus.json`](../esl-email-2026-08/corpus.json).

## What this data is and is not

Fifteen non-AI emails from one author with one first language. That is enough to say the detectors did **not** reproduce the mass flagging the withdrawn corpus appeared to show, and not enough to say anything about how any of them behave across first languages, regions or proficiency levels. Read the confidence intervals before the point estimates: at n=15, a 0/15 result still admits a true rate as high as 20.4%.

Everything here is one run per detector per item, at 64-86 words, on the dates above. Detectors are updated without notice; a re-run against today's models would not be expected to reproduce these numbers exactly.

## Reuse

Public data, free to cite or reuse. A link back to [the write-up](https://limato.app/blog/is-zerogpt-accurate/) is appreciated.
