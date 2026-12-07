import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { PaginatorModule } from 'primeng/paginator';
import { finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { SharedSearchComponent } from 'src/app/@shared/components/shared-search/shared-search.component';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { SharedModule } from 'src/app/@shared/shared.module';
import { environment } from 'src/environments/environment';

interface SearchGroup {
  kind: string;
  total: number;
  items: any[];
}

@Component({
  selector: 'app-advanced-search',
  standalone: true,
  imports: [RouterOutlet, SharedSearchComponent, SharedModule, PaginatorModule],
  templateUrl: './advanced-search.component.html',
  styleUrl: './advanced-search.component.scss',
})
export class AdvancedSearchComponent implements OnInit {
  protected _router = inject(Router);
  protected _route = inject(ActivatedRoute);

  private _unsubscribe = inject(UnsubscribeService);
  private _apiService = inject(ApiService);

  protected data: SearchGroup[] = [];
  protected isPanelLoading = false;
  protected totalCount = 0;
  protected isLoading = false;
  protected selectedIndex!: number;
  protected searchValue = '';
  protected filterOptions: any;
  protected filterModuleData: any[] = [];

  // ====== Logo Properties ======
  logoPath: string | null = null;
  logoLoaded = false;
  defaultLogoPath = environment.production
    ? 'assets/images/Logo.svg'
    : 'assets/images/Law8logoDemo.png';

  ngOnInit(): void {
    this.getCompanyLogo();
  }

  getCompanyLogo(): void {
    this._apiService
      .get(API_Config.setting.getLogo)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const payload = res?.data ?? res?.result;
          const ok = res?.success === true || res?.isSuccess === true;

          if (ok && payload) {
            this.logoPath =
              payload.logoUrl || payload.logoPath || this.defaultLogoPath;
          } else {
            this.logoPath = this.defaultLogoPath;
          }
          this.logoLoaded = true;
        },
        error: () => {
          this.logoPath = this.defaultLogoPath;
          this.logoLoaded = true;
        },
      });
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img.src !== this.defaultLogoPath) {
      img.src = this.defaultLogoPath;
    }
  }

  searchValueChange(value: string): void {
    this.searchValue = value?.trim() || '';

    if (this.searchValue.length < 2) {
      this.data = [];
      this.totalCount = 0;
      return;
    }

    this.isLoading = true;

    const params = {
      q: this.searchValue,
      lang: 'en',
      perKindLimit: 5,
    };

    this._apiService
      .get(API_Config.search.globalSearch, params)
      .pipe(
        this._unsubscribe.takeUntilDestroy(),
        finalize(() => (this.isLoading = false)),
      )
      .subscribe({
        next: (res: any) => {
          console.log('Global Search Response received by component:', res);

          const responseData = res?.result ?? res?.data ?? res;

          console.log('Global Search Payload:', responseData);

          this.data = responseData?.groups ?? [];
          this.totalCount = responseData?.totalHits ?? 0;

          console.log('Groups assigned to component:', this.data);
        },
        error: (err) => {
          console.error('Global Search Error:', err);
          this.data = [];
          this.totalCount = 0;
        },
      });
  }

  openItem(item: SearchGroup): void {
    this.isPanelLoading = true;

    this._router
      .navigate(['/advanced-search', item.kind, this.searchValue])
      .finally(() => {
        this.isPanelLoading = false;
      });
  }
}
