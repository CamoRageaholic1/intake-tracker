import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { CatalogDrink, DaySummary, LogEntry, NewLogEntry, Settings } from './models';

/** Thrown by every API call so the store can show one honest message. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly offline: boolean,
  ) {
    super(message);
  }
}

function toApiError(err: unknown): ApiError {
  if (err instanceof HttpErrorResponse) {
    const offline = err.status === 0;
    const body = err.error as { error?: string } | null;
    const message = offline
      ? 'No connection. Your change was not saved.'
      : (body && typeof body.error === 'string' ? body.error : `Request failed (${err.status})`);
    return new ApiError(message, err.status, offline);
  }
  return new ApiError('Something went wrong', 0, false);
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  private async call<T>(p: Promise<T>): Promise<T> {
    try {
      return await p;
    } catch (err) {
      throw toApiError(err);
    }
  }

  catalog(): Promise<CatalogDrink[]> {
    return this.call(firstValueFrom(this.http.get<CatalogDrink[]>('/api/catalog')));
  }

  logs(date: string): Promise<LogEntry[]> {
    return this.call(firstValueFrom(this.http.get<LogEntry[]>('/api/logs', { params: { date } })));
  }

  createLog(entry: NewLogEntry): Promise<LogEntry> {
    return this.call(firstValueFrom(this.http.post<LogEntry>('/api/logs', entry)));
  }

  deleteLog(id: string): Promise<void> {
    return this.call(firstValueFrom(this.http.delete<void>(`/api/logs/${encodeURIComponent(id)}`)));
  }

  settings(): Promise<Settings> {
    return this.call(firstValueFrom(this.http.get<Settings>('/api/settings')));
  }

  saveSettings(s: Settings): Promise<Settings> {
    return this.call(firstValueFrom(this.http.put<Settings>('/api/settings', s)));
  }

  summary(from: string, to: string): Promise<DaySummary[]> {
    return this.call(
      firstValueFrom(this.http.get<DaySummary[]>('/api/summary', { params: { from, to } })),
    );
  }
}
