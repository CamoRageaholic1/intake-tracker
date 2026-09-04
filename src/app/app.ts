import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { InstallService } from './core/install';
import { IntakeStore } from './core/store';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly store = inject(IntakeStore);
  // Injected here so the install prompt listener exists from the first frame.
  private readonly install = inject(InstallService);

  constructor() {
    void this.store.init();
  }
}
