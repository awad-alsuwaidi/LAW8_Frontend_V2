import { PermissionService } from 'src/app/@core/services/permission.service';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { ApiService } from 'src/app/@core/api/api.service';
import { ToastrNotifiService, LanguageService } from 'src/app/@core/services';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { SharedModule } from 'src/app/@shared/shared.module';
import { Security_Group_Assigned_Users_Columns } from './sg-assigned-users-editor-columns.config';
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-sg-assigned-users-editor',
  standalone: true,
  imports: [
    SharedButtonComponent,
    SharedTableComponent,
    SharedModule,
    FormsModule,
  ],
  templateUrl: './sg-assigned-users-editor.component.html',
  styleUrl: './sg-assigned-users-editor.component.scss',
})
export class SgAssignedUsersEditorComponent implements OnInit, OnDestroy {
  _apiService          = inject(ApiService);
  _unsubscribeService  = inject(UnsubscribeService);
  _dynamicDialogConfig = inject(DynamicDialogConfig);
  _dynamicDialogRef    = inject(DynamicDialogRef);
  _toastrNotifiService = inject(ToastrNotifiService);
  _languageService     = inject(LanguageService);
  private _permissionService = inject(PermissionService);

  isLoading = false;
  data: any[] = [];
  columns: any[] = Security_Group_Assigned_Users_Columns;
  selectedRows: any[] = [];
  searchTerm = '';
  roleId: string | null = null;

  pagination: any = {
    pagSize: 10,
    pageNum: 1,
    sortBy: 'nameEn',
    isDescending: false,
    totalElements: 0,
  };
  first!: number;

  // multi-page selection persistence
  private selectedMap = new Map<string, any>();
  searchSubject = new Subject<string>();

  ngOnInit(): void {
    this.roleId = this._dynamicDialogConfig.data?.roleId;
    if (this.roleId) this.getData();

    this.searchSubject
      .pipe(debounceTime(500), distinctUntilChanged())
      .subscribe((term) => {
        this.pagination.pageNum = 1;
        this.getData(term);
      });
  }

  // ───────── GET tenant/roles/{id}/unassigned-users
  getData(searchText: string = '') {
    if (!this.roleId) return;

    const params = {
      pageNumber: this.pagination.pageNum,
      pageSize: this.pagination.pagSize,
      sortBy: this.pagination.sortBy || 'nameEn',
      isDescending: !!this.pagination.isDescending,
      searchTerm: searchText || undefined,
    };

    this.isLoading = true;
    this._apiService
      .get(`tenant/roles/${this.roleId}/unassigned-users`, params)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribeService.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          const raw = res?.data ?? res?.result;
          const items: any[] = Array.isArray(raw) ? raw : raw?.items ?? [];
          const total = Array.isArray(raw) ? raw.length : raw?.totalCount ?? 0;

          this.data = items
            .filter((u: any) => !(u.roles || []).includes('ClientPortal'))
            .map((u: any) => ({ ...u, name: u.nameEn }));

          this.pagination.totalElements = total;
          this.pagination = { ...this.pagination };

          this.selectedRows = this.data.filter((u) =>
            this.selectedMap.has(u.id)
          );
        },
        error: (err) => console.error('[Dialog] GET error', err),
      });
  }

  onSearchChange() {
    this.searchSubject.next(this.searchTerm);
  }

  // ───────── keep selections across pages
  onRowSelectChange(selected: any[]) {
    const pageIds = new Set(this.data.map((u) => u.id));

    for (const id of pageIds) {
      if (!selected.find((u) => u.id === id)) this.selectedMap.delete(id);
    }
    for (const u of selected) this.selectedMap.set(u.id, u);

    this.selectedRows = Array.from(this.selectedMap.values());
  }

  onPageChange(e: any) {
    this.pagination.pagSize = Number(e.rows) || 10;
    this.pagination.pageNum =
      Math.floor((e.first || 0) / (Number(e.rows) || 10)) + 1;
    this.first = e?.first;
    this.getData(this.searchTerm);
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
    this.getData(this.searchTerm);
  }

  // ───────── POST tenant/roles/{id}/users { userIds }
  submit() {
    if (!this.selectedRows.length) return;

    this.isLoading = true;
    const model = { userIds: Array.from(this.selectedMap.keys()) };

    this._apiService
      .post(`tenant/roles/${this.roleId}/users`, model)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribeService.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;
          this._toastrNotifiService.displaySuccess(
            this._languageService.getTransValue('messages.createdSuccessfully')
          );
          this._permissionService.refreshMe();
          this._dynamicDialogRef.close({ success: true });
        },
        error: (err) => {
          this._toastrNotifiService.displayError(
            err?.error?.message || 'Failed to assign users'
          );
        },
      });
  }

  ngOnDestroy() {
    this._unsubscribeService.destroy();
    this.searchSubject.complete();
  }
}