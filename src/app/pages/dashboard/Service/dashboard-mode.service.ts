import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type DashboardMode = 1 | 2 | 3;

@Injectable({ providedIn: 'root' })
export class DashboardModeService {
  private _mode$ = new BehaviorSubject<DashboardMode | null>(null);
  readonly mode$ = this._mode$.asObservable();

  getCurrentMode(): DashboardMode | null {
    return this._mode$.value;
  }

  setMode(mode: DashboardMode): void {
    this._mode$.next(mode);
  }

  setFromDashboardName(name?: string | null): void {
    const modes: Record<string, DashboardMode> = {
      litigation: 1,
      corporate: 2,
      manager: 3,
    };

    const mode = modes[String(name ?? '').toLowerCase()];
    if (mode) this.setMode(mode);
  }

  setFromDefault(value: unknown): void {
    const asNumber = Number(value);
    if ([1, 2, 3].includes(asNumber)) {
      this.setMode(asNumber as DashboardMode);
      return;
    }
    this.setFromDashboardName(value as string);
  }
}