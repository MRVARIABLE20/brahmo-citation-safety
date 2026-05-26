import { supabase } from './supabase';
import { CitationStatus, VerificationResult } from './types';

const IK_BASE_URL = 'https://api.indiankanoon.org';

interface IKSearchDoc {
  tid: number;          // IK actual field name (not "docid")
  title: string;
  publishdate?: string; // "YYYY-MM-DD" — used to cross-check citation year
}

interface IKSearchResponse {
  docs?: IKSearchDoc[];
  found?: number | string;
}

interface IKDocMetaResponse {
  title?: string;
  citation?: string;
  court?: string;
  date?: string;
  numcitedby?: number;
}

/**
 * Search IK for a citation.
 * Strategy: IK's keyword search always returns thousands of results for any query,
 * so we can't use `found > 0` as a verification signal.
 * Instead:
 *   1. If we have the case name, search by first-party + year for precision.
 *   2. Check if any result matches both the correct year AND the first-party name.
 *   3. If no case name, we cannot reliably verify → return found=0 (UNVERIFIED).
 */
async function searchIK(
  citation: string,
  caseName?: string
): Promise<{ found: number; docId?: number; title?: string }> {
  const apiKey = process.env.INDIAN_KANOON_API_KEY;
  if (!apiKey) return { found: 0 };

  // Extract year from citation (e.g. "(2021) 10 SCC 1" → "2021")
  const yearMatch = citation.match(/\b(19|20)\d{2}\b/);
  const citationYear = yearMatch?.[0];

  // Without a case name, the keyword search is too noisy to verify accurately
  if (!caseName || !citationYear) return { found: 0 };

  // Extract first-party name (before "v." / "vs" / "versus")
  const party1Raw = caseName.match(/^(.+?)\s+(?:v\.?s?\.?\s+|versus\s+)/i)?.[1]?.trim() ?? caseName;
  // Strip short/common words, keep meaningful keywords (length > 3)
  const party1Keywords = party1Raw
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3);

  // Search: first-party name + year (e.g. "Siddharth 2021") for focused results
  const searchQuery = `${party1Raw} ${citationYear}`;

  const res = await fetch(`${IK_BASE_URL}/search/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Token ${apiKey}`,
    },
    body: new URLSearchParams({ formInput: searchQuery, pagenum: '0' }),
  });

  if (!res.ok) return { found: 0 };

  const data: IKSearchResponse = await res.json();
  const docs = data.docs ?? [];

  // Find a result that matches the citation year AND first-party keywords in the title
  const stripHtml = (s: string) => s.replace(/<[^>]+>/g, '').toLowerCase();

  const match = docs.find((d) => {
    if (!d.publishdate?.startsWith(citationYear)) return false;
    const titleClean = stripHtml(d.title);
    // At least one meaningful keyword from first party must appear in the IK title
    return party1Keywords.length === 0 || party1Keywords.some((kw) => titleClean.includes(kw));
  });

  if (!match) return { found: 0 };

  return { found: 1, docId: match.tid, title: match.title };
}

async function getDocMeta(docId: number): Promise<IKDocMetaResponse | null> {
  const apiKey = process.env.INDIAN_KANOON_API_KEY;
  if (!apiKey) return null;

  // IK docmeta endpoint requires POST (GET returns 405)
  const res = await fetch(`${IK_BASE_URL}/docmeta/${docId}/`, {
    method: 'POST',
    headers: { Authorization: `Token ${apiKey}` },
  });

  if (!res.ok) return null;
  return res.json();
}

async function getCached(citationText: string): Promise<VerificationResult | null> {
  const { data } = await supabase
    .from('verification_cache')
    .select('*')
    .eq('citation_text', citationText)
    .single();

  if (!data) return null;
  return {
    citation: data.citation_text,
    canonical: data.citation_text,
    status: data.status as CitationStatus,
    caseTitle: data.case_name ?? undefined,
    ikDocId: data.ik_doc_id ?? undefined,
  };
}

async function saveToCache(
  citationText: string,
  status: CitationStatus,
  ikDocId?: number,
  caseName?: string
): Promise<void> {
  await supabase.from('verification_cache').upsert(
    { citation_text: citationText, status, ik_doc_id: ikDocId ?? null, case_name: caseName ?? null, verified_at: new Date().toISOString() },
    { onConflict: 'citation_text' }
  );
}

/**
 * Check if a suggested case name (from LLM text) matches an IK-returned case title.
 * Lenient: only flags obvious mismatches where the first party's key words are absent.
 * Returns true (match) when in doubt to avoid false positives.
 */
export function titlesMatch(suggestedName: string, ikTitle: string): boolean {
  const party1Match = suggestedName.match(/^(.+?)\s+(?:v\.?s?\.?|versus)\s+/i);
  if (!party1Match) return true; // can't parse party1 — assume match

  const party1 = party1Match[1].toLowerCase().trim();
  const ikLower = ikTitle.toLowerCase();

  // Meaningful words: length > 3 filters "the", "of", "vs", "and"
  const keywords = party1.split(/\s+/).filter((w) => w.length > 3);
  if (keywords.length === 0) return true; // only short words — undecidable

  // At least one meaningful word from party1 must appear in the IK title
  return keywords.some((kw) => ikLower.includes(kw));
}

/** Apply NAME_MISMATCH when citation is found in IK but case name doesn't match LLM output. */
function applyNameCheck(
  status: CitationStatus,
  caseTitle: string | undefined,
  suggestedName: string | undefined
): CitationStatus {
  if (status !== 'VERIFIED' && status !== 'CORRECTED') return status;
  if (!suggestedName || !caseTitle) return status;
  return titlesMatch(suggestedName, caseTitle) ? status : 'NAME_MISMATCH';
}

export async function verifyCitation(
  citationText: string,
  canonical: string,
  preFilterHallucinated: boolean,
  suggestedName?: string
): Promise<VerificationResult> {
  // Cache keyed on canonical form (so "SCC Online" and "SCC OnLine" share a cache entry)
  const cacheKey = canonical || citationText;
  const cached = await getCached(cacheKey);
  if (cached) {
    const baseStatus = (cached.status === 'VERIFIED' && canonical !== citationText) ? 'CORRECTED' : cached.status;
    const status = applyNameCheck(baseStatus, cached.caseTitle, suggestedName);
    const reason = status === 'NAME_MISMATCH'
      ? `Citation exists in IK as “${cached.caseTitle}” — different from LLM’s “${suggestedName}”`
      : undefined;
    return { ...cached, citation: citationText, canonical, status, reason };
  }

  // Pre-filter caught it — mark REMOVED immediately, no IK API call
  if (preFilterHallucinated) {
    const result: VerificationResult = {
      citation: citationText,
      canonical,
      status: 'REMOVED',
      reason: 'Pre-filter: hallucinated (future year / impossible volume)',
    };
    await saveToCache(cacheKey, 'REMOVED');
    return result;
  }

  // Query Indian Kanoon using canonical form + case name for precise matching
  const { found, docId, title } = await searchIK(cacheKey, suggestedName);

  if (found > 0 && docId) {
    const meta = await getDocMeta(docId);
    const caseTitle = meta?.title ?? title;
    const citedByCount = meta?.numcitedby;
    const baseStatus: CitationStatus = canonical !== citationText ? 'CORRECTED' : 'VERIFIED';
    const status = applyNameCheck(baseStatus, caseTitle, suggestedName);
    const reason = status === 'NAME_MISMATCH'
      ? `Citation exists in IK as “${caseTitle}” — different from LLM’s “${suggestedName}”`
      : undefined;
    const result: VerificationResult = { citation: citationText, canonical, status, caseTitle, ikDocId: docId, citedByCount, reason };
    await saveToCache(cacheKey, 'VERIFIED', docId, caseTitle);
    return result;
  }

  // Not found in IK — pre-filter didn’t flag it → UNVERIFIED (might be real but not indexed)
  const result: VerificationResult = {
    citation: citationText,
    canonical,
    status: 'UNVERIFIED',
    reason: 'Not found in Indian Kanoon — may be real but not indexed',
  };
  await saveToCache(cacheKey, 'UNVERIFIED');
  return result;
}

export async function verifyCitationsParallel(
  citations: Array<{ raw: string; canonical: string; suggestedName?: string }>,
  preFilterMap: Map<string, boolean>
): Promise<VerificationResult[]> {
  return Promise.all(
    citations.map((c) => verifyCitation(c.raw, c.canonical, preFilterMap.get(c.raw) ?? false, c.suggestedName))
  );
}
