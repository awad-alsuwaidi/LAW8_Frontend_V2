import { Component, inject, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiService } from 'src/app/@core/api/api.service';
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

  protected allData: any[] = [];
  protected data: any[] = [];
  private previousState = new Map<string, any>();

  protected columns: any[] = [];
  protected pagination: any = {
    pagSize: PAGESIZE || 10,
    pageNum: 1,
    orderByDirection: 'ASC',
    search: '',
    userId: null,
    totalElements: 0,
  };
  protected first!: number;
  protected isLoading = false;
  protected isSubmitted = false;
  protected canUpdateCalendar = false;

  constructor() {
    this.canUpdateCalendar = this._permissionService.hasPermission(
      'Update_Security_Calendar',
    );

    this.columns = SECURITY_CALENDAR.filter((col) => {
      if (
        !this.canUpdateCalendar &&
        ['canView', 'canEdit', 'canSeePrivate'].includes(col.field)
      ) {
        return false;
      }
      return true;
    });
  }

  private sharesUrl(viewerUserId: string): string {
    return `Calendar/shares/${viewerUserId}`;
  }

  onFilter(e: any) {
    // ── Normalize اسم حقل البحث لو الفلتر بيبعته باسم مختلف
    const normalized: any = { ...e };
    if (
      normalized.searchTerm !== undefined &&
      normalized.search === undefined
    ) {
      normalized.search = normalized.searchTerm;
    }
    if (
      normalized.searchText !== undefined &&
      normalized.search === undefined
    ) {
      normalized.search = normalized.searchText;
    }

    // ── لو الفلتر لسه بيبعت الشكل القديم، حوّله للشكل الجديد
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
    // خلاص مبقاش في داعي نبعتهم للـ API
    delete normalized.orderByDirection;
    delete normalized.orderBy;

    // ── ابقِ sortBy/isDescending الحاليين لو الفلتر مبعتهومش
    normalized.sortBy = normalized.sortBy ?? this.pagination.sortBy;
    normalized.isDescending =
      normalized.isDescending ?? this.pagination.isDescending;

    const prevUserId = this.pagination.userId;
    const prevSearch = this.pagination.search ?? '';

    this.pagination = { ...this.pagination, ...normalized };

    const currentUserId = this.pagination.userId;
    const currentSearch = this.pagination.search ?? '';

    // 1) مستخدم جديد → fetch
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
      this.pagination.totalElements = 0;
    }
  }

  onSort(e: any) {
    const field = e?.field ?? e?.sortField ?? e?.column?.field ?? e?.dataField;
    let order: number;

    if (typeof e?.order === 'number') order = e.order;
    else if (typeof e?.sortOrder === 'number') order = e.sortOrder;
    else if (typeof e?.isDescending === 'boolean')
      order = e.isDescending ? -1 : 1;
    else order = 1;

    if (!field) return;

    console.log('[Calendar] onSort', { field, order });

    this.pagination.sortBy = field;
    this.pagination.isDescending = order === -1;
    this.pagination.orderByDirection = this.pagination.isDescending
      ? 'DESC'
      : 'ASC';
    this.pagination.pageNum = 1; // ارجع لأول صفحة بعد التغيير

    this.applyPagination();
  }

  onCheck(e: any) {
    const key = e?.ownerUserId ?? e?.id;
    if (!key) return;

    const prev = this.previousState.get(key);
    if (!prev) return;

    const updated = { ...e };

    if (prev.canView && !updated.canView) {
      updated.canEdit = false;
      updated.canSeePrivate = false;
    }
    if (
      (!prev.canEdit && updated.canEdit) ||
      (!prev.canSeePrivate && updated.canSeePrivate)
    ) {
      updated.canView = true;
    }

    const idx = this.allData.findIndex((r) => (r.ownerUserId ?? r.id) === key);
    if (idx !== -1) this.allData[idx] = updated;
    this.previousState.set(key, { ...updated });

    this.applyPagination();
  }

  onPageChange(e: any) {
    this.pagination.pagSize = Number(e.rows) || 10;
    this.pagination.pageNum =
      Math.floor((e.first || 0) / (Number(e.rows) || 10)) + 1;
    this.first = e?.first;
    this.applyPagination();
  }

  getData() {
    const userId = this.pagination.userId;
    if (!userId) {
      console.warn('[Calendar] getData: no userId');
      return;
    }

    this.isLoading = true;
    const url = this.sharesUrl(userId);
    console.log('[Calendar] GET', url);

    this._apiService
      .get(url)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          console.log('[Calendar] response', res);

          const ok = res?.success ?? res?.isSuccess;
          if (!ok) {
            console.warn('[Calendar] success=false, skip');
            return;
          }

          const list: any[] = Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res?.result)
              ? res.result
              : Array.isArray(res?.result?.dataList)
                ? res.result.dataList
                : [];

          console.log('[Calendar] list length:', list.length);

          this.allData = list.map((item) => ({
            ...item,
            id: item.ownerUserId ?? item.id,
          }));

          this.previousState = new Map(
            this.allData.map((item) => [
              item.ownerUserId ?? item.id,
              { ...item },
            ]),
          );

          this.pagination.pageNum = 1;
          this.applyPagination();
          console.log(
            '[Calendar] this.data length after applyPagination:',
            this.data.length,
          );
        },
        error: (err) => console.error('[Calendar] HTTP error', err),
      });
  }


private applyPagination() {
  const search = (this.pagination.search || '')
    .toString()
    .toLowerCase()
    .trim();

  // 1) Filter
  const filtered = search
    ? this.allData.filter(
        (item) =>
          (item.initial || '').toString().toLowerCase().includes(search) ||
          (item.name || '').toString().toLowerCase().includes(search) ||
          (item.titleName || '').toString().toLowerCase().includes(search),
      )
    : this.allData.slice();   // ← copy عشان sort ما يعدلش allData

  // 2) Sort  ← الجزء الجديد
  const sortBy = this.pagination.sortBy || 'name';
  const isDesc = !!this.pagination.isDescending;
  filtered.sort((a, b) => {
    const av = (a?.[sortBy] ?? '').toString().toLowerCase();
    const bv = (b?.[sortBy] ?? '').toString().toLowerCase();
    const cmp = av.localeCompare(bv);
    return isDesc ? -cmp : cmp;
  });

  // 3) Paginate
  const total = filtered.length;
  const rawSize = Number(this.pagination.pagSize);
  const pageSize = Number.isFinite(rawSize) && rawSize > 0 ? rawSize : 10;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (!this.pagination.pageNum || this.pagination.pageNum < 1)
    this.pagination.pageNum = 1;
  if (this.pagination.pageNum > totalPages)
    this.pagination.pageNum = totalPages;

  const start = (this.pagination.pageNum - 1) * pageSize;
  const end = start + pageSize;

  this.data = filtered.slice(start, end);

  console.log('[Calendar] applyPagination', {
    total,
    pageSize,
    pageNum: this.pagination.pageNum,
    sortBy,
    isDescending: isDesc,
    dataLength: this.data.length,
    search,
  });

  this.pagination = {
    ...this.pagination,
    pagSize: pageSize,
    totalElements: total,
  };
}

  onSubmit() {
    const userId = this.pagination?.userId;
    if (!userId) {
      this._toastrNotifiService.displayError(
        this._languageService.getTransValue('messages.selectUserFirst') ||
          'Please select a user first',
      );
      return;
    }

    const model = {
      items: this.allData.map((item) => ({
        ownerUserId: item.ownerUserId ?? item.id,
        canView: !!item.canView,
        canSeePrivate: !!item.canSeePrivate,
        canEdit: !!item.canEdit,
      })),
    };

    this.isSubmitted = true;
    console.log('[Calendar] PUT', this.sharesUrl(userId), model);

    this._apiService
      .put(this.sharesUrl(userId), model)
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
        error: (err) => console.error('[Calendar] PUT error', err),
      });
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}
