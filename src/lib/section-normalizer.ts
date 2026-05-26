import { supabase } from './supabase';
import { SectionNormalizationResult } from './types';

interface MappingEntry {
  old: string;
  new_: string;
  oldAct: string;
  newAct: string;
}

// All 30 mappings as fallback (used when Supabase is unavailable)
const FALLBACK_MAPPINGS: MappingEntry[] = [
  { old: '302',      new_: '101',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '304A',     new_: '106',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '304B',     new_: '80',     oldAct: 'IPC', newAct: 'BNS' },
  { old: '304',      new_: '105',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '306',      new_: '108',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '307',      new_: '109',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '323',      new_: '115',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '326',      new_: '119',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '354',      new_: '74',     oldAct: 'IPC', newAct: 'BNS' },
  { old: '376',      new_: '63',     oldAct: 'IPC', newAct: 'BNS' },
  { old: '379',      new_: '303',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '384',      new_: '308',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '392',      new_: '309',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '406',      new_: '316',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '420',      new_: '318',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '467',      new_: '336',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '498A',     new_: '85',     oldAct: 'IPC', newAct: 'BNS' },
  { old: '499',      new_: '356',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '506',      new_: '351',    oldAct: 'IPC', newAct: 'BNS' },
  { old: '34',       new_: '3(5)',   oldAct: 'IPC', newAct: 'BNS' },
  { old: '120B',     new_: '61',     oldAct: 'IPC', newAct: 'BNS' },
  { old: '125',      new_: '144',    oldAct: 'CrPC', newAct: 'BNSS' },
  { old: '154',      new_: '173',    oldAct: 'CrPC', newAct: 'BNSS' },
  { old: '156(3)',   new_: '175(3)', oldAct: 'CrPC', newAct: 'BNSS' },
  { old: '167',      new_: '187',    oldAct: 'CrPC', newAct: 'BNSS' },
  { old: '437',      new_: '480',    oldAct: 'CrPC', newAct: 'BNSS' },
  { old: '438',      new_: '482',    oldAct: 'CrPC', newAct: 'BNSS' },
  { old: '439',      new_: '483',    oldAct: 'CrPC', newAct: 'BNSS' },
  { old: '482',      new_: '528',    oldAct: 'CrPC', newAct: 'BNSS' },
  { old: '65B',      new_: '63',     oldAct: 'IEA', newAct: 'BSA' },
];

const ACT_ALIASES: Record<string, string> = {
  IPC:  '(?:Indian Penal Code|IPC)',
  CrPC: '(?:Code of Criminal Procedure|CrPC)',
  IEA:  '(?:Indian Evidence Act|IEA)',
};

// In-memory cache — one load per process lifetime
let cachedRegexMap: Array<{ regex: RegExp; replacement: string; oldLabel: string; newLabel: string }> | null = null;

function buildRegexMap(mappings: MappingEntry[]) {
  // Sort longest section number first to avoid partial matches (304A before 304, 120B before 12)
  const sorted = [...mappings].sort((a, b) => b.old.length - a.old.length);
  return sorted.map(({ old, new_, oldAct, newAct }) => {
    const sectionEscaped = old.replace(/[()]/g, '\\$&');
    const actPattern = ACT_ALIASES[oldAct] ?? oldAct;
    return {
      regex: new RegExp(`Section\\s+${sectionEscaped}\\s+(?:of\\s+(?:the\\s+)?)?${actPattern}`, 'gi'),
      replacement: `Section ${new_} ${newAct}`,
      oldLabel: `Section ${old} ${oldAct}`,
      newLabel: `Section ${new_} ${newAct}`,
    };
  });
}

async function loadRegexMap() {
  if (cachedRegexMap) return cachedRegexMap;

  try {
    const { data, error } = await supabase
      .from('section_mappings')
      .select('old_section, new_section, old_act, new_act')
      .order('id');

    if (error || !data || data.length === 0) {
      cachedRegexMap = buildRegexMap(FALLBACK_MAPPINGS);
    } else {
      const mappings: MappingEntry[] = data.map((row: { old_section: string; new_section: string; old_act: string; new_act: string }) => ({
        // DB stores "Section 420 IPC" format — extract just the number
        old: row.old_section.replace(/^Section\s+/i, '').replace(/\s+\S+$/, '').trim(),
        new_: row.new_section.replace(/^Section\s+/i, '').replace(/\s+\S+$/, '').trim(),
        oldAct: row.old_act,
        newAct: row.new_act,
      }));
      cachedRegexMap = buildRegexMap(mappings);
    }
  } catch {
    cachedRegexMap = buildRegexMap(FALLBACK_MAPPINGS);
  }

  return cachedRegexMap;
}

export function clearMappingCache(): void {
  cachedRegexMap = null;
}

export async function normalizeSections(text: string): Promise<SectionNormalizationResult> {
  const regexMap = await loadRegexMap();
  let normalizedText = text;
  const conversions: Array<{ old: string; new_: string }> = [];

  for (const { regex, replacement, oldLabel, newLabel } of regexMap) {
    const before = normalizedText;
    normalizedText = normalizedText.replace(regex, replacement);
    if (normalizedText !== before) {
      conversions.push({ old: oldLabel, new_: newLabel });
    }
  }

  return { originalText: text, normalizedText, conversions };
}

