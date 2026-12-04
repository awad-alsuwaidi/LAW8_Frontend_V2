import { Component, effect, inject, input, OnDestroy } from '@angular/core';
import { PickListModule } from 'primeng/picklist';
import { finalize } from 'rxjs';
import { ApiService } from 'src/app/@core/api/api.service';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { SharedModule } from 'src/app/@shared/shared.module';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Matter_Security_API } from 'src/app/@core/api/api-config/security/matter-security';

@Component({
  selector: 'app-security-matter-exclude',
  standalone: true,
  imports: [PickListModule, SharedModule, SharedButtonComponent, FormsModule, TranslateModule],
  templateUrl: './security-matter-exclude.component.html',
  styleUrl: './security-matter-exclude.component.scss',
})
export class SecurityMatterExcludeComponent implements OnDestroy {
  private _apiService          = inject(ApiService);
  private _unsubscribe         = inject(UnsubscribeService);
  private _languageService     = inject(LanguageService);
  private _toastrNotifiService = inject(ToastrNotifiService);

  userId   = input<string>('');
  selected = input<any[]>([]);

  source: any[] = [];
  target: any[] = [];
  searchTerm = '';
  isSubmitted = false;

  private available: any[] = [];
  private availableFetched = false;
  private lastUserId = '';
  private searchTimer: any;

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
      this.searchTerm = '';
      this.fetchAvailable();
    } else if (this.availableFetched) {
      this.recomputeSource();
    }
  });

  onSearchChange() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.fetchAvailable(), 400);
  }

  // GET /api/v1/MatterSecurity/users/{id}/exclude-candidates?searchTerm=&pageNumber=1&pageSize=100
  private fetchAvailable() {
    const params: any = {
      pageNumber: 1,
      pageSize: 100,
    };
    if (this.searchTerm) params.searchTerm = this.searchTerm;

    this._apiService
      .get(Matter_Security_API.excludeCandidates(this.userId()), params)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const raw = res?.data ?? res?.result ?? {};
          const items: any[] = raw?.items ?? [];

          // exclude-candidates أصلاً بيرجّع name جاهز ("code - descr")
          this.available = items.map((m: any) => ({
            ...m,
            id:   m.id,
            name: m.name,
          }));

          this.availableFetched = true;
          this.recomputeSource();
        },
        error: (err) => console.error('[Exclude] available error', err),
      });
  }

  private recomputeSource() {
    const targetIds = new Set(this.target.map((t) => t.id));
    this.source = this.available.filter((a) => !targetIds.has(a.id));
  }

  // PUT /api/v1/MatterSecurity/users/{id}/exclude  { ids }
  onSubmit() {
    if (!this.userId()) return;
    this.isSubmitted = true;

    this._apiService
      .put(Matter_Security_API.saveExclude(this.userId()), {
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
          if (data?.excludedMatters) {
            this.target = data.excludedMatters.map((m: any) => ({
              ...m,
              id:   m.id,
              name: m.name,
            }));
            this.recomputeSource();
          }

          const text = this._languageService.getTransValue('messages.updateSuccessfully');
          this._toastrNotifiService.displaySuccess(text);
        },
        error: (err) =>
          this._toastrNotifiService.displayError(
            err?.error?.message || 'Failed to save exclude list'
          ),
      });
  }

  ngOnDestroy(): void {
    clearTimeout(this.searchTimer);
    this._unsubscribe.destroy();
  }
}