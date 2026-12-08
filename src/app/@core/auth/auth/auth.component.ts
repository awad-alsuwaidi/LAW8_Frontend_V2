import { Component, inject, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { SharedLanguageComponent } from '@shared/components/shared-language/shared-language.component';
import { ApiService } from '../../api/api.service';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { API_Config } from '../../api/api-config/api.config';
import { ApiRes } from '../../models/apiRes-model';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [RouterModule, SharedLanguageComponent, TranslateModule],
  templateUrl: './auth.component.html',
  styleUrl: './auth.component.scss',
})
export class AuthComponent implements OnInit {
  _apiService = inject(ApiService);
  _unsubscribe = inject(UnsubscribeService);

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
        next: (res: ApiRes) => {
          this.logoPath =
            res?.isSuccess && res?.result?.logoPath
              ? res.result.logoPath
              : this.defaultLogoPath;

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
}
