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
  selector: 'app-security-matter-jurisdiction',
  standalone: true,
  imports: [PickListModule, SharedModule, SharedButtonComponent],
  templateUrl: './security-matter-jurisdiction.component.html',
  styleUrl: './security-matter-jurisdiction.component.scss',
})
export class SecurityMatterJurisdictionComponent implements OnDestroy {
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

  // GET /api/v1/lookups?types=clients,jurisdictions  (بنستخدم jurisdictions منه)
  private fetchAvailable() {
    this._apiService
      .get(Matter_Security_API.clientsAndJurisdictions)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const data = res?.data ?? res?.result ?? {};
          const jur: any[] = data.jurisdictions || [];

          this.available = jur.map((j: any) => ({
            ...j,
            id:   j.id,
            name: j.nameEn || j.nameAr || '',
          }));

          this.availableFetched = true;
          this.recomputeSource();
        },
        error: (err) => console.error('[Jurisdictions] available error', err),
      });
  }

  private recomputeSource() {
    const targetIds = new Set(this.target.map((t) => t.id));
    this.source = this.available.filter((a) => !targetIds.has(a.id));
  }

  // PUT /api/v1/MatterSecurity/users/{id}/jurisdictions  { ids }
  onSubmit() {
    if (!this.userId()) return;
    this.isSubmitted = true;

    this._apiService
      .put(Matter_Security_API.saveJurisdictions(this.userId()), {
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

          const data = res?.data ?? res?.result;
          if (data?.jurisdictions) {
            this.target = data.jurisdictions.map((j: any) => ({
              ...j,
              id:   j.id,
              name: j.name,
            }));
            this.recomputeSource();
          }

          const text = this._languageService.getTransValue('messages.updateSuccessfully');
          this._toastrNotifiService.displaySuccess(text);
        },
        error: (err) =>
          this._toastrNotifiService.displayError(
            err?.error?.message || 'Failed to save jurisdictions'
          ),
      });
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}