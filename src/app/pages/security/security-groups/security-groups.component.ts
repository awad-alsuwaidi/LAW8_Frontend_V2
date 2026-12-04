import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { PAGESIZE } from 'src/app/@core/utilities/defines';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { Group_Columns } from './security-groups-columns.config';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { SecurityGroupsFilterComponent } from './components/security-groups-filter/security-groups-filter.component';
import { TranslateModule } from '@ngx-translate/core';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { ApiService } from 'src/app/@core/api/api.service';
import { ConfirmDialogType } from 'src/app/@shared/enums/confirm-dialog-type';
import { SharedConfirmDialogComponent } from 'src/app/@shared/components/shared-confirm-dialog/shared-confirm-dialog.component';
import { PermissionService } from 'src/app/@core/services/permission.service';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-security-groups',
  standalone: true,
  imports: [
    SharedTableComponent,
    SecurityGroupsFilterComponent,
    TranslateModule,
    SharedButtonComponent,
    RouterModule,
  ],
  templateUrl: './security-groups.component.html',
  styleUrl: './security-groups.component.scss',
})
export class SecurityGroupsComponent implements OnInit, OnDestroy {
  private _unsubscribe         = inject(UnsubscribeService);
  private _dialogService       = inject(DialogService);
  private _languageService     = inject(LanguageService);
  private _toastrNotifiService = inject(ToastrNotifiService);
  private _apiService          = inject(ApiService);
  protected _router            = inject(Router);
  protected _route             = inject(ActivatedRoute);
  _permissionService           = inject(PermissionService);
  private deleteDialogRef!: DynamicDialogRef;

  protected allData: any[] = [];
  protected data: any[]    = [];
  protected columns: any[] = Group_Columns;
  protected isLoading = false;
  protected first!: number;

  protected pagination: any = {
    pagSize: PAGESIZE || 10,
    pageNum: 1,
    sortBy: 'name',
    isDescending: false,
    search: '',
    totalElements: 0,
  };

  hasPermission(p: string) { return this._permissionService.hasPermission(p); }

  ngOnInit() { this.getData(); }

  // ───────── GET tenant/roles (array, client-side paging/sort/search)
  getData() {
    this.isLoading = true;
    this._apiService
      .get('tenant/roles')
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          const list = Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res?.result)
              ? res.result
              : Array.isArray(res?.result?.dataList)
                ? res.result.dataList
                : [];

          this.allData = list;
          this.applyPagination();
        },
        error: (err) => console.error('[Groups] GET error', err),
      });
  }

  // ───────── Search
  onFilter(e: any) {
    const search = (e?.search ?? '').toString().trim();
    if (search === this.pagination.search) return;
    this.pagination.search = search;
    this.pagination.pageNum = 1;
    this.applyPagination();
  }

  // ───────── Sort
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
    this.applyPagination();
  }

  // ───────── Page change
  onPageChange(e: any) {
    this.pagination.pagSize = Number(e.rows) || 10;
    this.pagination.pageNum =
      Math.floor((e.first || 0) / (Number(e.rows) || 10)) + 1;
    this.first = e?.first;
    this.applyPagination();
  }

  // ───────── Client filter / sort / paginate
  private applyPagination() {
    const search = (this.pagination.search || '').toLowerCase().trim();

    const filtered = search
      ? this.allData.filter(
          (r) =>
            (r.name || '').toLowerCase().includes(search) ||
            (r.nameAr || '').toLowerCase().includes(search)
        )
      : this.allData.slice();

    const sortBy = this.pagination.sortBy || 'name';
    const isDesc = !!this.pagination.isDescending;
    filtered.sort((a, b) => {
      const av = (a?.[sortBy] ?? '').toString().toLowerCase();
      const bv = (b?.[sortBy] ?? '').toString().toLowerCase();
      const cmp = av.localeCompare(bv);
      return isDesc ? -cmp : cmp;
    });

    const total = filtered.length;
    const rawSize = Number(this.pagination.pagSize);
    const pageSize = Number.isFinite(rawSize) && rawSize > 0 ? rawSize : 10;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (!this.pagination.pageNum || this.pagination.pageNum < 1)
      this.pagination.pageNum = 1;
    if (this.pagination.pageNum > totalPages)
      this.pagination.pageNum = totalPages;

    const start = (this.pagination.pageNum - 1) * pageSize;
    this.data = filtered.slice(start, start + pageSize);

    this.pagination = {
      ...this.pagination,
      pagSize: pageSize,
      totalElements: total,
    };
  }

  // ───────── Delete flow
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
            { value: rowData?.name }
          ),
          message: this._languageService.getTransValue(
            'Are you sure you want to remove this Group?'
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
              command: () => this.deleteRole(rowData.id),
            },
          ],
        },
      }
    );
  }

  private deleteRole(roleId: string) {
    this._apiService
      .delete(`tenant/roles/${roleId}`)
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
            res?.message || 'Role deleted.'
          );
          this.deleteDialogRef?.close();
        },
        error: (err) => {
          // 409: "Role 'X' is still held by N user(s)..."
          const msg =
            err?.error?.message || err?.message || 'Failed to delete role';
          this._toastrNotifiService.displayError(msg);
          this.deleteDialogRef?.close();
        },
      });
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}