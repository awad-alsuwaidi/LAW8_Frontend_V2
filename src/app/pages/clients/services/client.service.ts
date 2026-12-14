import { Injectable, signal, WritableSignal } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ClientService {
  private refreshData: WritableSignal<number> = signal<number>(0);
  private client: WritableSignal<any> = signal<any>({});

  client$ = new BehaviorSubject({});
  private _clientCode: WritableSignal<string> = signal<string>('');

  getClient() {
    return this.client();
  }
  setClientCode(code: string): void {
    this._clientCode.set(code ?? '');
  }
  updateClient(value: any) {
    this.client.update(() => value);
  }
  
  getRefreshData() {
    return this.refreshData();
  }

  updateRefreshData(value: boolean) {
    if (value) this.refreshData.update((n) => n + 1);
  }
  getClientCode(): string {
    return this._clientCode();
  }
  clearClientCode(): void {
    this._clientCode.set('');
  }
}
