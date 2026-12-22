import { PermissionService } from 'src/app/@core/services/permission.service';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { Users_Security_API } from 'src/app/@core/api/api-config/security/users-security';
import { ApiService } from 'src/app/@core/api/api.service';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { Security_Users_Group_Columns } from './security-users-editor-columns.config';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { SharedModule } from 'src/app/@shared/shared.module';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-security-users-editor',
  standalone: true,
  imports: [SharedTableComponent, SharedButtonComponent, SharedModule],
  templateUrl: './security-users-editor.component.html',
  styleUrl: './security-users-editor.component.scss',
})
export class SecurityUsersEditorComponent implements OnInit, OnDestroy {
  _apiService          = inject(ApiService);
  _unsubscribeService  = inject(UnsubscribeService);
  _dynamicDialogConfig = inject(DynamicDialogConfig);
  _dynamicDialogRef    = inject(DynamicDialogRef);
  _toastrNotifiService = inject(ToastrNotifiService);
  _languageService     = inject(LanguageService);
  _router              = inject(Router);
  private _permissionService = inject(PermissionService);

  isLoading = false;
  data: any[] = [];
  columns: any[] = Security_Users_Group_Columns;
  selectedRows: any[] = [];

  private get userId(): string {
    return this._dynamicDialogConfig.data?.userId;
  }

  ngOnInit(): void {
    this.getData();
  }

  getData() {
    this.isLoading = true;
    this._apiService
      .get('tenant/roles')
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribeService.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          const raw = res?.data ?? res?.result;
          const roles: any[] = Array.isArray(raw) ? raw : raw?.items ?? [];
          this.data = roles.filter((r) => r.name !== 'SuperAdmin');
          this.getSelectedGroupsByUserId();
        },
        error: (err) => console.error('[Editor] roles error', err),
      });
  }

  private getSelectedGroupsByUserId() {
    if (!this.userId) return;

    this._apiService
      .get(Users_Security_API.userssecurity.userRoles(this.userId))
      .pipe(this._unsubscribeService.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          const raw = res?.data ?? res?.result;
          const userRoles: any[] = Array.isArray(raw) ? raw : [];

          const userRoleNames = new Set(
            userRoles.map((r) => r.name).filter(Boolean)
          );
          this.selectedRows = this.data.filter((r) =>
            userRoleNames.has(r.name)
          );
        },
        error: (err) => console.error('[Editor] user roles error', err),
      });
  }

  onRowSelectChange(selected: any[]) {
    this.selectedRows = selected;
  }

  submit() {
    if (!this.userId) return;

    this.isLoading = true;
    const model = {
      roleIds: this.selectedRows.map((r) => r.id).filter(Boolean),
    };

    this._apiService
      .put(Users_Security_API.userssecurity.userRoles(this.userId), model)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribeService.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          const msg = this._languageService.getTransValue(
            'messages.updateSuccessfully'
          );
          this._toastrNotifiService.displaySuccess(msg);
          // The edited user may be the current user.
          this._permissionService.refreshMe();

          this._dynamicDialogRef.close(true);
        },
        error: (err) => {
          const msg = err?.error?.message || 'Failed to save roles';
          this._toastrNotifiService.displayError(msg);
        },
      });
  }

  ngOnDestroy(): void {
    this._unsubscribeService.destroy();
  }
}