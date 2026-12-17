import { HttpClient } from '@angular/common/http';
import { Injectable, WritableSignal, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '@core/api/api.service';
import { USER } from '@core/utilities/defines';
import { jwtDecode } from 'jwt-decode';
import { Observable, tap } from 'rxjs';
import { UserProfileDto } from 'src/app/pages/profile/interface/user-profile.interface';
import { mapProfile } from 'src/app/pages/profile/interface/profile.mapper';
import { DashboardModeService } from 'src/app/pages/dashboard/Service/dashboard-mode.service';
import { Auth_API } from '../api/api-config/auth';
import { DecodedToken } from '../models/decodedToken.interface';
import { StorageService } from './storage.service';
import { AuthSyncMessage, AuthSyncService } from './auth-sync.service';
import { environment } from 'src/environments/environment';

export interface PkcePair {
  codeChallenge: string;
  codeVerifier: string;
}

export interface LoginCredentials {
  username: string;
  password: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private _storage = inject(StorageService);
  private _api = inject(ApiService);
  private _router = inject(Router);
  private _storageService = inject(StorageService);
  private _authSync = inject(AuthSyncService);
  private _http = inject(HttpClient);
  private _dashboardMode = inject(DashboardModeService);
  readonly redirectUri = `${window.location.origin}/auth/callback`;

  private readonly TENANT_KEY = 'tenant_subdomain';

  user: any;
  private _accessToken = signal<string | null>(null);

  private _codeVerifier: string | null = null;
  private _codeChallenge: string | null = null;

  private _loginCredentials: LoginCredentials | null = null;

  private userProfile: WritableSignal<UserProfileDto> = signal<UserProfileDto>(
    {} as UserProfileDto,
  );

  constructor() {
    const storedToken = this._storage.getSession<string>('accessToken');
    if (storedToken) this._accessToken.set(storedToken);

    this.user = this._storage.getLocal(USER) || null;
    if (this.user) this.applyUserToProfile(this.user);

    this._authSync.messages$.subscribe((msg) => this.handleSyncMessage(msg));
    if (!storedToken) this._authSync.post({ type: 'request-session' });
  }

  private handleSyncMessage(msg: AuthSyncMessage): void {
    switch (msg.type) {
      case 'logout':
        if (this.hasToken()) this.logout({ broadcast: false });
        break;

      case 'request-session': {
        const token = this.getAccessToken();
        if (token) {
          this._authSync.post({
            type: 'session',
            accessToken: token,
            refreshToken: this.getRefreshToken(),
          });
        }
        break;
      }

      case 'session':
        this.adoptSession(msg.accessToken, msg.refreshToken);
        break;
    }
  }

  private adoptSession(accessToken: string, refreshToken: string | null): void {
    if (!accessToken || accessToken === this.getAccessToken()) return;

    const hadSession = this.hasToken();
    const previousUser = this.getCurrentUserId();

    this.setTokens(accessToken, refreshToken ?? undefined, { broadcast: false });

    const sameUser =
      hadSession && String(previousUser) === String(this.getCurrentUserId());
    if (!sameUser) window.location.reload();
  }

  setTenantSubdomain(subdomain: string): void {
    const clean = (subdomain ?? '').trim().toLowerCase();
    if (clean) {
      this._storage.setLocal(this.TENANT_KEY, clean);
    }
  }

  getTenantSubdomain(): string {
    return (
      this._storage.getLocal<string>(this.TENANT_KEY) ??
      environment.subDomain ??
      ''
    );
  }

  clearTenantSubdomain(): void {
    this._storage.removeLocal(this.TENANT_KEY);
  }

  setUser(user: any): void {
    this.user = user;
    this._storage.setLocal(USER, user);
    this.applyUserToProfile(user);
  }
  private applyUserToProfile(me: any): void {
    this.updateUserProfile(mapProfile(me));
    this._dashboardMode.setFromDefault(me?.defaultDashboard);
  }

  getUserProfile(): UserProfileDto {
    return this.userProfile();
  }

  updateUserProfile(value: Partial<UserProfileDto>): void {
    this.userProfile.update((prev) => ({ ...prev, ...value }));
  }

  setLoginCredentials(creds: LoginCredentials): void {
    this._loginCredentials = creds;
  }

  getLoginCredentials(): LoginCredentials | null {
    return this._loginCredentials;
  }

  clearLoginCredentials(): void {
    this._loginCredentials = null;
  }

  generatePkcePair(): Observable<any> {
    return this._api.get<any>(Auth_API.auth.generatePkcePair).pipe(
      tap((res: any) => {
        const body = res?.result ?? res?.data ?? res;

        const challenge =
          body?.codeChallenge ?? body?.CodeChallenge ?? body?.code_challenge;

        const verifier =
          body?.codeVerifier ?? body?.CodeVerifier ?? body?.code_verifier;

        if (challenge && verifier) {
          this._codeChallenge = challenge;
          this._codeVerifier = verifier;
        }
      }),
    );
  }

  getDecodedToken(): DecodedToken {
    return (this.tryGetDecodedToken() ?? {}) as DecodedToken;
  }

  getDecodedTokenSafe(): DecodedToken | null {
    return this.tryGetDecodedToken();
  }

  private tryGetDecodedToken(): DecodedToken | null {
    const token =
      this._accessToken() ?? this._storage.getSession<string>('accessToken');

    if (!token || typeof token !== 'string') return null;

    try {
      return jwtDecode(token) as DecodedToken;
    } catch {
      return null;
    }
  }

  getCurrentUserId(): string | number | null {
    const decoded: any = this.getDecodedTokenSafe();
    return decoded?.['Id'] ?? decoded?.id ?? decoded?.sub ?? null;
  }

  getCurrentUserName(): string | null {
    const decoded: any = this.getDecodedTokenSafe();
    return (
      decoded?.['userName'] ??
      decoded?.name ??
      decoded?.preferred_username ??
      null
    );
  }

  getCurrentRole(): string | null {
    const decoded: any = this.getDecodedTokenSafe();
    return decoded?.role ?? decoded?.roles?.[0] ?? null;
  }

  getCurrentRoles(): string[] {
    const decoded: any = this.getDecodedTokenSafe();
    if (!decoded) return [];

    const roles =
      decoded.roles ?? decoded.Roles ?? decoded.role ?? decoded.Role ?? null;

    if (Array.isArray(roles)) {
      return roles.filter((r: any) => typeof r === 'string');
    }
    if (typeof roles === 'string') {
      return roles
        .split(',')
        .map((r: string) => r.trim())
        .filter(Boolean);
    }
    return [];
  }

  verifyOtp(payload: {
    username: string;
    otp: string;
    codeChallenge: string;
    redirectUri: string;
  }): Observable<any> {
    return this._api.post(Auth_API.auth.verifyOtp, payload);
  }

  exchangeToken(payload: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Observable<any> {
    return this._api.post(Auth_API.auth.token, payload);
  }

  refreshToken(): Observable<any> {
    const refresh = this.getRefreshToken();
    return this._api.post(Auth_API.auth.refreshToken, {
      refreshToken: refresh,
    });
  }

  get codeChallenge(): string | null {
    return this._codeChallenge;
  }

  get codeVerifier(): string | null {
    return this._codeVerifier;
  }

  clearPkce(): void {
    this._codeVerifier = null;
    this._codeChallenge = null;
  }

  setTokens(
    accessToken: string,
    refreshToken?: string,
    options: { broadcast?: boolean } = {},
  ): void {
    this._accessToken.set(accessToken);

    this._storage.setSession('accessToken', accessToken);

    if (refreshToken) {
      this._storage.setSession('refreshToken', refreshToken);
    }
    if (options.broadcast !== false) {
      this._authSync.post({
        type: 'session',
        accessToken,
        refreshToken: this.getRefreshToken(),
      });
    }
  }

  getRefreshToken(): string | null {
    return this._storage.getSession<string>('refreshToken');
  }

  getAccessToken(): string | null {
    return this._accessToken();
  }

  getToken(): string | null {
    return this._accessToken();
  }

  hasToken(): boolean {
    return !!this._accessToken();
  }

  hasPermission(permission: string): boolean {
    const decoded: any = this.getDecodedToken();
    if (!decoded) return false;

    const perms =
      decoded.permissions ??
      decoded.Permissions ??
      decoded.claims ??
      decoded.roles ??
      decoded.role ??
      [];

    if (Array.isArray(perms)) {
      return perms.map((p: string) => p.trim()).includes(permission);
    }
    if (typeof perms === 'string') {
      return perms
        .split(',')
        .map((p: string) => p.trim())
        .includes(permission);
    }
    return false;
  }

  private revokeSessionOnServer(): void {
    const accessToken = this.getAccessToken();
    const refreshToken = this.getRefreshToken();
    if (!accessToken && !refreshToken) return;

    const headers: Record<string, string> = {};
    if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;

    this._http
      .post(
        `${environment.authUrl}/${Auth_API.auth.logout}`,
        { refreshToken, allDevices: false },
        { headers },
      )
      .subscribe({
        error: (err) => console.warn('[Auth] server logout failed', err?.status),
      });
  }

  logout(options: { broadcast?: boolean } = {}): void {
    if (options.broadcast !== false) {
      this.revokeSessionOnServer();
      this._authSync.post({ type: 'logout' });
    }

    this._accessToken.set(null);
    this._storage.removeSession('accessToken');
    this._storage.removeSession('refreshToken');
    this.clearPkce();
    this.clearLoginCredentials();

    this.user = null;
    this.userProfile.set({} as UserProfileDto);
    this._storage.clear({ keepKeys: ['lang', 'rememberedUser'] });

    this._router.navigate(['/auth/login']);
  }
}
