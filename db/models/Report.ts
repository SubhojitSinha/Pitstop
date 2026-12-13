import type { PeriodBucket } from './PeriodStats';

export interface ReportSummary {
  today: PeriodBucket;
  yesterday: PeriodBucket;
  thisWeek: PeriodBucket;
  lastWeek: PeriodBucket;
  thisMonth: PeriodBucket;
  lastMonth: PeriodBucket;
  last6Months: PeriodBucket;
  last12Months: PeriodBucket;
}

export interface DayTotal {
  date: string;
  qty: number;
  amount: number;
}

export interface MonthTotal {
  key: string; // 'YYYY-MM'
  qty: number;
  amount: number;
}

export interface LedgerRecord {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  price: number;
  totalPrice: number;
  time: string;
  /** ISO date (YYYY-MM-DD) of the entry. */
  date: string;
}

/** One past sale/purchase of a single product — shown in the entry-screen history panel. */
export interface ProductEntry {
  id: number;
  date: string;
  time: string;
  quantity: number;
  price: number;
}

/** Match count plus summed units and amount for a product search, independent of how many rows are displayed. */
export interface SearchTotals {
  count: number;
  qty: number;
  amount: number;
}
