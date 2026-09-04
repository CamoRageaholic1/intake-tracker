export type Category = 'energy' | 'coffee' | 'soda';

export const CATEGORIES: readonly Category[] = ['energy', 'coffee', 'soda'];

export const CATEGORY_LABEL: Record<Category, string> = {
  energy: 'Energy',
  coffee: 'Coffee',
  soda: 'Soda',
};

/** TIA-598 strand colors from the shared palette, one per category. */
export const CATEGORY_COLOR: Record<Category, string> = {
  energy: 'var(--f2)',
  coffee: 'var(--f4)',
  soda: 'var(--f12)',
};

export interface CatalogDrink {
  id: string;
  brand: string;
  name: string;
  category: Category;
  servingOz: number;
  servingMl: number;
  caffeineMg: number;
  sugarG: number;
  calories: number | null;
  isEstimated: boolean;
  isPopular: boolean;
  sourceUrl: string;
  sourceNote: string;
  verifiedOn: string;
}

export interface LogEntry {
  id: string;
  catalogId: string | null;
  brand: string | null;
  name: string;
  category: Category;
  servingLabel: string;
  caffeineMg: number;
  sugarG: number;
  consumedDate: string;
  consumedTime: string;
  createdAt: string;
}

export interface NewLogEntry {
  catalogId?: string;
  brand?: string;
  name: string;
  category: Category;
  servingLabel: string;
  caffeineMg: number;
  sugarG: number;
  consumedDate: string;
  consumedTime: string;
}

export interface Settings {
  caffeineTargetMg: number;
  sugarTargetG: number;
}

export interface DaySummary {
  date: string;
  caffeineMg: number;
  sugarG: number;
  count: number;
}
