import { ExtractedCitation, HallucinationResult } from './types';

const CURRENT_YEAR = 2026;
const MAX_SCC_VOLUME = 25;
const MAX_PAGE = 5000;
const MIN_YEAR = 1900;

export function detectHallucination(citation: ExtractedCitation): HallucinationResult {
  const { raw, pattern, year } = citation;

  // Rule 1: Future year
  if (year > CURRENT_YEAR) {
    return { isHallucinated: true, reason: `Future year ${year} — cannot exist` };
  }

  // Rule 4: Pre-modern date
  if (year > 0 && year < MIN_YEAR) {
    return { isHallucinated: true, reason: `Pre-1900 year ${year} — Indian law reports didn't exist` };
  }

  // Rule 2: Impossible SCC volume
  if (pattern === 'SCC' || pattern === 'SCR') {
    const volMatch = raw.match(/\)\s+(\d{1,2})\s+(?:SCC|SCR)/);
    if (volMatch) {
      const vol = parseInt(volMatch[1], 10);
      if (vol > MAX_SCC_VOLUME) {
        return { isHallucinated: true, reason: `Impossible volume ${vol} — max is ${MAX_SCC_VOLUME}` };
      }
    }
  }

  // Rule 3: Impossible page number
  const pageMatch = raw.match(/(\d{1,5})\s*$/);
  if (pageMatch) {
    const page = parseInt(pageMatch[1], 10);
    if (page > MAX_PAGE) {
      return { isHallucinated: false, reason: `Suspicious page ${page} > 5000 — verify with IK` };
    }
  }

  return { isHallucinated: false };
}

export function runPreFilter(citations: ExtractedCitation[]): Map<string, HallucinationResult> {
  const results = new Map<string, HallucinationResult>();
  for (const citation of citations) {
    results.set(citation.raw, detectHallucination(citation));
  }
  return results;
}
