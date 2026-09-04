import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { clock, dayLabel } from '../../core/dates';
import { CATEGORY_COLOR, Category } from '../../core/models';
import { IntakeStore } from '../../core/store';

@Component({
  selector: 'app-today',
  imports: [RouterLink],
  templateUrl: './today.html',
  styleUrl: './today.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TodayPage {
  protected readonly store = inject(IntakeStore);

  protected readonly label = computed(() => dayLabel(this.store.date()));

  protected readonly clock = clock;

  protected catColor(c: Category): string {
    return CATEGORY_COLOR[c];
  }

  /** Bar width, capped so an over-target day still reads as a full bar. */
  protected pct(ratio: number): number {
    return Math.min(100, Math.round(ratio * 100));
  }

  protected remove(id: string): void {
    void this.store.removeEntry(id);
  }
}
