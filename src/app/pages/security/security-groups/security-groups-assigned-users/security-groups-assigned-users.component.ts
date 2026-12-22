import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { SgAssignedUsersEditorComponent } from './components/sg-assigned-users-editor/sg-assigned-users-editor.component';
import { Users_Group_Columns } from './security-groups-assigned-users-columns.config';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { ApiService } from 'src/app/@core/api/api.service';
import { PAGESIZE } from 'src/app/@core/utilities/defines';
import { finalize } from 'rxjs';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { SharedModule } from 'src/app/@shared/shared.module';
import { SharedConfirmDialogComponent } from 'src/app/@shared/components/shared-confirm-dialog/shared-confirm-dialog.component';
import { ConfirmDialogType } from 'src/app/@shared/enums/confirm-dialog-type';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { MenuItem } from 'primeng/api';
import { PermissionService } from 'src/app/@core/services/permission.service';

@Component({
  selector: 'app-security-groups-assigned-users',
  standalone: true,
  imports: [
    SharedModule,
    SharedTableComponent,
    SharedButtonComponent,
    BreadcrumbModule,
  ],
  templateUrl: './security-groups-assigned-users.component.html',
  styleUrl: './security-groups-assigned-users.component.scss',
})
export class SecurityGroupsAssignedUsersComponent implements OnInit, OnDestroy {
  private _apiService          = inject(ApiService);
  private _unsubscribe         = inject(UnsubscribeService);
  private _dialogService       = inject(DialogService);
  private _languageService     = inject(LanguageService);
  private _toastrNotifiService = inject(ToastrNotifiService);
  protected _router            = inject(Router);
  protected _route             = inject(ActivatedRoute);
  _permissionService           = inject(PermissionService);
  private deleteDialogRef!: DynamicDialogRef;

  protected data: any[] = [];
  breadcrumbItems: MenuItem[] | undefined;
  protected columns: any[] = Users_Group_Columns;
  protected isLoading = false;
  protected first!: number;
  protected roleId: string | null = null;
  protected roleName = '';
  protected isSystemRole = false;

  protected pagination: any = {
    pagSize: PAGESIZE || 10,
    pageNum: 1,
    sortBy: 'nameEn',
    isDescending: false,
    search: '',
    totalElements: 0,
  };

  hasPermission(p: string) { return this._permissionService.hasPermission(p); }

  ngOnInit(): void {
    this._route.params.subscribe((params) => {
      this.roleId = params['groupIdentifier'];
      if (this.roleId) {
        this.getRoleDetails();
        this.getData();
      }
    });
    this.breadcrumbItems = [
      {
        label: this._languageService.getTransValue('Groups'),
        routerLink: '/security/groups',
      },
      { label: this._languageService.getTransValue('Assigned Users') },
    ];
  }

  private getRoleDetails() {
    this._apiService
      .get(`tenant/roles/${this.roleId}`)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const role = res?.data ?? res?.result;
          if (!role) return;
          this.roleName = role.name || '';
          this.isSystemRole = !!role.isSystemRole;
        },
        error: (err) => console.error('[AssignedUsers] role error', err),
      });
  }

  getData() {
    if (!this.roleId) return;

    const params = {
      pageNumber: this.pagination.pageNum,
      pageSize: this.pagination.pagSize,
      sortBy: this.pagination.sortBy || 'nameEn',
      isDescending: !!this.pagination.isDescending,
      searchTerm: this.pagination.search || undefined,
    };

    this.isLoading = true;
    this._apiService
      .get(`tenant/roles/${this.roleId}/users`, params)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          const raw = res?.data ?? res?.result;
          const items: any[] = Array.isArray(raw) ? raw : raw?.items ?? [];
          const total = Array.isArray(raw) ? raw.length : raw?.totalCount ?? 0;

          this.data = items.map((u: any) => ({
            ...u,
            name: u.nameEn,
            assignedGroups: u.roles || [],
          }));

          this.pagination.totalElements = total;
          this.pagination = { ...this.pagination };
        },
        error: (err) => console.error('[AssignedUsers] GET error', err),
      });
  }

  onFilter(e: any) {
    const search = (e?.search ?? '').toString().trim();
    if (search === this.pagination.search) return;
    this.pagination.search = search;
    this.pagination.pageNum = 1;
    this.getData();
  }

  onSort(e: any) {
    const field = e?.field ?? e?.sortField;
    if (!field) return;
    const order =
      typeof e?.order === 'number'
        ? e.order
        : typeof e?.sortOrder === 'number'
          ? e.sortOrder
          : 1;

    this.pagination.sortBy = field;
    this.pagination.isDescending = order === -1;
    this.pagination.pageNum = 1;
    this.first = 0;
    this.getData();
  }

  onPageChange(e: any) {
    this.pagination.pagSize = Number(e.rows) || 10;
    this.pagination.pageNum =
      Math.floor((e.first || 0) / (Number(e.rows) || 10)) + 1;
    this.first = e.first;
    this.getData();
  }

  openAssignUsersEditor() {
    if (!this.roleId) return;
    const ref = this._dialogService.open(SgAssignedUsersEditorComponent, {
      header: this._languageService.getTransValue('Add User'),
      width: '50%',
      data: { formlyModel: {}, roleId: this.roleId },
      styleClass: 'p-fluid',
    });
    ref.onClose.subscribe((result) => {
      if (result?.success) this.getData();
    });
  }

  onDelete(rowData: any) {
    this.deleteDialogRef = this._dialogService.open(
      SharedConfirmDialogComponent,
      {
        modal: true,
        styleClass: 'w-[400px]',
        data: {
          type: ConfirmDialogType.Danger,
          title: this._languageService.getTransValue(
            'users.deleteUserTitle',
            { value: rowData?.nameEn || rowData?.name }
          ),
          message: this._languageService.getTransValue(
            'users.deleteUserMessage'
          ),
          btns: [
            {
              label: this._languageService.getTransValue('lookups.discard'),
              styleClass: 'border border-grey500 text-grey500',
              command: () => this.deleteDialogRef?.close(),
            },
            {
              label: this._languageService.getTransValue('lookups.delete'),
              styleClass: 'bg-textErrorBase text-white',
              command: () => this.deleteUserFromRole(rowData.id),
            },
          ],
        },
      }
    );
  }

  deleteUserFromRole(userId: string) {
    if (!this.roleName) {
      this._toastrNotifiService.displayError('Role name not loaded yet');
      return;
    }

    const encoded = encodeURIComponent(this.roleName);
    this._apiService
      .delete(`tenant/users/${userId}/roles/${encoded}`)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          if (this.data.length === 1 && this.pagination.pageNum > 1) {
            this.pagination.pageNum--;
          }
          this.getData();
          this._toastrNotifiService.displaySuccess(
            res?.message || 'Role removed.'
          );
          this._permissionService.refreshMe();
          this.deleteDialogRef?.close();
        },
        error: (err) => {
          this._toastrNotifiService.displayError(
            err?.error?.message || 'Failed to remove user'
          );
          this.deleteDialogRef?.close();
        },
      });
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}