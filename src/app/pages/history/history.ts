import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { dayLabel, shiftIso, todayIso, weekdayLetter } from '../../core/dates';
import { DaySummary } from '../../core/models';
import { IntakeStore } from '../../core/store';

const DAYS = 14;

/* Chart geometry, in viewBox units. */
const W = 336;
const H = 150;
const BAR = 16;
const GAP = (W - DAYS * BAR) / DAYS;
const PLOT_H = 118;
const BASE_Y = 126;

interface Bar {
  date: string;
  x: number;
  y: number;
  h: number;
  over: boolean;
  letter: string;
  isToday: boolean;
}

@Component({
  selector: 'app-history',
  templateUrl: './history.html',
  styleUrl: './history.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryPage {
  private readonly store = inject(IntakeStore);
  private readonly router = inject(Router);

  protected readonly settings = this.store.settings;
  protected readonly days = signal<DaySummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);

  protected readonly W = W;
  protected readonly H = H;
  protected readonly baseY = BASE_Y;

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    const to = todayIso();
    const from = shiftIso(to, -(DAYS - 1));
    try {
      const rows = await this.store.summary(from, to);
      const byDate = new Map(rows.map((r) => [r.date, r]));
      const filled: DaySummary[] = [];
      for (let i = DAYS - 1; i >= 0; i -= 1) {
        const date = shiftIso(to, -i);
        filled.push(byDate.get(date) ?? { date, caffeineMg: 0, sugarG: 0, count: 0 });
      }
      this.days.set(filled);
    } catch {
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  /** Scale so the target line always sits inside the plot with headroom. */
  protected readonly scaleMax = computed(() => {
    const target = this.settings().caffeineTargetMg;
    const peak = Math.max(0, ...this.days().map((d) => d.caffeineMg));
    return Math.max(target * 1.15, peak * 1.05, 100);
  });

  protected readonly targetY = computed(
    () => BASE_Y - (this.settings().caffeineTargetMg / this.scaleMax()) * PLOT_H,
  );

  protected readonly bars = computed<Bar[]>(() => {
    const max = this.scaleMax();
    const target = this.settings().caffeineTargetMg;
    const today = todayIso();
    return this.days().map((d, i) => {
      const h = d.caffeineMg > 0 ? Math.max(2, (d.caffeineMg / max) * PLOT_H) : 0;
      return {
        date: d.date,
        x: i * (BAR + GAP) + GAP / 2,
        y: BASE_Y - h,
        h,
        over: d.caffeineMg > target,
        letter: weekdayLetter(d.date),
        isToday: d.date === today,
      };
    });
  });

  protected readonly newestFirst = computed(() => [...this.days()].reverse());

  protected readonly average = computed(() => {
    const logged = this.days().filter((d) => d.count > 0);
    if (logged.length === 0) return 0;
    return Math.round(logged.reduce((s, d) => s + d.caffeineMg, 0) / logged.length);
  });

  protected readonly daysOver = computed(
    () => this.days().filter((d) => d.caffeineMg > this.settings().caffeineTargetMg).length,
  );

  protected readonly BAR = BAR;

  protected label(iso: string): string {
    return dayLabel(iso);
  }

  protected open(date: string): void {
    void this.store.loadDay(date);
    void this.router.navigateByUrl('/');
  }
}
