import { Injectable, computed, inject, signal } from '@angular/core';

import { ApiError, ApiService } from './api';
import { shiftIso, todayIso } from './dates';
import { CatalogDrink, LogEntry, NewLogEntry, Settings } from './models';

const DEFAULT_SETTINGS: Settings = { caffeineTargetMg: 400, sugarTargetG: 50 };

/**
 * All app state as signals. Zoneless, so anything a template reads lives here.
 * The store owns the selected day, that day's entries, the catalog, and the
 * targets. Pages call the methods; nothing else touches the API.
 */
@Injectable({ providedIn: 'root' })
export class IntakeStore {
  private readonly api = inject(ApiService);

  readonly date = signal<string>(todayIso());
  readonly logs = signal<LogEntry[]>([]);
  readonly catalog = signal<CatalogDrink[]>([]);
  readonly settings = signal<Settings>(DEFAULT_SETTINGS);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  readonly isToday = computed(() => this.date() === todayIso());

  readonly caffeineTotal = computed(() =>
    round1(this.logs().reduce((sum, e) => sum + e.caffeineMg, 0)),
  );
  readonly sugarTotal = computed(() => round1(this.logs().reduce((sum, e) => sum + e.sugarG, 0)));

  readonly caffeineRatio = computed(() => this.caffeineTotal() / this.settings().caffeineTargetMg);
  readonly sugarRatio = computed(() => this.sugarTotal() / this.settings().sugarTargetG);

  readonly caffeineRemaining = computed(() =>
    Math.max(0, round1(this.settings().caffeineTargetMg - this.caffeineTotal())),
  );

  private catalogRequested = false;

  /** Called once by the shell. Loads targets and today's entries. */
  async init(): Promise<void> {
    await Promise.all([this.loadSettings(), this.loadDay(this.date())]);
  }

  async loadDay(date: string): Promise<void> {
    this.date.set(date);
    this.loading.set(true);
    this.error.set(null);
    try {
      this.logs.set(await this.api.logs(date));
    } catch (err) {
      this.fail(err);
    } finally {
      this.loading.set(false);
    }
  }

  prevDay(): Promise<void> {
    return this.loadDay(shiftIso(this.date(), -1));
  }

  nextDay(): Promise<void> {
    return this.loadDay(shiftIso(this.date(), 1));
  }

  goToday(): Promise<void> {
    return this.loadDay(todayIso());
  }

  /** The catalog rarely changes, so it is fetched once per session. */
  async ensureCatalog(): Promise<void> {
    if (this.catalogRequested) return;
    this.catalogRequested = true;
    try {
      this.catalog.set(await this.api.catalog());
    } catch (err) {
      this.catalogRequested = false;
      this.fail(err);
    }
  }

  async addEntry(entry: NewLogEntry): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const created = await this.api.createLog(entry);
      if (created.consumedDate === this.date()) {
        this.logs.update((list) =>
          [created, ...list].sort((a, b) => b.consumedTime.localeCompare(a.consumedTime)),
        );
      } else {
        await this.loadDay(created.consumedDate);
      }
      return true;
    } catch (err) {
      this.fail(err);
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  async removeEntry(id: string): Promise<void> {
    const before = this.logs();
    this.logs.set(before.filter((e) => e.id !== id));
    try {
      await this.api.deleteLog(id);
    } catch (err) {
      this.logs.set(before);
      this.fail(err);
    }
  }

  async loadSettings(): Promise<void> {
    try {
      this.settings.set(await this.api.settings());
    } catch (err) {
      this.fail(err);
    }
  }

  async saveSettings(next: Settings): Promise<boolean> {
    this.saving.set(true);
    this.error.set(null);
    try {
      this.settings.set(await this.api.saveSettings(next));
      return true;
    } catch (err) {
      this.fail(err);
      return false;
    } finally {
      this.saving.set(false);
    }
  }

  summary(from: string, to: string) {
    return this.api.summary(from, to);
  }

  dismissError(): void {
    this.error.set(null);
  }

  private fail(err: unknown): void {
    this.error.set(err instanceof ApiError ? err.message : 'Something went wrong');
  }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
