import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';

import { InstallService } from '../../core/install';
import { IntakeStore } from '../../core/store';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.html',
  styleUrl: './settings.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  protected readonly store = inject(IntakeStore);
  protected readonly install = inject(InstallService);

  protected readonly caffeine = signal('');
  protected readonly sugar = signal('');
  protected readonly saved = signal(false);

  constructor() {
    // Targets arrive after the first request, so mirror them into the inputs
    // whenever they change rather than reading them once.
    effect(() => {
      const s = this.store.settings();
      this.caffeine.set(String(s.caffeineTargetMg));
      this.sugar.set(String(s.sugarTargetG));
    });
  }

  protected onField(sig: { set(v: string): void }, e: Event): void {
    sig.set((e.target as HTMLInputElement).value);
  }

  protected valid(): boolean {
    const c = Number(this.caffeine());
    const s = Number(this.sugar());
    return Number.isFinite(c) && c >= 1 && c <= 2000 && Number.isFinite(s) && s >= 1 && s <= 1000;
  }

  protected async save(): Promise<void> {
    if (!this.valid() || this.store.saving()) return;
    const ok = await this.store.saveSettings({
      caffeineTargetMg: Number(this.caffeine()),
      sugarTargetG: Number(this.sugar()),
    });
    this.saved.set(ok);
    if (ok) setTimeout(() => this.saved.set(false), 2500);
  }
}
