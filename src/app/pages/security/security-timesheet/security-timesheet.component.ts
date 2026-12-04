import { Component, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PAGESIZE } from 'src/app/@core/utilities/defines';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { SharedModule } from 'src/app/@shared/shared.module';
import { SECURITY_TIMESHEET } from './security-timesheet-columns.config';
import { ApiService } from 'src/app/@core/api/api.service';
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

  /** كل الصفوف الراجعة من السيرفر (نداء واحد) */
  protected allData: any[] = [];
  /** الصفحة الحالية للعرض */
  protected data: any[] = [];
  protected columns: any[] = [];

  /** snapshot لكل صف — عشان نعرف إيه اللي اتغير في الـ checkbox */
  private previousState = new Map<string, any>();

  protected pagination: any = {
    pagSize: PAGESIZE || 10,
    pageNum: 1,
    sortBy: 'name',
    isDescending: false,
    search: '',
    userId: null,
    totalElements: 0,
  };

  protected first!: number;
  protected isLoading = false;
  protected isSubmitted = false;
  protected canUpdateTimesheet = false;

  constructor() {
    this.canUpdateTimesheet = this._permissionService.hasPermission(
      'Update_Security_Timesheet',
    );

    this.columns = SECURITY_TIMESHEET.filter((col) => {
      if (
        !this.canUpdateTimesheet &&
        ['canView', 'canAdd'].includes(col.field)
      ) {
        return false;
      }
      return true;
    });
  }

  private delegatesUrl(userId: string): string {
    return `TimesheetSecurity/delegates/${userId}`;
  }

  // ───────────────────────── Filter ─────────────────────────
  onFilter(e: any) {
    const normalized: any = { ...e };
    if (
      normalized.searchTerm !== undefined &&
      normalized.search === undefined
    ) {
      normalized.search = normalized.searchTerm;
    }
    if (
      normalized.orderByDirection !== undefined &&
      normalized.isDescending === undefined
    ) {
      normalized.isDescending =
        String(normalized.orderByDirection).toUpperCase() === 'DESC';
    }
    if (normalized.orderBy !== undefined && normalized.sortBy === undefined) {
      normalized.sortBy = normalized.orderBy;
    }
    delete normalized.searchTerm;
    delete normalized.orderByDirection;
    delete normalized.orderBy;

    normalized.sortBy = normalized.sortBy ?? this.pagination.sortBy;
    normalized.isDescending =
      normalized.isDescending ?? this.pagination.isDescending;

    const prevUserId = this.pagination.userId;
    const prevSearch = this.pagination.search ?? '';

    this.pagination = { ...this.pagination, ...normalized };

    const currentUserId = this.pagination.userId;
    const currentSearch = this.pagination.search ?? '';

    if (currentUserId && currentUserId !== prevUserId) {
      this.allData = [];
      this.data = [];
      this.previousState.clear();
      this.pagination.pageNum = 1;
      this.getData();
      return;
    }

    if (currentUserId && currentSearch !== prevSearch) {
      this.pagination.pageNum = 1;
      this.applyPagination();
      return;
    }

    if (!currentUserId) {
      this.allData = [];
      this.data = [];
      this.previousState.clear();
      this.pagination.totalElements = 0;
    }
  }

  // ───────────────────────── Checkbox (with View-as-master rule) ─────────────────────────
  onCheck(e: any) {
    const key = e?.ownerUserId ?? e?.id;
    if (!key) return;

    const prev = this.previousState.get(key);
    const updated = { ...e };

    if (prev) {
      // ✅ canAdd اتعلّم → canView يتعلم تلقائيًا
      if (!prev.canAdd && updated.canAdd) {
        updated.canView = true;
      }
      // ✅ canView اتشال → canAdd يتشال تلقائيًا
      if (prev.canView && !updated.canView) {
        updated.canAdd = false;
      }
    }

    // حدّث allData (replace عشان الـ shared-table يشوف التغيير)
    const idx = this.allData.findIndex((r) => (r.ownerUserId ?? r.id) === key);
    if (idx !== -1) this.allData[idx] = updated;

    // حدّث الـ snapshot
    this.previousState.set(key, { ...updated });

    // re-render
    this.applyPagination();
  }

  // ───────────────────────── Sort ─────────────────────────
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

  // ───────────────────────── Page ─────────────────────────
  onPageChange(e: any) {
    this.pagination.pagSize = Number(e.rows) || 10;
    this.pagination.pageNum =
      Math.floor((e.first || 0) / (Number(e.rows) || 10)) + 1;
    this.first = e?.first;
    this.applyPagination();
  }

  // ───────────────────────── GET delegates/{userId} ─────────────────────────
  getData() {
    const userId = this.pagination.userId;
    if (!userId) return;

    this.isLoading = true;
    this._apiService
      .get(this.delegatesUrl(userId))
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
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

          this.allData = list.map((item: any) => ({
            ...item,
            id: item.ownerUserId ?? item.id,
          }));

          // ── snapshot لكل صف (نقطة البداية)
          this.previousState = new Map(
            this.allData.map((item) => [
              item.ownerUserId ?? item.id,
              { ...item },
            ]),
          );

          this.pagination.pageNum = 1;
          this.applyPagination();
        },
        error: (err) => console.error('[Timesheet] GET error', err),
      });
  }

  // ───────────────────────── Client filter/sort/page ─────────────────────────
  private applyPagination() {
    const search = (this.pagination.search || '').toLowerCase().trim();

    const filtered = search
      ? this.allData.filter(
          (r) =>
            (r.initial || '').toLowerCase().includes(search) ||
            (r.name || '').toLowerCase().includes(search) ||
            (r.titleName || '').toLowerCase().includes(search),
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

  // ───────────────────────── Save (PUT delegates/{userId}) ─────────────────────────
  onSubmit() {
    const userId = this.pagination.userId;
    if (!userId) {
      this._toastrNotifiService.displayError(
        this._languageService.getTransValue('messages.selectUserFirst') ||
          'Please select a user first',
      );
      return;
    }

    const items = this.allData
      .filter((r) => r.canView || r.canAdd)
      .map((r) => ({
        ownerUserId: r.ownerUserId ?? r.id,
        canAdd: !!r.canAdd,
        canView: !!r.canView,
      }));

    this.isSubmitted = true;
    this._apiService
      .put(this.delegatesUrl(userId), { items })
      .pipe(
        finalize(() => (this.isSubmitted = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          const list = Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res?.result)
              ? res.result
              : null;

          if (Array.isArray(list)) {
            this.allData = list.map((item: any) => ({
              ...item,
              id: item.ownerUserId ?? item.id,
            }));

            this.previousState = new Map(
              this.allData.map((item) => [
                item.ownerUserId ?? item.id,
                { ...item },
              ]),
            );

            this.applyPagination();
          }

          const text = this._languageService.getTransValue(
            'messages.updateSuccessfully',
          );
          this._toastrNotifiService.displaySuccess(text);
        },
        error: (err) => {
          this._toastrNotifiService.displayError(
            err?.error?.message || 'Failed to save',
          );
        },
      });
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}
