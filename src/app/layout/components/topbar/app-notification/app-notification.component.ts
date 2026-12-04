import { trigger, state, style, transition, animate } from '@angular/animations';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { SharedModule } from 'src/app/@shared/shared.module';
import { ClickOutsideDirective } from 'src/app/@shared/directives/click-outside.directive';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { NotificationDto } from './interface/notification.interface';
import { NotificationsService } from './service/notifications.service';

@Component({
  selector: 'app-notification',
  standalone: true,
  imports: [SharedModule, ClickOutsideDirective, ToastModule],
  templateUrl: './app-notification.component.html',
  styleUrl: './app-notification.component.scss',
  providers: [MessageService],
  animations: [
    trigger('openClose', [
      state('open', style({ opacity: 1, transform: 'translateY(0)', visibility: 'visible' })),
      state('closed', style({ opacity: 0, transform: 'translateY(-20px)', visibility: 'hidden' })),
      transition('open => closed', [animate('0.2s')]),
      transition('closed => open', [animate('0.2s')]),
    ]),
  ],
})
export class AppNotificationComponent implements OnInit, OnDestroy {
  readonly MAX_MINIMIZED_ITEMS = 20;

  private _svc = inject(NotificationsService);
  private _unsubscribe = inject(UnsubscribeService);
  private _router = inject(Router);
  private _cdr = inject(ChangeDetectorRef);
  private _messageService = inject(MessageService);
  private _toastr = inject(ToastrNotifiService);
  private _lang = inject(LanguageService);

  isOpen = false;
  notifications: NotificationDto[] = [];
  notificationCount = 0;

  ngOnInit(): void {
    this._svc.unreadCount$
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe((c) => {
        this.notificationCount = c;
        this._cdr.markForCheck();
      });

    // Live push: notification arrives complete, put it first in the list
    this._svc.incoming$
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe((n) => {
        if (this.isOpen) {
          this.notifications = [n, ...this.notifications.filter((x) => x.id !== n.id)].slice(
            0,
            this.MAX_MINIMIZED_ITEMS
          );
        }
        this._messageService.add({
          severity: 'info',
          summary: this.getTitle(n),
          detail: n.body,
          life: 3000,
        });
        this._cdr.markForCheck();
      });
  }

  toggleMenu(): void {
    this.isOpen ? this.closeMenu() : this.openMenu();
  }

  closeMenu(): void {
    this.isOpen = false;
  }

private openMenu(): void {
  this.isOpen = true;
  const params = new URLSearchParams({
    PageNumber: '1',
    PageSize: String(this.MAX_MINIMIZED_ITEMS),
    SortBy: 'createdAtUtc',
    IsDescending: 'true',
  });

  this._svc.getMy(params).pipe(this._unsubscribe.takeUntilDestroy()).subscribe((res) => {
    this.notifications = this._svc.extractList(res).items;
    this._cdr.markForCheck();
  });

  this._svc.bellOpened().pipe(this._unsubscribe.takeUntilDestroy()).subscribe({
    next: () => {},
  });
}

  markAllAsRead(): void {
    this._svc
      .markAllRead()
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe(() => {
        this.notifications = this.notifications.map((x) => ({ ...x, isRead: true }));
        this._svc.unreadCount$.next(0);
        this._toastr.displaySuccess(this._lang.getTransValue('topBar.markAllAsReadmessage'));
        this._cdr.markForCheck();

        
      });
  }

  onNotificationClick(item: NotificationDto): void {
    const go = () => {
      this.closeMenu();
      this.navigateToModule(item);
    };

    if (item.isRead) return go();

    this._svc
      .markRead(item.id)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: () => {
          item.isRead = true;
          this._svc.unreadCount$.next(Math.max(0, this.notificationCount - 1));
          go();
        },
        error: () => go(),
      });
  }

  goToAllNotifications(): void {
    this.closeMenu();
    this._router.navigate(['/notifications']);
  }

  getTitle(item: NotificationDto): string {
    const ar = this._lang.getSelectedLanguage?.() === 'ar';
    return (ar ? item.titleAr : item.titleEn) || item.title;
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

  /** Shared with the notifications page logic */
  navigateToModule(item: NotificationDto): void {
    const m = item.matterId;
    const c = (item.category || '').toLowerCase();
    const k = (item.kind || '').toLowerCase();

    if (!m) return; // timesheet / expense / vacation: add their routes here
    if (c.includes('task') || k.startsWith('task') || k.startsWith('reminder')) {
      this._router.navigate([`/matters/${m}/tasks`]);
    } else if (c.includes('activity') || k.startsWith('activity') || k.startsWith('hearing')) {
      this._router.navigate([`/matters/${m}/activities`]);
    } else {
      this._router.navigate(['/matters', m]);
    }
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}