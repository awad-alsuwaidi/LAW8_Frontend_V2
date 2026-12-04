import { Injectable, NgZone, inject } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { BehaviorSubject, Observable, Subject, tap } from 'rxjs';
import { ApiService } from 'src/app/@core/api/api.service';
import { AuthService, StorageService } from 'src/app/@core/services';
import { environment } from 'src/environments/environment';
import { ApiEnvelope, NotificationDto } from '../interface/notification.interface';

export interface NotificationCounts {
  unreadCount: number;
  readCount: number;
  unnotifiedCount: number;
}

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private _api = inject(ApiService);
  private _auth = inject(AuthService);
  private _zone = inject(NgZone);

  private hub?: signalR.HubConnection;

  readonly unreadCount$ = new BehaviorSubject<number>(0);

  readonly counts$ = new BehaviorSubject<NotificationCounts>({
    unreadCount: 0,
    readCount: 0,
    unnotifiedCount: 0,
  });

  readonly incoming$ = new Subject<NotificationDto>();

 
async connect(): Promise<void> {
  if (!this._auth.hasToken() || !this._auth.getRefreshToken()) {
    return;
  }

  if (
    this.hub?.state === signalR.HubConnectionState.Connected ||
    this.hub?.state === signalR.HubConnectionState.Connecting
  ) {
    return;
  }

  const hub = new signalR.HubConnectionBuilder()
    .withUrl(`${environment.baseUrl}/hubs/notifications`, {
      accessTokenFactory: () => this._auth.getAccessToken() ?? '',
    })
    .withAutomaticReconnect()
    .build();

  hub.on('notification', (n: NotificationDto) =>
    this._zone.run(() => {
      this.patchCounts({
        unreadCount: this.counts$.value.unreadCount + 1,
      });
      this.incoming$.next(n);
    })
  );

  hub.on('unread-count-changed', (payload: any) =>
    this._zone.run(() => {
      if (
        payload &&
        (typeof payload.readCount === 'number' ||
          typeof payload.unreadCount === 'number')
      ) {
        this.patchCounts({
          unreadCount: payload.unreadCount,
          readCount: payload.readCount,
          unnotifiedCount: payload.unnotifiedCount,
        });
      } else {
        this.refreshCount();
      }
    })
  );

  hub.onreconnected(() => this.refreshCount());

  this.hub = hub;

  try {
    await hub.start();
    this.refreshCount();
  } catch (err) {
    console.error('Notifications hub failed to start', err);
    this.hub = undefined;
  }
}


  async disconnect(): Promise<void> {
    await this.hub?.stop();
    this.hub = undefined;
  }

  refreshCount(): void {
    this._api.get('Notifications/my/unread-count').subscribe({
      next: (res: any) => {
        const d = res?.result ?? res?.data ?? res;
        if (!d) return;
        this.patchCounts({
          unreadCount: Number(d.unreadCount ?? 0),
          readCount: Number(d.readCount ?? 0),
          unnotifiedCount: Number(d.unnotifiedCount ?? 0),
        });
      },
    });
  }

  private patchCounts(patch: Partial<NotificationCounts>): void {
    const curr = this.counts$.value;
    const next: NotificationCounts = {
      unreadCount: this.numOr(patch.unreadCount, curr.unreadCount),
      readCount: this.numOr(patch.readCount, curr.readCount),
      unnotifiedCount: this.numOr(patch.unnotifiedCount, curr.unnotifiedCount),
    };
    this.counts$.next(next);
    if (next.unreadCount !== this.unreadCount$.value) {
      this.unreadCount$.next(next.unreadCount);
    }
  }

  private numOr(v: any, fallback: number): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  getMy(params: URLSearchParams): Observable<ApiEnvelope<any>> {
    return this._api.get(`Notifications/my?${params.toString()}`) as Observable<ApiEnvelope<any>>;
  }

  bellOpened(): Observable<any> {
    return this._api.post('Notifications/my/bell', {});
  }

  markRead(id: number): Observable<any> {
    return this._api
      .post(`Notifications/${id}/mark-read`, {})
      .pipe(tap(() => this.refreshCount()));
  }

  markUnread(id: number): Observable<any> {
    return this._api
      .post(`Notifications/${id}/mark-unread`, {})
      .pipe(tap(() => this.refreshCount()));
  }

  markAllRead(): Observable<any> {
    return this._api
      .post('Notifications/mark-all-read', {})
      .pipe(tap(() => this.refreshCount()));
  }

  delete(id: number): Observable<any> {
    return (this._api as any)
      .delete(`Notifications/${id}`)
      .pipe(tap(() => this.refreshCount()));
  }

  extractList(res: ApiEnvelope<any>): {
    items: NotificationDto[];
    total: number;
    counts?: NotificationCounts;
  } {
    const d = (res as any)?.result ?? (res as any)?.data ?? res;
    const page = d?.page ?? d;
    const items: NotificationDto[] = Array.isArray(page) ? page : (page?.items ?? []);
    const counts = d?.counts as NotificationCounts | undefined;

    if (counts) {
      this.patchCounts({
        unreadCount: counts.unreadCount,
        readCount: counts.readCount,
        unnotifiedCount: counts.unnotifiedCount,
      });
    }

    return { items, total: page?.totalCount ?? items.length, counts };
  }
}