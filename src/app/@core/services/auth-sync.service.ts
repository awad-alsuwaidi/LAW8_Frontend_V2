import { Injectable, NgZone, OnDestroy, inject } from '@angular/core';
import { Subject } from 'rxjs';

export type AuthSyncMessage =
  | { type: 'logout' }
  | { type: 'session'; accessToken: string; refreshToken: string | null }
  | { type: 'request-session' };

interface Envelope {
  from: string;
  nonce: string;
  message: AuthSyncMessage;
}

const CHANNEL_NAME = 'law8-auth-sync';
const STORAGE_KEY = 'law8-auth-sync';

@Injectable({ providedIn: 'root' })
export class AuthSyncService implements OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly tabId = this.randomId();
  private readonly channel: BroadcastChannel | null =
    typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(CHANNEL_NAME)
      : null;

  private readonly messagesSubject = new Subject<AuthSyncMessage>();
  readonly messages$ = this.messagesSubject.asObservable();

  private readonly onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    this.receive(e.newValue);
  };

  constructor() {
    if (this.channel) {
      this.channel.onmessage = (e: MessageEvent) => this.receive(e.data);
    } else if (typeof window !== 'undefined') {
      window.addEventListener('storage', this.onStorage);
    }
  }

  post(message: AuthSyncMessage): void {
    const envelope: Envelope = {
      from: this.tabId,
      nonce: this.randomId(),
      message,
    };

    try {
      if (this.channel) {
        this.channel.postMessage(envelope);
      } else if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) {
      console.warn('[AuthSync] post failed', e);
    }
  }

  ngOnDestroy(): void {
    this.channel?.close();
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this.onStorage);
    }
  }

  private receive(raw: unknown): void {
    let envelope: Envelope | null = null;
    try {
      envelope = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Envelope;
    } catch {
      return;
    }
    if (!envelope?.message || envelope.from === this.tabId) return;

    const message = envelope.message;
    this.zone.run(() => this.messagesSubject.next(message));
  }

  private randomId(): string {
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
