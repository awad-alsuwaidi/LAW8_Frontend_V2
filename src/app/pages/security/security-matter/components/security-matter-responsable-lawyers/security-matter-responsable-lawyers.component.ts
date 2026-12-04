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
  selector: 'app-security-matter-responsable-lawyers',
  standalone: true,
  imports: [PickListModule, SharedModule, SharedButtonComponent],
  templateUrl: './security-matter-responsable-lawyers.component.html',
  styleUrl: './security-matter-responsable-lawyers.component.scss',
})
export class SecurityMatterResponsableLawyersComponent implements OnDestroy {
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

  // GET /api/v1/users/lookup  (كل المستخدمين — أو ?isLawyer=true للمحامين)
  private fetchAvailable() {
    this._apiService
      .get(Matter_Security_API.usersLookup)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const raw = res?.data ?? res?.result ?? [];
          const users: any[] = Array.isArray(raw) ? raw : raw?.items ?? [];

          this.available = users.map((u: any) => ({
            ...u,
            id:      u.userId ?? u.id,
            name:    u.nameEn || u.nameAr || u.name || '',
            initial: u.initial || '',
          }));

          this.availableFetched = true;
          this.recomputeSource();
        },
        error: (err) => console.error('[Lawyers] available error', err),
      });
  }

  private recomputeSource() {
    const targetIds = new Set(this.target.map((t) => t.id));
    this.source = this.available.filter((a) => !targetIds.has(a.id));
  }

  // PUT /api/v1/MatterSecurity/users/{id}/responsible-lawyers  { userIds }
  onSubmit() {
    if (!this.userId()) return;
    this.isSubmitted = true;

    this._apiService
      .put(Matter_Security_API.saveLawyers(this.userId()), {
        userIds: this.target.map((t) => t.id),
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
          if (data?.responsibleLawyers) {
            this.target = data.responsibleLawyers.map((l: any) => ({
              ...l,
              id:      l.userId ?? l.id,
              name:    l.name,
              initial: l.initial || '',
            }));
            this.recomputeSource();
          }

          const text = this._languageService.getTransValue('messages.updateSuccessfully');
          this._toastrNotifiService.displaySuccess(text);
        },
        error: (err) =>
          this._toastrNotifiService.displayError(
            err?.error?.message || 'Failed to save lawyers'
          ),
      });
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}