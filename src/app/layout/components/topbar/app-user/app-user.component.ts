import { PermissionService } from 'src/app/@core/services/permission.service';
import {
  Component,
  EventEmitter,
  inject,
  OnDestroy,
  Output,
} from '@angular/core';
import { MenuModule } from 'primeng/menu';
import {
  trigger,
  state,
  style,
  animate,
  transition,
} from '@angular/animations';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { ClickOutsideDirective } from '../../../../@shared/directives/click-outside.directive';
import { SharedModule } from '@shared/shared.module';
import { AuthService, LanguageService } from 'src/app/@core/services';
import { UserProfileDto } from 'src/app/pages/profile/interface/user-profile.interface';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { DashboardMode, DashboardModeService } from 'src/app/pages/dashboard/Service/dashboard-mode.service';
import {
  extractPayload,
  isApiSuccess,
  mapProfile,
} from 'src/app/pages/profile/interface/profile.mapper';
@Component({
  selector: 'app-user',
  templateUrl: './app-user.component.html',
  styleUrls: ['./app-user.component.scss'],
  standalone: true,
  imports: [
    MenuModule,
    SharedModule,
    CommonModule,
    ClickOutsideDirective,
    NgOptimizedImage,
  ],
  animations: [
    trigger('openClose', [
      state(
        'open',
        style({
          opacity: 1,
          transform: 'translateY(0)',
          visibility: 'visible',
        }),
      ),
      state(
        'closed',
        style({
          opacity: 0,
          transform: 'translateY(-20px)',
          visibility: 'hidden',
        }),
      ),
      transition('open => closed', [animate('0.2s')]),
      transition('closed => open', [animate('0.2s')]),
    ]),
  ],
})
export class AppUserComponent implements OnDestroy {
  dashboardMode?: 1 | 2 | 3;
  public isOpen = false;
  _authService = inject(AuthService);
  _apiService = inject(ApiService);
  _unsubscribe = inject(UnsubscribeService);
  _modeService = inject(DashboardModeService);
  private _languageService = inject(LanguageService);
  private _permissionService = inject(PermissionService);

  get canUseManagerDashboard(): boolean {
    return (
      this._permissionService.isAdmin() ||
      this._permissionService
        .dashboards()
        .some((d) => String(d).toLowerCase() === 'manager') ||
      !!this._permissionService.capabilities()?.canUseManagerDashboard
    );
  }

  @Output() dashboardModeChange = new EventEmitter<1 | 2 | 3>();

  get userProfile(): UserProfileDto {
    return this._authService.getUserProfile();
  }

  get isLoading(): boolean {
    return !this.userProfile?.id;
  }
  changeMode(mode: 1 | 2 | 3) {
    this._modeService.setMode(mode);
    this.isOpen = false;
  }
  closeAndRun(action: () => void) {
    this.isOpen = false;
    action();
  }

  saveDefaultDashboardMode(mode: 1 | 2 | 3) {
    const formData = new FormData();
    formData.append('DashBoardTempletId', String(mode));
    this._apiService
      .put(API_Config.profile.update, formData)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          if (isApiSuccess(res)) {
            this._authService.updateUserProfile(
              mapProfile(extractPayload(res)),
            );
            this._modeService.setMode(mode);
          }
        },
      });
  }

get currentDashboardMode(): DashboardMode | null {
  return this._modeService.getCurrentMode();
}

  get displayName(): string {
    const p = this.userProfile;
    if (!p) return '';
    return this._languageService.getSelectedLanguage() === 'ar'
      ? p.nameAr || p.nameEn || p.name
      : p.nameEn || p.nameAr || p.name;
  }

  toggleMenu() {
    if (!this.userProfile?.id) return;
    this.isOpen = !this.isOpen;
  }
  get hasUserData(): boolean {
    return !!this.userProfile?.id;
  }
  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}
