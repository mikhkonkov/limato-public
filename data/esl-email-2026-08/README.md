# Non-native email rewrite measurement — 2026-08-09

Raw data behind [What a Rewrite Model Actually Cuts From Non-Native English Email](https://limato.app/blog/esl-email-writing-data/).

60 email drafts were sent to Limato's rewrite API on 2026-08-09 and the inputs and outputs kept verbatim. Anyone can recompute every number on that page from these files.

## Files

| File | What it is |
|---|---|
| `corpus.json` | The 60 inputs. 40 items `kind: "esl"` (run through the `native` tone) and 20 items `kind: "ai"` (run through `humanize`). Each carries `plants` — the constructions deliberately written into it, which the survival metric grades against. |
| `raw.jsonl` | One JSON object per API call: `id`, `tone`, `before`, `after`, plus the response metadata. 60 lines, unedited. |
| `measure.js` | The metric definitions behind every table on the page: the construction regexes and the compression math, plus the code that prints the tables from `raw.jsonl`. No dependencies, Node 22+. |

## Reproducing the tables

```bash
node measure.js              # recompute all tables from raw.jsonl, offline, no API calls
node measure.js --selftest   # assert the metric functions against fixtures
```

The harness that made the 60 API calls is not published — `raw.jsonl` is its verbatim output, and every published number is derived from that file by the script above.

## What this data is and is not

The corpus is **constructed, not sampled**. Limato does not store user text ([privacy policy](https://limato.app/privacy.html)), so there was no pool of real non-native email to sample from. All 60 items were written for this measurement. One of them (`esl-01`) is a 126-word demonstration draft the founder wrote for [an earlier post](https://limato.app/blog/can-chatgpt-fix-esl-writing/) and reused here; it carried `provenance: "real"` until 2026-08-15, which was a mislabel — it is not an email he sent, and no item in this corpus is sampled from real mail.

That means the data supports claims about *what the model does to a draft containing a given construction* — and nothing about how often real non-native writers use it, or how any of it varies by first language, region, or proficiency. The results are pinned to two models (`gpt-4o-mini` for `native`, `gpt-5-mini` for `humanize`) and one prompt version, both on 2026-08-09.

## Reuse

Public data, free to cite or reuse. A link back to [the write-up](https://limato.app/blog/esl-email-writing-data/) is appreciated.
