import { Component, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PAGESIZE } from 'src/app/@core/utilities/defines';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { SharedModule } from 'src/app/@shared/shared.module';
import { SECURITY_TIMESHEET } from './security-timesheet-columns.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { finalize } from 'rxjs';
import { SecurityTimesheetFilterEditorComponent } from './components/security-timesheet-filter-editor/security-timesheet-filter-editor.component';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { PermissionService } from 'src/app/@core/services/permission.service';

@Component({
  selector: 'app-security-timesheet',
  standalone: true,
  imports: [
    SharedTableComponent,
    SharedModule,
    SharedButtonComponent,
    SecurityTimesheetFilterEditorComponent,
  ],
  templateUrl: './security-timesheet.component.html',
  styleUrl: './security-timesheet.component.scss',
})
export class SecurityTimesheetComponent implements OnDestroy {
  private _unsubscribe = inject(UnsubscribeService);
  private _apiService = inject(ApiService);
  protected _router = inject(Router);
  protected _route = inject(ActivatedRoute);
  _languageService = inject(LanguageService);
  _toastrNotifiService = inject(ToastrNotifiService);
  private _permissionService = inject(PermissionService);

  protected data: any[] = [];
  protected columns: any[] = [];
  private previousState = new Map<string, any>();
  private changes = new Map<string, any>();
  private searchTimer: any;

  protected pagination: any = {
    pagSize: PAGESIZE || 10,
    pageNum: 1,
    orderBy: 'name',
    orderByDirection: 'ASC',
    search: '',
    userId: null,
    totalElements: 0,
  };

  protected first = 0;
  protected isLoading = false;
  protected isSubmitted = false;
  protected canUpdateTimesheet = false;

  constructor() {
    this.canUpdateTimesheet = this._permissionService.hasPermission(
      'Update_Security_Timesheet',
    );

    this.columns = SECURITY_TIMESHEET.filter(
      (col) => this.canUpdateTimesheet || !['view', 'add'].includes(col.field),
    );
  }

  // ───────────────────────── Filter ─────────────────────────
  onFilter(e: any) {
    const prevUserId = this.pagination.userId;
    const prevSearch = this.pagination.search ?? '';

    const userId = e?.userId ?? null;
    const search = e?.search ?? e?.searchTerm ?? '';
    this.pagination = { ...this.pagination, userId, search };

    if (!userId) {
      this.resetRows();
      return;
    }

    if (userId !== prevUserId) {
      this.changes.clear();
      this.goToFirstPage();
      this.getData();
      return;
    }

    if (search !== prevSearch) {
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => {
        this.goToFirstPage();
        this.getData();
      }, 300);
    }
  }

  // ───────────────────────── Checkbox (View is the master) ─────────────────────────
  onCheck(e: any) {
    const key = e?.id;
    if (!key) return;

    const prev = this.previousState.get(key);
    const updated = { ...e };

    if (prev) {
      if (!prev.add && updated.add) updated.view = true;
      if (prev.view && !updated.view) updated.add = false;
    }

    const idx = this.data.findIndex((r) => r.id === key);
    if (idx !== -1) {
      this.data[idx] = updated;
      this.data = [...this.data];
    }
    this.previousState.set(key, { ...updated });
    this.changes.set(key, { ...updated });
  }

  // ───────────────────────── Sort / Page ─────────────────────────
  onSort(e: any) {
    const field = e?.field ?? e?.sortBy;
    if (!field) return;
    const isDesc =
      typeof e?.isDescending === 'boolean' ? e.isDescending : e?.order === -1;

    this.pagination.orderBy = field;
    this.pagination.orderByDirection = isDesc ? 'DESC' : 'ASC';
    this.goToFirstPage();
    this.getData();
  }

  onPageChange(e: any) {
    const rows = Number(e?.rows) || 10;
    this.pagination.pagSize = rows;
    this.pagination.pageNum = Math.floor((e?.first || 0) / rows) + 1;
    this.first = e?.first ?? 0;
    this.getData();
  }

  // ───────────────────────── GET ─────────────────────────
  getData() {
    const userId = this.pagination.userId;
    if (!userId) return;

    const params: any = {
      userId,
      pagSize: this.pagination.pagSize,
      pageNum: this.pagination.pageNum,
      orderBy: this.pagination.orderBy,
      orderByDirection: this.pagination.orderByDirection,
    };
    if (this.pagination.search) params.search = this.pagination.search;

    this.isLoading = true;
    this._apiService
      .get(API_Config.timesheetSecurity.get, params)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          if (!res?.isSuccess) {
            this.showError(res);
            return;
          }

          const page = res.result ?? {};
          const list: any[] = page.dataList ?? [];

          this.data = list.map((row) => {
            const id = row.id ?? row.userId;
            return this.changes.get(id) ?? {
              ...row,
              id,
              add: !!row.add,
              view: !!row.view,
            };
          });
          this.data.forEach((row) =>
            this.previousState.set(row.id, { ...row }),
          );

          this.pagination = {
            ...this.pagination,
            totalElements: page.totalCount ?? list.length,
          };
        },
        error: (err) => this.showError(err?.error ?? err),
      });
  }

  // ───────────────────────── POST (Taha Note this is changed rows only) ─────────────────────────
  onSubmit() {
    const userId = this.pagination.userId;
    if (!userId) {
      this._toastrNotifiService.displayError(
        this._languageService.getTransValue('messages.selectUserFirst') ||
          'Please select a user first',
      );
      return;
    }

    if (!this.changes.size) {
      this._toastrNotifiService.displayError('No changes to save');
      return;
    }

    const body = {
      userId,
      tmsList: Array.from(this.changes.values()).map((r) => ({
        userId: r.id,
        add: !!r.add,
        view: !!r.view,
      })),
    };

    this.isSubmitted = true;
    this._apiService
      .post(API_Config.timesheetSecurity.update, body)
      .pipe(
        finalize(() => (this.isSubmitted = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          if (!res?.isSuccess) {
            this.showError(res);
            return;
          }
          this.changes.clear();
          this._toastrNotifiService.displaySuccess(
            this._languageService.getTransValue('messages.updateSuccessfully'),
          );
          this.getData();
        },
        error: (err) => this.showError(err?.error ?? err),
      });
  }

  // ───────────────────────── Helpers ─────────────────────────
  private goToFirstPage() {
    this.pagination.pageNum = 1;
    this.first = 0;
  }

  private resetRows() {
    this.data = [];
    this.changes.clear();
    this.previousState.clear();
    this.pagination.totalElements = 0;
    this.goToFirstPage();
  }

  private showError(body: any) {
    const msg =
      (Array.isArray(body?.error) ? body.error[0] : body?.error) ||
      (Array.isArray(body?.errors) ? body.errors[0] : null) ||
      body?.message ||
      'Something went wrong';
    this._toastrNotifiService.displayError(String(msg));
  }

  ngOnDestroy(): void {
    clearTimeout(this.searchTimer);
    this._unsubscribe.destroy();
  }
}
