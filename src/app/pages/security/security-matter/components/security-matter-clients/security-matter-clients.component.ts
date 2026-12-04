import { Component, effect, inject, input, OnDestroy } from '@angular/core';
import { PickListModule } from 'primeng/picklist';
import { finalize } from 'rxjs';
import { ApiService } from 'src/app/@core/api/api.service';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { SharedModule } from 'src/app/@shared/shared.module';
import { Matter_Security_API } from 'src/app/@core/api/api-config/security/matter-security';

@Component({
  selector: 'app-security-matter-clients',
  standalone: true,
  imports: [PickListModule, SharedModule, SharedButtonComponent],
  templateUrl: './security-matter-clients.component.html',
  styleUrl: './security-matter-clients.component.scss',
})
export class SecurityMatterClientsComponent implements OnDestroy {
  private _apiService          = inject(ApiService);
  private _unsubscribe         = inject(UnsubscribeService);
  private _languageService     = inject(LanguageService);
  private _toastrNotifiService = inject(ToastrNotifiService);

  userId   = input<string>('');
  selected = input<any[]>([]);

  source: any[] = [];
  target: any[] = [];
  private available: any[] = [];
  private availableFetched = false;
  private lastUserId = '';
  isSubmitted = false;

  signalEffect = effect(() => {
    const uid = this.userId();
    const sel = this.selected() || [];

    if (!uid) {
      this.source = [];
      this.target = [];
      this.available = [];
      this.availableFetched = false;
      this.lastUserId = '';
      return;
    }

    this.target = [...sel];

    if (uid !== this.lastUserId) {
      this.lastUserId = uid;
      this.fetchAvailable();
    } else if (this.availableFetched) {
      this.recomputeSource();
    }
  });

  // GET /api/v1/lookups?types=clients
  private fetchAvailable() {
    this._apiService
      .get(Matter_Security_API.clientsAndJurisdictions)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const data = res?.data ?? res?.result ?? {};
          const clients: any[] = data.clients || [];

          this.available = clients.map((c: any) => ({
            ...c,
            id:   c.id,
            name: c.code ? `${c.code} | ${c.nameEn}` : c.nameEn || '',
          }));

          this.availableFetched = true;
          this.recomputeSource();
        },
        error: (err) => console.error('[Clients] available error', err),
      });
  }

  private recomputeSource() {
    const targetIds = new Set(this.target.map((t) => t.id));
    this.source = this.available.filter((a) => !targetIds.has(a.id));
  }

  // PUT /api/v1/MatterSecurity/users/{id}/clients  { ids }
  onSubmit() {
    if (!this.userId()) return;
    this.isSubmitted = true;

    this._apiService
      .put(Matter_Security_API.saveClients(this.userId()), {
        ids: this.target.map((t) => t.id),
      })
      .pipe(
        finalize(() => (this.isSubmitted = false)),
        this._unsubscribe.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          // حدّث من الرد بدل GET تاني
          const data = res?.data ?? res?.result;
          if (data?.clients) {
            this.target = data.clients.map((c: any) => ({
              ...c,
              id:   c.id,
              name: c.name || (c.code ? `${c.code} | ${c.nameEn}` : c.nameEn),
            }));
            this.recomputeSource();
          }

          const text = this._languageService.getTransValue('messages.updateSuccessfully');
          this._toastrNotifiService.displaySuccess(text);
        },
        error: (err) =>
          this._toastrNotifiService.displayError(
            err?.error?.message || 'Failed to save clients'
          ),
      });
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}