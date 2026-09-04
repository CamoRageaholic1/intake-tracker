import { Injectable, signal } from '@angular/core';

/** Chrome's install prompt event. Not in lib.dom, so declared here. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice?: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Owns the install prompt for the whole app.
 *
 * Chrome fires `beforeinstallprompt` exactly once, early in the page's life,
 * usually before the user has navigated anywhere. A listener inside a page
 * component misses it whenever that page is not the first one rendered. So
 * the listener lives here, and the app shell injects this service at
 * bootstrap to make sure it is constructed before the event can fire.
 */
@Injectable({ providedIn: 'root' })
export class InstallService {
  readonly promptEvent = signal<BeforeInstallPromptEvent | null>(null);
  readonly installed = signal(false);
  readonly standalone = signal(false);
  readonly ios = signal(false);

  constructor() {
    if (typeof window === 'undefined') return;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.promptEvent.set(e as BeforeInstallPromptEvent);
    });
    window.addEventListener('appinstalled', () => {
      this.installed.set(true);
      this.promptEvent.set(null);
    });

    const nav = navigator as Navigator & { standalone?: boolean };
    this.standalone.set(
      window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true,
    );
    this.ios.set(/iphone|ipad|ipod/i.test(navigator.userAgent));
  }

  async install(): Promise<void> {
    const ev = this.promptEvent();
    if (!ev) return;
    await ev.prompt();
    this.promptEvent.set(null);
  }
}
