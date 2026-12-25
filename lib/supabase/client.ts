import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

let client: SupabaseClient | null = null;

/** The browser's Supabase client (signed in as the current user). */
export function supabase(): SupabaseClient {
  if (!client) client = createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return client;
}

/**
 * Runs a query and returns its data, or throws its error message. Database
 * functions raise short, user-facing messages, so they're shown as they are.
 */
export async function must<T>(q: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

/** Supabase returns at most 1,000 rows per request. */
const PAGE = 1000;

/**
 * Like `must`, but for lists that can pass 1,000 rows (customers, jobs):
 * fetches page after page until all rows are in. The query must have a stable
 * order (end it with a unique column such as `id`).
 */
export async function mustAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = await must(page(from, from + PAGE - 1));
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}
