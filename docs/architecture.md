# Architecture: Citation Safety Engine

## Overview

A Next.js application that makes AI-generated Indian legal responses safe for lawyers by detecting hallucinated citations, verifying real ones via Indian Kanoon, and normalizing outdated statutory references.

---

## System Design

### Two-Path Response Model

Every lawyer query runs through two parallel paths:

```
Lawyer Query
    ├── Generic AI  → Raw LLM output (unverified)
    └── Enhanced AI → LLM output → Citation Pipeline → Annotated output
```

### Citation Pipeline (4 deterministic checks — no AI)

```
LLM Text
  │
  ▼
1. extractCitations()        — regex scan for all 6 Indian formats
  │
  ▼
2. detectHallucinations()    — rule-based pre-filter (year, volume, page)
  │
  ▼
3. verifyCitation()          — Indian Kanoon API (parallel, cached)
  │
  ▼
4. normalizeSections()       — IPC/CrPC/IEA → BNS/BNSS/BSA table lookup
  │
  ▼
Annotated Output + Report
```

---

## Key Decisions

### Why deterministic checks, not AI, for citation safety?
AI cannot reliably verify its own citations — it will hallucinate confirmations. Rule-based regex + a real legal database (Indian Kanoon) provides ground truth.

### Why parallel verification?
`Promise.all()` runs all Indian Kanoon API calls concurrently, reducing latency from O(n) serial to O(1) parallel for n citations.

### Why cache verification results?
Indian Kanoon charges per API call. Caching in `verification_cache` (Supabase) avoids repeated lookups for the same citation across queries.

### Why UNVERIFIED ≠ REMOVED?
"Not found in IK" does not mean hallucinated — some real cases are not indexed. The pre-filter catches impossible citations (future year, impossible volume). Only pre-filter failures become `❌ REMOVED`.

### Why IPC→BNS normalization?
India replaced IPC/CrPC/IEA with BNS/BNSS/BSA in 2023. LLMs trained on older data still output old section numbers. The normalizer converts them using a deterministic lookup table of all 30 mappings.

---

## Database Schema

| Table | Purpose |
|---|---|
| `citation_patterns` | 6 regex patterns for Indian citation formats |
| `section_mappings` | 30 old→new section mappings |
| `verification_cache` | Cached IK API results (VERIFIED / NOT_FOUND / UNVERIFIED) |

---

## API Routes

| Route | Method | Purpose |
|---|---|---|
| `/api/llm` | POST | Get generic + enhanced LLM responses |
| `/api/citation-check` | POST | Extract, pre-filter, verify, annotate |
| `/api/normalize-sections` | POST | Convert old IPC/CrPC/IEA sections |
| `/api/indian-kanoon` | GET | Proxy for IK search + docmeta |

---

## Citation Status Legend

| Badge | Meaning |
|---|---|
| ✅ VERIFIED | Found in Indian Kanoon, title confirmed |
| ⚠️ CORRECTED | Citation text fixed (e.g., wrong page number) |
| ⚠️ UNVERIFIED | Not in IK but pre-filter didn't catch it — may be real |
| ❌ REMOVED | Pre-filter flagged as hallucinated (future year / impossible volume) |
