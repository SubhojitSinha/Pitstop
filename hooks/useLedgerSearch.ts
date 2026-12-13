import { useEffect, useState } from 'react';
import type { LedgerService } from '@/db/services/LedgerService';
import type { LedgerRecord, SearchTotals } from '@/db/models/Report';
import type { DateRange } from '@/lib/periods';

const DEBOUNCE_MS = 250;

export interface LedgerSearchState {
  /** Matching rows (capped by the service). `null` until the first response for this search arrives. */
  results: LedgerRecord[] | null;
  /** True match count and sums, independent of the row cap. `null` until the first response. */
  totals: SearchTotals | null;
  /** A newer term is being fetched; `results`/`totals` may still hold the previous term's values. */
  loading: boolean;
  error: boolean;
}

interface Loaded {
  key: string;
  results: LedgerRecord[] | null;
  totals: SearchTotals | null;
  error: boolean;
}

/**
 * Debounced product-name search over a date range.
 * Returns `null` while there is nothing to search (empty term or no range yet) so the screen shows its normal
 * view; otherwise returns the search state. Responses for superseded terms are discarded.
 */
export function useLedgerSearch(
  service: LedgerService,
  range: DateRange | null,
  term: string
): LedgerSearchState | null {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const trimmed = term.trim();
  const start = range?.start;
  const end = range?.end;
  const key = trimmed && start && end ? `${start}|${end}|${trimmed}` : null;

  useEffect(() => {
    if (!key || !start || !end) {
      setLoaded(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const [results, totals] = await Promise.all([
          service.searchRecords({ start, end }, trimmed),
          service.searchTotals({ start, end }, trimmed),
        ]);
        if (!cancelled) setLoaded({ key, results, totals, error: false });
      } catch {
        if (!cancelled) setLoaded((prev) => ({ key, results: prev?.results ?? null, totals: prev?.totals ?? null, error: true }));
      }
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [service, start, end, trimmed, key]);

  if (!key) return null;
  return {
    results: loaded?.results ?? null,
    totals: loaded?.totals ?? null,
    loading: loaded?.key !== key,
    error: loaded?.key === key && loaded.error,
  };
}
