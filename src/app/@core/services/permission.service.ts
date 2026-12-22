import { Injectable, WritableSignal, computed, inject, signal } from '@angular/core';
import { BehaviorSubject, finalize } from 'rxjs';
import { ApiService } from '../api/api.service';
import { Auth_API } from '../api/api-config/auth';
import {
  MeResponse,
  PermissionAction,
  UserCapabilities,
  UserPermission,
} from '../models/permission.interface';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private _authService = inject(AuthService);
  private _api = inject(ApiService);
  private meRequestInFlight = false;

  private _permissions = signal<UserPermission[]>([]);
  private _capabilities = signal<UserCapabilities | null>(null);
  private _isAdmin = signal<boolean>(false);
  private _dashboards = signal<string[]>([]);
  private _modules = signal<string[]>([]);

  private refreshUserPermissions: WritableSignal<string[]> = signal<string[]>([]);
  permissions$ = new BehaviorSubject<string[]>([]);

  readonly isAdmin = computed(() => this._isAdmin());
  readonly capabilities = computed(() => this._capabilities());
  readonly dashboards = computed(() => this._dashboards());
  readonly modules = computed(() => this._modules());

  constructor() {
    if (this._authService.hasToken()) {
      const cached = this._authService.user;
      if (cached?.permissions) {
        this.loadFromMe(cached as MeResponse);
      }
    }
  }

  refreshMe(): void {
    if (!this._authService.hasToken() || this.meRequestInFlight) return;
    this.meRequestInFlight = true;

    this._api
      .get<any>(Auth_API.auth.me)
      .pipe(finalize(() => (this.meRequestInFlight = false)))
      .subscribe({
        next: (res: any) => {
          const ok = res?.isSuccess === true || res?.success === true;
          const me = res?.result ?? res?.data;
          if (!ok || !me) return;
          this._authService.setUser(me);
          this.loadFromMe(me);
        },
        error: (err) => console.error('Failed to refresh /me', err),
      });
  }

  loadFromMe(me: MeResponse): void {
    this._isAdmin.set(!!me?.isAdmin);
    this._permissions.set(me?.permissions ?? []);
    this._capabilities.set(me?.capabilities ?? null);
    this._dashboards.set(me?.dashboards ?? []);
    this._modules.set((me?.modules ?? []).map((m) => String(m).toLowerCase()));
    const legacy = this.buildLegacyPermissionStrings(me);
    this.refreshUserPermissions.set(legacy);
    this.permissions$.next(legacy);
  }


  private buildLegacyPermissionStrings(me: MeResponse): string[] {
    if (Array.isArray(me?.legacyKeys)) return [...me.legacyKeys];

    if (!me?.permissions) return [];
    const out: string[] = [];

    for (const p of me.permissions) {
      const route = p.routeName;
      if (p.canRead) out.push(`View_${route}`);
      if (p.canUpdate) out.push(`Update_${route}`);
      if (p.canDelete) out.push(`Delete_${route}`);
      if ((p as any).canAdd) out.push(`Add_${route}`);
    }

    return out;
  }

  clear(): void {
    this._isAdmin.set(false);
    this._permissions.set([]);
    this._capabilities.set(null);
    this._dashboards.set([]);
    this._modules.set([]);
    this.refreshUserPermissions.set([]);
    this.permissions$.next([]);
  }

  hasPermission(permissionOrRoute: string, action: PermissionAction = 'canRead'): boolean {
    if (this._isAdmin()) return true;
    if (!permissionOrRoute) return false;

    if (action === 'canRead' && this.refreshUserPermissions().includes(permissionOrRoute)) {
      return true;
    }

    if (this.isLegacyPermission(permissionOrRoute)) {
      return this.refreshUserPermissions().some((v) => v === permissionOrRoute);
    }

    const perm = this._permissions().find(
      (p) => p.routeName?.toLowerCase() === permissionOrRoute.toLowerCase()
    );
    return !!perm?.[action];
  }

  private isLegacyPermission(value: string): boolean {
    return /^(Add|Update|Delete|View|Print|Export|Search)_/.test(value);
  }

  hasAnyPermission(checks: string[]): boolean {
    return checks.some((c) => this.hasPermission(c));
  }

  hasAllPermissions(checks: string[]): boolean {
    return checks.every((c) => this.hasPermission(c));
  }

  hasModule(key: string): boolean {
    if (this._isAdmin()) return true;
    return !!key && this._modules().includes(key.toLowerCase());
  }


  hasCapability(key: keyof UserCapabilities): boolean {
    if (this._isAdmin()) return true;
    return !!this._capabilities()?.[key];
  }

  getUserPermissions() {
    return this.refreshUserPermissions();
  }

  updateUserPermissions(value: string[] | any): void {
    if (Array.isArray(value) && value.every((v) => typeof v === 'string')) {
      this.refreshUserPermissions.update(() => value);
      this.permissions$.next(value);
    }
  }
}