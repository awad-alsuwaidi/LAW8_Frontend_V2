import {
  Component,
  effect,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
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
import { AuthService } from 'src/app/@core/services';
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
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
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
export class AppUserComponent implements OnInit, OnDestroy {
  dashboardMode?: 1 | 2 | 3;
  public isOpen = false;
  _authService = inject(AuthService);
  _apiService = inject(ApiService);
  _unsubscribe = inject(UnsubscribeService);
  userProfile!: UserProfileDto;
  _modeService = inject(DashboardModeService);
  isLoading = true;
  private _router = inject(Router);

  @Output() dashboardModeChange = new EventEmitter<1 | 2 | 3>();

  constructor() {
    effect(() => {
      const user = this._authService.getUserProfile();
      this.userProfile = user;
      this.isLoading = !user?.id;
    });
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

  toggleMenu() {
    if (!this.userProfile?.id) return;
    this.isOpen = !this.isOpen;
  }
  ngOnInit(): void {
    this.getProfileData();

    this._router.events
      .pipe(
        filter(
          (event): event is NavigationEnd => event instanceof NavigationEnd,
        ),
        filter((event) => event.urlAfterRedirects.includes('/dashboard')),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe(() => {
        this.getProfileData();
      });
  }

getProfileData(): void {
  this._apiService
    .get(API_Config.profile.get)
    .pipe(this._unsubscribe.takeUntilDestroy())
    .subscribe({
      next: (res: any) => {
        if (!isApiSuccess(res)) return;

        const raw = extractPayload(res);
        const mapped = mapProfile(raw, 'en');

        this.userProfile = mapped;
        this._authService.updateUserProfile(mapped);

        const dashboardNames: Record<string, 1 | 2 | 3> = {
          litigation: 1,
          corporate: 2,
          manager: 3,
        };

        const rawMode =
          raw?.defaultDashboard ??
          raw?.dashBoardTempletId ??
          raw?.dashboardTempletId;

        const mode =
          dashboardNames[String(rawMode).toLowerCase()] ??
          Number(rawMode);

        if ([1, 2, 3].includes(mode)) {
          this._modeService.setMode(mode as 1 | 2 | 3);
        }
      },
      error: (err) => console.error('Profile API error:', err),
    });
}

  get hasUserData(): boolean {
    return !!this.userProfile?.id;
  }
  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}
