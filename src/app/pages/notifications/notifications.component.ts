import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { DialogService } from 'primeng/dynamicdialog';
import { PAGESIZE } from 'src/app/@core/utilities/defines';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { SharedSearchComponent } from 'src/app/@shared/components/shared-search/shared-search.component';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { SharedModule } from 'src/app/@shared/shared.module';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { Notifications_Columns } from './notifications-columns.config';
import { NotificationFilterEditorComponent } from './components/notification-filter-editor/notification-filter-editor.component';
import { NotificationDto } from 'src/app/layout/components/topbar/app-notification/interface/notification.interface';
import { NotificationsService } from 'src/app/layout/components/topbar/app-notification/service/notifications.service';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [
    SharedButtonComponent,
    SharedTableComponent,
    SharedModule,
    SharedSearchComponent,
  ],
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.scss',
})
export class NotificationsComponent implements OnInit, OnDestroy {
  private _router = inject(Router);
  private _svc = inject(NotificationsService);
  private _unsubscribe = inject(UnsubscribeService);
  private _dialogService = inject(DialogService);
  private _toastr = inject(ToastrNotifiService);
  private _lang = inject(LanguageService);

  loading = false;
  filterModel: any = {};
  first = 0;
  pagination: any = {
    pagSize: PAGESIZE,
    pageNum: 1,
    orderBy: 'createdAtUtc',
    orderByDirection: 'DESC',
    totalElements: 0,
  };

  data: NotificationDto[] = [];
  columns = Notifications_Columns;
  selectedRows: NotificationDto[] = [];

  unreadCount = 0;
  readCount = 0;

  ngOnInit(): void {
    this._svc.connect();

    this._svc.counts$
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe((c) => {
        this.unreadCount = c.unreadCount;
        this.readCount = c.readCount;
      });

    this._svc.incoming$
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe((n) => {
        if (
          this.pagination.pageNum !== 1 ||
          this.pagination.orderByDirection !== 'DESC'
        )
          return;
        this.data = [n, ...this.data.filter((x) => x.id !== n.id)].slice(
          0,
          this.pagination.pagSize,
        );
        this.pagination = {
          ...this.pagination,
          totalElements: this.pagination.totalElements + 1,
        };
        this.syncSelected();
      });

    this._svc.refreshCount();
    this.getData();
  }

  getData(): void {
    this.loading = true;
    this._svc
      .getMy(this.buildParams())
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res) => {
          const { items, total } = this._svc.extractList(res);
          this.data = items;
          this.pagination = { ...this.pagination, totalElements: total };
          this.syncSelected();
          this.loading = false;
        },
        error: (err) => {
          console.error('[notifications] request failed', err);
          this.data = [];
          this.selectedRows = [];
          this.pagination.totalElements = 0;
          this.loading = false;
        },
      });
  }

  markAllRead(): void {
    const idsAtRequest = new Set(this.data.map((x) => x.id));

    this._svc
      .markAllRead()
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          if (res?.success === false) {
            this._toastr.displayError(
              res?.message ||
                this._lang.getTransValue('common.somethingWentWrong') ||
                'Something went wrong',
            );
            return;
          }

          this.data = this.data.map((x) =>
            idsAtRequest.has(x.id) ? { ...x, isRead: true } : x,
          );
          this.selectedRows = [];
          this._toastr.displaySuccess(
            this._lang.getTransValue('topBar.markAllAsReadmessage'),
          );
        },
        error: (err) => {
          console.error('[markAllRead] http error:', err);
          this._toastr.displayError(
            err?.error?.message ||
              this._lang.getTransValue('common.somethingWentWrong') ||
              'Something went wrong, please try again',
          );
        },
      });
  }

  toggleRead(row: NotificationDto): void {
    if ((row as any)._pending) return;
    (row as any)._pending = true;

    const wasRead = row.isRead;
    const call$ = wasRead
      ? this._svc.markUnread(row.id)
      : this._svc.markRead(row.id);

    call$
      .pipe(
        this._unsubscribe.takeUntilDestroy(),
        finalize(() => ((row as any)._pending = false)),
      )
      .subscribe({
        next: (res: any) => {
          if (res?.success === false) {
            if (this.isNotFound(res)) {
              this.data = this.data.filter((x) => x.id !== row.id);
              this.syncSelected();
              this._toastr.displayError(
                res?.message || 'Notification no longer exists',
              );
              return;
            }

            this._toastr.displayError(
              res?.message ||
                this._lang.getTransValue('Some thing Went Wrong') ||
                'Something went wrong',
            );
            return;
          }

          this.data = this.data.map((x) =>
            x.id === row.id ? { ...x, isRead: !wasRead } : x,
          );
          this.syncSelected();
        },
        error: (err) => {
          console.error('[toggleRead] http error:', err);
          this._toastr.displayError(
            err?.error?.message ||
              this._lang.getTransValue('Some thing Went Wrong') ||
              'Something went wrong, please try again',
          );
        },
      });
  }

  deleteNotification(row: NotificationDto): void {
    this._svc
      .delete(row.id)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          if (res?.success === false) {
            if (this.isNotFound(res)) {
              this.removeFromUi(row.id);
              this._toastr.displayError(
                res?.message || 'Notification no longer exists',
              );
              return;
            }

            this._toastr.displayError(
              res?.message ||
                this._lang.getTransValue('Some thing Went Wrong') ||
                'Something went wrong',
            );
            return;
          }
          this.removeFromUi(row.id);
          this._toastr.displaySuccess(
            res?.message ||
              this._lang.getTransValue('common.deletedSuccessfully'),
          );
        },
        error: (err) => {
          console.error('[deleteNotification] http error:', err);
          this._toastr.displayError(
            err?.error?.message ||
              this._lang.getTransValue('common.somethingWentWrong') ||
              'Something went wrong, please try again',
          );
        },
      });
  }

  private isNotFound(res: any): boolean {
    const msg = String(res?.message ?? '').toLowerCase();
    return msg.includes('no notification') || msg.includes('not found');
  }

  private removeFromUi(id: number): void {
    this.data = this.data.filter((x) => x.id !== id);

    const newTotal = Math.max(0, this.pagination.totalElements - 1);
    this.pagination = { ...this.pagination, totalElements: newTotal };
    const maxPage = Math.max(1, Math.ceil(newTotal / this.pagination.pagSize));
    if (this.data.length === 0 && this.pagination.pageNum > maxPage) {
      this.pagination.pageNum = maxPage;
      this.first = (maxPage - 1) * this.pagination.pagSize;
      this.getData();
      return;
    }

    this.syncSelected();
  }

  private buildParams(): URLSearchParams {
    const p = new URLSearchParams();

    p.set('PageNumber', String(this.pagination.pageNum));
    p.set('PageSize', String(this.pagination.pagSize));
    p.set('SortBy', this.pagination.orderBy);
    p.set('IsDescending', String(this.pagination.orderByDirection === 'ASC'));

    if (this.filterModel?.search) p.set('SearchTerm', this.filterModel.search);

    if (this.filterModel.status === 'READ') p.set('isRead', 'true');
    if (this.filterModel.status === 'UNREAD') p.set('isRead', 'false');
    (this.filterModel.module ?? []).forEach((m: any) =>
      p.append('category', String(m?.value ?? m?.id ?? m)),
    );
    if (this.filterModel.dateFrom)
      p.set('from', this.toDateOnly(this.filterModel.dateFrom));
    if (this.filterModel.dateTo)
      p.set('to', this.toDateOnly(this.filterModel.dateTo));

    return p;
  }

  private toDateOnly(date: any): string {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private syncSelected(): void {
    this.selectedRows = this.data.filter((x) => !x.isRead);
  }

  viewNotification(row: NotificationDto): void {
    if (!row.isRead) {
      this._svc
        .markRead(row.id)
        .pipe(this._unsubscribe.takeUntilDestroy())
        .subscribe(() => {
          row.isRead = true;
          this.syncSelected();
        });
    }
    this.navigateToModule(row);
  }

  openFilterEditor(): void {
    const ref = this._dialogService.open(NotificationFilterEditorComponent, {
      header: 'Filter',
      width: '40vw',
      data: { formlyModel: this.filterModel },
    });
    ref.onClose.pipe(this._unsubscribe.takeUntilDestroy()).subscribe((res) => {
      if (res) {
        this.filterModel = res;
        this.pagination.pageNum = 1;
        this.getData();
      }
    });
  }

  onPageChange(e: any): void {
    this.pagination.pagSize = e.rows;
    this.pagination.pageNum = e.first / e.rows + 1;
    this.first = e.first;
    this.getData();
  }

  onSortChange(event: any): void {
    this.pagination.orderBy = event.field;
    this.pagination.orderByDirection = event.order === 1 ? 'ASC' : 'DESC';
    this.getData();
  }

  getNotificationIconPath(item: NotificationDto): string {
    const folder = item.isRead ? 'Read' : 'Unread';
    const c = (item.category || '').toLowerCase();
    let icon = 'matter';
    if (c.includes('task') || c.includes('reminder')) icon = 'task';
    else if (c.includes('hearing')) icon = 'hearing session';
    else if (c.includes('meeting')) icon = 'meeting';
    else if (c.includes('client') || c.includes('portal')) icon = 'client';
    else if (c.includes('call')) icon = 'call';
    return `assets/images/icons/notification/${folder}/${icon}.svg`;
  }

  navigateToModule(item: NotificationDto): void {
    const m = item.matterId;
    const c = (item.category || '').toLowerCase();
    const k = (item.kind || '').toLowerCase();
    if (!m) return;
    if (
      c.includes('task') ||
      k.startsWith('task') ||
      k.startsWith('reminder')
    ) {
      this._router.navigate([`/matters/${m}/tasks`]);
    } else if (
      c.includes('activity') ||
      k.startsWith('activity') ||
      k.startsWith('hearing')
    ) {
      this._router.navigate([`/matters/${m}/activities`]);
    } else {
      this._router.navigate(['/matters', m]);
    }
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}
