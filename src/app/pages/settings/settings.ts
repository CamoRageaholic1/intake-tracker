import { ChangeDetectionStrategy, Component, afterNextRender, effect, inject, signal } from '@angular/core';

import { IntakeStore } from '../../core/store';

/** Chrome's install prompt event. Not in lib.dom, so declared here. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

@Component({
  selector: 'app-settings',
  templateUrl: './settings.html',
  styleUrl: './settings.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  protected readonly store = inject(IntakeStore);

  protected readonly caffeine = signal('');
  protected readonly sugar = signal('');
  protected readonly saved = signal(false);

  protected readonly installEvent = signal<BeforeInstallPromptEvent | null>(null);
  protected readonly standalone = signal(false);
  protected readonly ios = signal(false);

  constructor() {
    // Targets arrive after the first request, so mirror them into the inputs
    // whenever they change rather than reading them once.
    effect(() => {
      const s = this.store.settings();
      this.caffeine.set(String(s.caffeineTargetMg));
      this.sugar.set(String(s.sugarTargetG));
    });

    afterNextRender(() => {
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.installEvent.set(e as BeforeInstallPromptEvent);
      });
      const nav = navigator as Navigator & { standalone?: boolean };
      this.standalone.set(
        window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true,
      );
      this.ios.set(/iphone|ipad|ipod/i.test(navigator.userAgent));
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

  protected async install(): Promise<void> {
    const ev = this.installEvent();
    if (!ev) return;
    await ev.prompt();
    this.installEvent.set(null);
  }
}
