import { Component, OnDestroy, inject } from '@angular/core';
import { SharedModule } from 'src/app/@shared/shared.module';
import { SecurityMatterFilterComponent } from './components/security-matter-filter/security-matter-filter.component';
import { SecurityMatterClientsComponent } from './components/security-matter-clients/security-matter-clients.component';
import { AccordionModule } from 'primeng/accordion';
import { SecurityMatterResponsableLawyersComponent } from './components/security-matter-responsable-lawyers/security-matter-responsable-lawyers.component';
import { SecurityMatterJurisdictionComponent } from './components/security-matter-jurisdiction/security-matter-jurisdiction.component';
import { SecurityMatterIncludeComponent } from './components/security-matter-include/security-matter-include.component';
import { SecurityMatterExcludeComponent } from './components/security-matter-exclude/security-matter-exclude.component';
import { environment } from 'src/environments/environment';
import { ApiService } from 'src/app/@core/api/api.service';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { Matter_Security_API } from 'src/app/@core/api/api-config/security/matter-security';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-security-matter',
  standalone: true,
  imports: [
    SharedModule,
    SecurityMatterFilterComponent,
    AccordionModule,
    SecurityMatterClientsComponent,
    SecurityMatterResponsableLawyersComponent,
    SecurityMatterJurisdictionComponent,
    SecurityMatterIncludeComponent,
    SecurityMatterExcludeComponent,
  ],
  templateUrl: './security-matter.component.html',
  styleUrl: './security-matter.component.scss',
})
export class SecurityMatterComponent implements OnDestroy {
  isInhouse = environment.brand === 'inhouse';

  private _apiService  = inject(ApiService);
  private _unsubscribe = inject(UnsubscribeService);

  protected userId!: string;
  protected isLoading = false;

  // ─── كل الـ Selected (نفس ما رجع من السيرفر — بعد alias) ───
  protected selectedClients: any[]        = [];
  protected selectedLawyers: any[]        = [];
  protected selectedJurisdictions: any[]  = [];
  protected selectedIncludes: any[]       = [];
  protected selectedExcludes: any[]       = [];
  protected canSeeAllMatters = false;

  onFilter(e: any) {
    const prev = this.userId;
    this.userId = e.userId;
    if (this.userId && this.userId !== prev) this.fetchUserSecurity();
    if (!this.userId) this.resetState();
  }

  private resetState() {
    this.selectedClients = [];
    this.selectedLawyers = [];
    this.selectedJurisdictions = [];
    this.selectedIncludes = [];
    this.selectedExcludes = [];
    this.canSeeAllMatters = false;
  }

  // GET /api/v1/MatterSecurity/users/{userId} — طلب واحد للـ 5 أقسام
  fetchUserSecurity() {
    if (!this.userId) return;
    this.isLoading = true;

    this._apiService
      .get(Matter_Security_API.userSecurity(this.userId))
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;
          const data = res?.data ?? res?.result;
          if (!data) return;

          this.canSeeAllMatters = !!data.canSeeAllMatters;

          // ── alias كل صف عشان الـ picklist (id + name) ──
          this.selectedClients = (data.clients || []).map((c: any) => ({
            ...c,
            id:   c.id,
            name: c.name || this.buildClientName(c),
          }));

          this.selectedLawyers = (data.responsibleLawyers || []).map((l: any) => ({
            ...l,
            id:      l.userId ?? l.id,
            name:    l.name,
            initial: l.initial ?? '',
          }));

          this.selectedJurisdictions = (data.jurisdictions || []).map((j: any) => ({
            ...j,
            name: j.name,
          }));

          this.selectedIncludes = (data.includedMatters || []).map((m: any) => ({
            ...m,
            id:   m.id,
            name: m.name,
          }));

          this.selectedExcludes = (data.excludedMatters || []).map((m: any) => ({
            ...m,
            id:   m.id,
            name: m.name,
          }));
        },
        error: (err) => console.error('[Matter] GET error', err),
      });
  }

  private buildClientName(c: any): string {
    return c.code ? `${c.code} | ${c.nameEn}` : c.nameEn || '';
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}