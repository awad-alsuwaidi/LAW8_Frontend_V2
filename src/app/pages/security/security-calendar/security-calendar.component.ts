import { Component, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiService } from 'src/app/@core/api/api.service';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { PAGESIZE } from 'src/app/@core/utilities/defines';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { SECURITY_CALENDAR } from './security-calendar-columns.config';
import { SharedModule } from 'src/app/@shared/shared.module';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { SecurityTimesheetFilterEditorComponent } from '../security-timesheet/components/security-timesheet-filter-editor/security-timesheet-filter-editor.component';
import { PermissionService } from 'src/app/@core/services/permission.service';

@Component({
  selector: 'app-security-calendar',
  standalone: true,
  imports: [
    SharedTableComponent,
    SharedModule,
    SharedButtonComponent,
    SecurityTimesheetFilterEditorComponent,
  ],
  templateUrl: './security-calendar.component.html',
  styleUrl: './security-calendar.component.scss',
})
export class SecurityCalendarComponent implements OnDestroy {
  private _unsubscribe = inject(UnsubscribeService);
  private _apiService = inject(ApiService);
  protected _router = inject(Router);
  protected _route = inject(ActivatedRoute);
  _languageService = inject(LanguageService);
  _toastrNotifiService = inject(ToastrNotifiService);
  private _permissionService = inject(PermissionService);

  protected data: any[] = [];
  private previousState = new Map<string, any>();
  private changes = new Map<string, any>();
  private searchTimer: any;

  protected columns: any[] = [];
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
  protected canUpdateCalendar = false;

  constructor() {
    this.canUpdateCalendar = this._permissionService.hasPermission(
      'Update_Security_Calendar',
    );

    this.columns = SECURITY_CALENDAR.filter(
      (col) =>
        this.canUpdateCalendar ||
        !['view', 'edit', 'private'].includes(col.field),
    );
  }

  // ───────────────────────── Filter ─────────────────────────
  onFilter(e: any) {
    const prevUserId = this.pagination.userId;
    const prevSearch = this.pagination.search ?? '';

    const userId = e?.userId ?? null;
    const search = e?.search ?? e?.searchTerm ?? e?.searchText ?? '';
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

  // ───────────────────────── Checkbox (View is the master) ─────────────────────────
  onCheck(e: any) {
    const key = e?.id;
    if (!key) return;

    const prev = this.previousState.get(key);
    const updated = { ...e };

    if (prev) {
      if (prev.view && !updated.view) {
        updated.edit = false;
        updated.private = false;
      }
      if (
        (!prev.edit && updated.edit) ||
        (!prev.private && updated.private)
      ) {
        updated.view = true;
      }
    }

    const idx = this.data.findIndex((r) => r.id === key);
    if (idx !== -1) {
      this.data[idx] = updated;
      this.data = [...this.data];
    }
    this.previousState.set(key, { ...updated });
    this.changes.set(key, { ...updated });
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
      .get(API_Config.calendarSecurity.get, params)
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
              view: !!row.view,
              edit: !!row.edit,
              private: !!row.private,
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

  // ───────────────────────── POST (Tahaaaa Note this is changed rows only) ─────────────────────────
  onSubmit() {
    const userId = this.pagination?.userId;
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
        view: !!r.view,
        edit: !!r.edit,
        private: !!r.private,
      })),
    };

    this.isSubmitted = true;
    this._apiService
      .post(API_Config.calendarSecurity.update, body)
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
