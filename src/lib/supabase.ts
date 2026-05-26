import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

const isValidUrl = (u: string) => { try { return /^https?:\/\//.test(new URL(u).href); } catch { return false; } };

// Chainable stub — every method returns `this` so callers can chain freely.
// Terminal methods (order, single, maybeSingle) resolve with { data: null, error }.
const NO_DB = new Error('Supabase not configured');
function makeChain(): Record<string, unknown> {
  const result = Promise.resolve({ data: null, error: NO_DB });
  const chain: Record<string, unknown> = {
    select:      () => chain,
    insert:      () => chain,
    upsert:      () => chain,
    update:      () => chain,
    delete:      () => chain,
    eq:          () => chain,
    neq:         () => chain,
    is:          () => chain,
    in:          () => chain,
    order:       () => result,
    single:      () => result,
    maybeSingle: () => result,
    then:        result.then.bind(result),
    catch:       result.catch.bind(result),
  };
  return chain;
}

// When Supabase credentials are missing, return a stub that always signals "no data".
// All callers already have local fallbacks for this case.
export const supabase = isValidUrl(supabaseUrl)
  ? createClient(supabaseUrl, supabaseAnonKey)
  : ({ from: () => makeChain() } as unknown as ReturnType<typeof createClient>);
