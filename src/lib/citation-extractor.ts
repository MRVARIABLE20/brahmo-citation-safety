import { supabase } from './supabase';
import { ExtractedCitation } from './types';

// Comprehensive court code lists — covers all major Indian HCs
// SCC OnLine: all reportable High Courts + Supreme Court
const SCC_ONLINE_COURTS = 'SC|Del|Bom|Cal|Mad|All|Kar|Ker|Pat|Raj|MP|AP|Guj|HP|Tel|Ori|Jhar|Utt|Chh|PH|Gau|Tri|Man|JK|Goa';
// AIR: abbreviations AND full names (LLMs often write full names)
const AIR_COURTS = 'SC|Delhi|Del|Bombay|Bom|Calcutta|Cal|Madras|Mad|Allahabad|All|Karnataka|Kar|Kerala|Ker|Patna|Pat|Rajasthan|Raj|Gujarat|Guj|Himachal Pradesh|HP|Telangana|Tel|Orissa|Odisha|Ori|MP|AP|PH|Gauhati|Gau|NOC';
// MANU: all major court codes used by Manupatra
const MANU_COURTS = 'SC|DE|MH|KA|KE|WB|TN|AP|GJ|RJ|MP|UP|HP|PH|GA|JK|OR|CG|JH|UK|TS|GH|TR|MN|SK';

// Fallback hardcoded patterns (used when DB is unavailable)
const FALLBACK_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: 'SCC',        regex: /\((\d{4})\)\s+(\d{1,2})\s+SCC\s*(\d{1,5})/g },
  { name: 'SCC_OnLine', regex: new RegExp(`(\\d{4})\\s+SCC\\s+[Oo]n[Ll]ine\\s+(${SCC_ONLINE_COURTS})\\s+(\\d{1,6})`, 'g') },
  { name: 'AIR',        regex: new RegExp(`AIR\\s+(\\d{4})\\s+(${AIR_COURTS})\\s+(\\d{1,5})`, 'g') },
  { name: 'Cri_LJ',    regex: /[\(]?(\d{4})[\)]?\s+Cri\s+LJ\s+(\d{1,5})/g },
  { name: 'SCR',        regex: /\((\d{4})\)\s+(\d{1,2})\s+SCR\s+(\d{1,5})/g },
  { name: 'MANU',       regex: new RegExp(`MANU\\/(${MANU_COURTS})\\/\\d{1,6}\\/\\d{4}`, 'g') },
];

// In-memory cache — loaded once per server process, reloaded if DB updates
let cachedPatterns: Array<{ name: string; regex: RegExp }> | null = null;

async function loadPatterns(): Promise<Array<{ name: string; regex: RegExp }>> {
  if (cachedPatterns) return cachedPatterns;

  try {
    const { data, error } = await supabase
      .from('citation_patterns')
      .select('pattern_name, regex')
      .order('id');

    if (error || !data || data.length === 0) {
      cachedPatterns = FALLBACK_PATTERNS;
    } else {
      cachedPatterns = data.map((row: { pattern_name: string; regex: string }) => ({
        name: row.pattern_name,
        regex: new RegExp(row.regex, 'gi'),
      }));
    }
  } catch {
    cachedPatterns = FALLBACK_PATTERNS;
  }

  return cachedPatterns;
}

// Expose for testing / hot-reload
export function clearPatternCache(): void {
  cachedPatterns = null;
}

/**
 * Normalize a raw citation to its canonical form.
 * If the raw text has format errors (wrong capitalization, missing space, wrong court code),
 * this returns the corrected string — the verifier uses this for IK lookup
 * and marks the citation as CORRECTED if it differs from raw.
 */
// Full court name → standard abbreviation for AIR citations
// LLMs often write "Bombay" instead of "Bom", "Calcutta" instead of "Cal", etc.
const AIR_COURT_MAP: Record<string, string> = {
  'Delhi': 'Del',
  'Bombay': 'Bom',
  'Calcutta': 'Cal',
  'Madras': 'Mad',
  'Allahabad': 'All',
  'Karnataka': 'Kar',
  'Kerala': 'Ker',
  'Patna': 'Pat',
  'Rajasthan': 'Raj',
  'Gujarat': 'Guj',
  'Himachal Pradesh': 'HP',
  'Telangana': 'Tel',
  'Orissa': 'Ori',
  'Odisha': 'Ori',
  'Gauhati': 'Gau',
};

export function canonicalizeCitation(raw: string, patternName: string): string {
  let c = raw;
  switch (patternName) {
    case 'SCC':
      // "(2023) 5 SCC123" → "(2023) 5 SCC 123"
      c = c.replace(/SCC(\d)/, 'SCC $1');
      break;
    case 'SCC_OnLine':
      // "SCC Online" / "SCC online" → "SCC OnLine"
      c = c.replace(/SCC\s+[Oo]n[Ll]ine/i, 'SCC OnLine');
      break;
    case 'AIR':
      // Replace full court names with standard abbreviations
      for (const [full, abbr] of Object.entries(AIR_COURT_MAP)) {
        c = c.replace(new RegExp(`\\b${full}\\b`), abbr);
      }
      break;
    default:
      break;
  }
  return c;
}

// Module-level helpers for extractSuggestedCaseName
const _ABBREV_BEFORE_DOT = /\b(?:v|vs|sec|art|no|etc|vol|dr|mr|mrs|sr|jr|st|dept|co|corp|ltd|inc|cri)\s*$/i;
const _PARTY1_NOISE = new Set(['in', 'the', 'as', 'see', 're', 'also', 'and', 'per', 'from', 'by', 'held', 'under', 'where', 'that', 'this', 'or', 'with', 'of']);

/**
 * Attempt to extract the Indian case name ("X v. Y") from text immediately
 * before a citation. Used for case title cross-verification with IK results.
 * Returns undefined when no "Party v. Party" pattern is found nearby.
 */
export function extractSuggestedCaseName(text: string, citationIndex: number): string | undefined {
  const before = text.slice(Math.max(0, citationIndex - 150), citationIndex);

  // Find the last REAL sentence break — '. ' NOT preceded by an abbreviation like 'v.'
  let sentenceBreak = -1;
  let dotIdx = before.indexOf('. ');
  while (dotIdx >= 0) {
    if (!_ABBREV_BEFORE_DOT.test(before.slice(0, dotIdx))) sentenceBreak = dotIdx;
    dotIdx = before.indexOf('. ', dotIdx + 1);
  }
  // Newlines also count as sentence breaks
  const nlPos   = before.lastIndexOf('\n');
  const breakAt = Math.max(sentenceBreak >= 0 ? sentenceBreak + 2 : -1, nlPos >= 0 ? nlPos + 1 : -1);
  const fragment = (breakAt > 0 ? before.slice(breakAt) : before).trim();

  // Find the last " v. " / " vs. " / " v " / " versus " separator in the fragment
  const vIdx = Math.max(
    fragment.lastIndexOf(' v. '),
    fragment.lastIndexOf(' v '),
    fragment.lastIndexOf(' vs. '),
    fragment.lastIndexOf(' vs '),
    fragment.lastIndexOf(' versus '),
  );
  if (vIdx < 0) return undefined;

  // party1: last run of capitalized words before the separator
  const beforeV    = fragment.slice(0, vIdx);
  const capMatches = [...beforeV.matchAll(/[A-Z][A-Za-z.'&-]+(?:\s+[A-Z][A-Za-z.'&-]+)*/g)];
  if (capMatches.length === 0) return undefined;
  const rawParty1  = capMatches[capMatches.length - 1][0].trim();

  // Strip leading prepositions/conjunctions (e.g. "In", "The", "As")
  const p1Words = rawParty1.split(/\s+/);
  while (p1Words.length > 0 && _PARTY1_NOISE.has(p1Words[0].toLowerCase())) p1Words.shift();
  const party1 = p1Words.join(' ');
  if (!party1) return undefined;

  // party2: words after the separator (max 4 additional words allowed)
  const sepStr = fragment.slice(vIdx + 1).match(/^(?:v\.?\s+|vs\.?\s+|versus\s+)/)?.[0] ?? ' ';
  const afterV = fragment.slice(vIdx + 1 + sepStr.length).trim();
  const party2 = afterV.match(/^([A-Z][A-Za-z.'&-]+(?:\s+[A-Za-z.'&-]+){0,3})/)?.[1]?.trim() ?? '';
  if (!party2) return undefined;

  const name = `${party1} v. ${party2}`;
  return name.length > 6 ? name : undefined;
}

export async function extractCitations(text: string): Promise<ExtractedCitation[]> {
  const patterns = await loadPatterns();
  const results: ExtractedCitation[] = [];
  const seen = new Set<string>();

  for (const { name, regex } of patterns) {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const raw = match[0].trim();
      if (seen.has(raw)) continue;
      seen.add(raw);

      // MANU format: MANU/COURT/DOCNUM/YEAR — year is the last segment, not match[1]
      // For all other patterns, match[1] is always the year
      let year: number;
      if (name === 'MANU') {
        const parts = raw.split('/');
        year = parts.length >= 4 ? (parseInt(parts[3], 10) || 0) : 0;
      } else {
        year = match[1] ? parseInt(match[1], 10) : 0;
      }
      const canonical = canonicalizeCitation(raw, name);
      const suggestedName = extractSuggestedCaseName(text, match.index);

      results.push({ raw, canonical, pattern: name, year, index: match.index, suggestedName });
    }
  }

  results.sort((a, b) => a.index - b.index);
  return results;
}

