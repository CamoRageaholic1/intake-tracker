import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { nowHm } from '../../core/dates';
import { CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL, CatalogDrink, Category } from '../../core/models';
import { IntakeStore } from '../../core/store';

const MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function trimNum(n: number): string {
  return Number.isInteger(n) ? n.toString() : n.toFixed(1).replace(/\.0$/, '');
}

@Component({
  selector: 'app-add',
  templateUrl: './add.html',
  styleUrl: './add.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddPage {
  protected readonly store = inject(IntakeStore);
  private readonly router = inject(Router);

  protected readonly categories = CATEGORIES;
  protected readonly categoryLabel = CATEGORY_LABEL;
  protected readonly multipliers = MULTIPLIERS;

  protected readonly query = signal('');
  protected readonly cat = signal<Category | 'all'>('all');
  protected readonly selected = signal<CatalogDrink | null>(null);
  protected readonly multiplier = signal<number>(1);
  protected readonly time = signal(nowHm());

  protected readonly customMode = signal(false);
  protected readonly cName = signal('');
  protected readonly cCat = signal<Category>('coffee');
  protected readonly cServing = signal('');
  protected readonly cCaffeine = signal('');
  protected readonly cSugar = signal('');

  constructor() {
    void this.store.ensureCatalog();
  }

  protected readonly results = computed(() => {
    const q = this.query().trim().toLowerCase();
    const cat = this.cat();
    return this.store
      .catalog()
      .filter((d) => cat === 'all' || d.category === cat)
      .filter((d) => !q || `${d.brand} ${d.name}`.toLowerCase().includes(q))
      .sort(
        (a, b) =>
          Number(b.isPopular) - Number(a.isPopular) ||
          a.brand.localeCompare(b.brand) ||
          a.name.localeCompare(b.name),
      );
  });

  protected readonly preview = computed(() => {
    const d = this.selected();
    const m = this.multiplier();
    if (!d) return null;
    const base = `${trimNum(d.servingOz)} oz`;
    return {
      caffeineMg: round1(d.caffeineMg * m),
      sugarG: round1(d.sugarG * m),
      servingLabel: m === 1 ? base : `${base} × ${trimNum(m)}`,
    };
  });

  protected readonly customValid = computed(() => {
    const caff = Number(this.cCaffeine());
    const sug = Number(this.cSugar());
    return (
      this.cName().trim().length > 0 &&
      this.cServing().trim().length > 0 &&
      Number.isFinite(caff) && caff >= 0 && caff <= 2000 &&
      Number.isFinite(sug) && sug >= 0 && sug <= 1000
    );
  });

  protected catColor(c: Category): string {
    return CATEGORY_COLOR[c];
  }

  protected trim(n: number): string {
    return trimNum(n);
  }

  protected onQuery(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
  }

  protected onTime(e: Event): void {
    this.time.set((e.target as HTMLInputElement).value);
  }

  protected onField(sig: { set(v: string): void }, e: Event): void {
    sig.set((e.target as HTMLInputElement).value);
  }

  protected select(d: CatalogDrink): void {
    this.selected.set(d);
    this.multiplier.set(1);
    this.time.set(nowHm());
  }

  protected clear(): void {
    this.selected.set(null);
  }

  protected toggleCustom(): void {
    this.customMode.update((v) => !v);
    this.selected.set(null);
  }

  protected async logSelected(): Promise<void> {
    const d = this.selected();
    const p = this.preview();
    if (!d || !p || this.store.saving()) return;
    const ok = await this.store.addEntry({
      catalogId: d.id,
      brand: d.brand,
      name: d.name,
      category: d.category,
      servingLabel: p.servingLabel,
      caffeineMg: p.caffeineMg,
      sugarG: p.sugarG,
      consumedDate: this.store.date(),
      consumedTime: this.time() || nowHm(),
    });
    if (ok) void this.router.navigateByUrl('/');
  }

  protected async logCustom(): Promise<void> {
    if (!this.customValid() || this.store.saving()) return;
    const ok = await this.store.addEntry({
      name: this.cName().trim(),
      category: this.cCat(),
      servingLabel: this.cServing().trim(),
      caffeineMg: round1(Number(this.cCaffeine())),
      sugarG: round1(Number(this.cSugar())),
      consumedDate: this.store.date(),
      consumedTime: this.time() || nowHm(),
    });
    if (ok) void this.router.navigateByUrl('/');
  }
}
