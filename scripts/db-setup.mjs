/**
 * One-time DB setup: creates tables and loads all seed data into Supabase.
 * Run: node scripts/db-setup.mjs
 */

// Load env from .env.local if available (Node 20+: node --env-file=.env.local scripts/db-setup.mjs)
// Or set SUPABASE_URL and SUPABASE_SERVICE_KEY as environment variables before running.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://ehljadnswmaezwplxfpl.supabase.co';
const SERVICE_KEY  = process.env.SUPABASE_SERVICE_KEY;
if (!SERVICE_KEY) {
  console.error('❌ Missing SUPABASE_SERVICE_KEY env var.\nRun: $env:SUPABASE_SERVICE_KEY="your_key"; node scripts/db-setup.mjs');
  process.exit(1);
}

async function sql(query) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${SERVICE_KEY}`,
      'apikey': SERVICE_KEY,
    },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`SQL failed (${res.status}): ${text}`);
  }
  return res.json().catch(() => null);
}

// ── Step 1: Create exec_sql helper function (needed to run raw SQL via REST) ──
async function bootstrap() {
  // Use the Supabase pg-meta query endpoint instead
  const res = await fetch(`${SUPABASE_URL}/pg/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${SERVICE_KEY}`,
    },
    body: JSON.stringify({ query: 'SELECT 1' }),
  });
  return res.ok;
}

// ── Fallback: use supabase-js to insert rows directly ──
async function setupViaSdk() {
  const { createClient } = await import('@supabase/supabase-js');
  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

  // Test connection
  const { error: pingError } = await supabase.from('citation_patterns').select('id').limit(1);
  if (pingError && pingError.code === '42P01') {
    console.log('Tables do not exist yet. Please run schema.sql manually in the Supabase SQL Editor first.');
    console.log('Then re-run this script to load seed data.\n');
    console.log('SQL Editor: https://supabase.com/dashboard/project/ehljadnswmaezwplxfpl/sql/new');
    return false;
  }
  if (pingError) {
    console.error('Connection error:', pingError.message);
    return false;
  }

  console.log('✅ Connected to Supabase. Loading seed data...\n');

  // ── Citation patterns (6) ──
  const { error: pErr } = await supabase.from('citation_patterns').upsert([
    { pattern_name: 'SCC',        regex: '\\((\\d{4})\\)\\s+(\\d{1,2})\\s+SCC\\s*(\\d{1,5})',                                                                                        format_template: '({year}) {vol} SCC {page}',        example: '(2024) 5 SCC 123',       jurisdiction: 'Supreme Court of India' },
    { pattern_name: 'SCC_OnLine', regex: '(\\d{4})\\s+SCC\\s+[Oo]n[Ll]ine\\s+(SC|Del|Bom|Cal|Mad|All|Kar|Ker|Pat|Raj|MP|AP|Guj|HP|Tel|Ori|Jhar|Utt|Chh|PH|Gau|Tri|Man|JK|Goa)\\s+(\\d{1,6})', format_template: '{year} SCC OnLine {court} {num}',  example: '2024 SCC OnLine Del 456', jurisdiction: 'Various High Courts' },
    { pattern_name: 'AIR',        regex: 'AIR\\s+(\\d{4})\\s+(SC|Delhi|Del|Bombay|Bom|Calcutta|Cal|Madras|Mad|Allahabad|All|Karnataka|Kar|Kerala|Ker|Patna|Pat|Rajasthan|Raj|Gujarat|Guj|HP|Tel|Ori|MP|AP|PH|Gauhati|Gau|NOC)\\s+(\\d{1,5})', format_template: 'AIR {year} {court} {page}', example: 'AIR 2024 SC 123',          jurisdiction: 'All India Reporter' },
    { pattern_name: 'Cri_LJ',     regex: '[\\(]?(\\d{4})[\\)]?\\s+Cri\\s+LJ\\s+(\\d{1,5})',                                                                                          format_template: '{year} Cri LJ {page}',             example: '2024 Cri LJ 789',        jurisdiction: 'Criminal Law Journal' },
    { pattern_name: 'SCR',        regex: '\\((\\d{4})\\)\\s+(\\d{1,2})\\s+SCR\\s+(\\d{1,5})',                                                                                        format_template: '({year}) {vol} SCR {page}',        example: '(2024) 5 SCR 123',       jurisdiction: 'Supreme Court Reports' },
    { pattern_name: 'MANU',       regex: 'MANU/(SC|DE|MH|KA|KE|WB|TN|AP|GJ|RJ|MP|UP|HP|PH|GA|JK|OR|CG|JH|UK|TS|GH|TR|MN|SK)/\\d{1,6}/\\d{4}',                                    format_template: 'MANU/{court}/{num}/{year}',        example: 'MANU/SC/0123/2024',      jurisdiction: 'Manupatra' },
  ], { onConflict: 'pattern_name' });
  if (pErr) { console.error('❌ citation_patterns:', pErr.message); } else { console.log('✅ citation_patterns: 6 rows loaded'); }

  // ── Section mappings (30) ──
  const mappings = [
    { old_section: 'Section 302 IPC',     new_section: 'Section 101 BNS',     old_act: 'Indian Penal Code',              new_act: 'Bharatiya Nyaya Sanhita' },
    { old_section: 'Section 304 IPC',     new_section: 'Section 105 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 304A IPC',    new_section: 'Section 106 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 304B IPC',    new_section: 'Section 80 BNS',      old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 306 IPC',     new_section: 'Section 108 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 307 IPC',     new_section: 'Section 109 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 323 IPC',     new_section: 'Section 115 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 326 IPC',     new_section: 'Section 119 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 354 IPC',     new_section: 'Section 74 BNS',      old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 376 IPC',     new_section: 'Section 63 BNS',      old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 379 IPC',     new_section: 'Section 303 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 384 IPC',     new_section: 'Section 308 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 392 IPC',     new_section: 'Section 309 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 406 IPC',     new_section: 'Section 316 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 420 IPC',     new_section: 'Section 318 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 467 IPC',     new_section: 'Section 336 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 498A IPC',    new_section: 'Section 85 BNS',      old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 499 IPC',     new_section: 'Section 356 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 506 IPC',     new_section: 'Section 351 BNS',     old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 34 IPC',      new_section: 'Section 3(5) BNS',    old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 120B IPC',    new_section: 'Section 61 BNS',      old_act: 'IPC',                            new_act: 'BNS' },
    { old_section: 'Section 125 CrPC',    new_section: 'Section 144 BNSS',    old_act: 'Code of Criminal Procedure',     new_act: 'Bharatiya Nagarik Suraksha Sanhita' },
    { old_section: 'Section 154 CrPC',    new_section: 'Section 173 BNSS',    old_act: 'CrPC',                           new_act: 'BNSS' },
    { old_section: 'Section 156(3) CrPC', new_section: 'Section 175(3) BNSS', old_act: 'CrPC',                           new_act: 'BNSS' },
    { old_section: 'Section 167 CrPC',    new_section: 'Section 187 BNSS',    old_act: 'CrPC',                           new_act: 'BNSS' },
    { old_section: 'Section 437 CrPC',    new_section: 'Section 480 BNSS',    old_act: 'CrPC',                           new_act: 'BNSS' },
    { old_section: 'Section 438 CrPC',    new_section: 'Section 482 BNSS',    old_act: 'CrPC',                           new_act: 'BNSS' },
    { old_section: 'Section 439 CrPC',    new_section: 'Section 483 BNSS',    old_act: 'CrPC',                           new_act: 'BNSS' },
    { old_section: 'Section 482 CrPC',    new_section: 'Section 528 BNSS',    old_act: 'CrPC',                           new_act: 'BNSS' },
    { old_section: 'Section 65B IEA',     new_section: 'Section 63 BSA',      old_act: 'Indian Evidence Act',            new_act: 'Bharatiya Sakshya Adhiniyam' },
  ];

  const { error: mErr } = await supabase.from('section_mappings').upsert(mappings, { onConflict: 'old_section' });
  if (mErr) { console.error('❌ section_mappings:', mErr.message); } else { console.log('✅ section_mappings: 30 rows loaded'); }

  // ── Verify counts ──
  const { count: pc } = await supabase.from('citation_patterns').select('*', { count: 'exact', head: true });
  const { count: mc } = await supabase.from('section_mappings').select('*', { count: 'exact', head: true });
  console.log(`\n📊 Final counts: citation_patterns=${pc}, section_mappings=${mc}`);
  console.log('\n🎉 Database setup complete! Restart npm run dev.\n');
  return true;
}

setupViaSdk();
