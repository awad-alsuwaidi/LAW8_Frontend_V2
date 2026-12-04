import {
  Component,
  HostListener,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  untracked,
} from '@angular/core';
import { PaginatorModule } from 'primeng/paginator';
import { SidebarModule } from 'primeng/sidebar';
import { TooltipModule } from 'primeng/tooltip';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { SharedSearchComponent } from 'src/app/@shared/components/shared-search/shared-search.component';
import { SharedStatusComponent } from 'src/app/@shared/components/shared-status/shared-status.component';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { Matter_Columns } from './matters-columns.config';
import { matter_statusConfig } from './matter-status.config';
import { PAGESIZE } from 'src/app/@core/utilities/defines';
import { Router, RouterModule } from '@angular/router';
import { LanguageService } from 'src/app/@core/services';
import { ApiService } from 'src/app/@core/api/api.service';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { hearingSession_statusConfig } from './hearing-session-status.config';
import { DatePipe } from '@angular/common';
import { DialogService } from 'primeng/dynamicdialog';
import { TaskManagementActivityEditorComponent } from 'src/app/pages/task-management/components/task-management-activity-editor/task-management-activity-editor.component';
import { Observable, finalize, shareReplay } from 'rxjs';
import { SharedEmptySectionComponent } from 'src/app/@shared/components/shared-empty-section/shared-empty-section.component';
import { EmptyConfig } from 'src/app/@shared/components/shared-empty-section/interface/empty-config.interface';
import { SharedSkeletonComponent } from 'src/app/@shared/components/shared-skeleton/shared-skeleton.component';
import { SharedModule } from 'src/app/@shared/shared.module';

@Component({
  selector: 'app-dashboard-chart-list',
  standalone: true,
  imports: [
    SidebarModule,
    SharedButtonComponent,
    PaginatorModule,
    SharedSearchComponent,
    SharedTableComponent,
    SharedStatusComponent,
    TooltipModule,
    RouterModule,
    DatePipe,
    SharedEmptySectionComponent,
    SharedSkeletonComponent,
    SharedModule,
  ],
  templateUrl: './dashboard-chart-list.component.html',
  styleUrl: './dashboard-chart-list.component.scss',
})
export class DashboardChartListComponent implements OnDestroy {
  _languageService = inject(LanguageService);
  _unsubscribe = inject(UnsubscribeService);
  _dialogService = inject(DialogService);
  _apiService = inject(ApiService);
  _router = inject(Router);

  readonly visible = input<boolean>(false);
  readonly config = input.required<any>();
  readonly isManager = input<boolean>(false);
  onHideSidebar = output();

  first = 0;
  data: any[] = [];
  columns: any[] = Matter_Columns;
  statusConfig = matter_statusConfig;
  hearingSessionConfig = hearingSession_statusConfig;
  pagination: any = { pagSize: PAGESIZE, pageNum: 1, orderByDirection: 'ASC' };
  isLoading = false;
  private static shared = new Map<string, Observable<any>>();
  emptyConfig: EmptyConfig = {
    messageTitle: this._languageService.getTransValue('No Data Found'),
    addPermission: '',
  };

  constructor() {
    effect(() => {
      const cfg = this.config();
      const vis = this.visible();
      if (!vis || !cfg?.kind) return;

      untracked(() => {
        this.first = 0;
        this.pagination = {
          pagSize: PAGESIZE,
          pageNum: 1,
          orderByDirection: 'ASC',
        };
        this.getData();
      });
    });
  }

  getViewAllLink(): any[] {
    switch (this.config()?.type) {
      case 'Client':
        return ['/clients'];
      case 'PastSession':
      case 'UpcomingSession':
        return ['/task-management/hearing-session'];
      case 'Matter':
        return ['/matters'];
      default:
        return ['/'];
    }
  }

  openClient(item: any) {
    this.close();

    if (item.isActive) {
      this._router.navigate(['/clients/details', item.id]);
    } else {
      this._router.navigate(['/clients/inactive'], {
        queryParams: { search: item.code },
      });
    }
  }

  onHide() {
    this.onHideSidebar.emit();
  }

  close() {
    this.onHideSidebar.emit();
  }

  searchValueChange(value: string): void {
    if ((value ?? '') === (this.pagination.search ?? '')) return;
    this.pagination = { ...this.pagination, search: value, pageNum: 1 };
    this.first = 0;
    this.getData();
  }

  onPageChange(event: any): void {
    this.first = event.first;
    this.pagination.pagSize = Number(event.rows);
    this.pagination.pageNum = event.first / event.rows + 1;
    this.pagination = { ...this.pagination };
    this.getData();
  }

  getData() {
    const kind = this.config()?.kind;
    if (!kind) return;

    const params: any = {
      pageNumber: this.pagination.pageNum,
      pageSize: this.pagination.pagSize,
      lang: this._languageService.getSelectedLanguage() === 'ar' ? 'ar' : 'en',
    };
    if (this.pagination.search) params.searchTerm = this.pagination.search;
    if (this.isManager()) params.scope = 'firm';

    const key = JSON.stringify([kind, params]);
    let request$ = DashboardChartListComponent.shared.get(key);
    if (!request$) {
      request$ = this._apiService.get(`Dashboards/lists/${kind}`, params).pipe(
        finalize(() =>
          setTimeout(
            () => DashboardChartListComponent.shared.delete(key),
            1000,
          ),
        ),
        shareReplay(1),
      );
      DashboardChartListComponent.shared.set(key, request$);
    }

    this.isLoading = true;
    request$
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const body = res?.body ?? res;
          const d = body?.data ?? body?.result ?? body ?? {};
          this.data = d.items ?? [];
          this.pagination = {
            ...this.pagination,
            totalElements: d.totalCount ?? 0,
          };
        },
        error: () => {
          this.data = [];
        },
      });
  }

  toggleFavourite(rowData: any) {
    this._apiService
      .patch(`Matters/${rowData.id}/important`, {})
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          if (res?.success) {
            rowData.isImportant = !!res.data?.isImportantForMe;
          }
        },
      });
  }

  openInNewTab(rowData: any) {
    const id = rowData.matterId ?? rowData.id;
    const url = this._router.serializeUrl(
      this._router.createUrlTree(['/matters', id]),
    );
    window.open('#' + url, '_blank');
  }

  openHearingSessionEditor(rowData: any) {
    const ref = this._dialogService.open(
      TaskManagementActivityEditorComponent,
      {
        header: 'Update Hearing Session',
        data: { rowData }, 
        width: '720px',
      },
    );
    ref.onClose.subscribe({
      next: (res: any) => {
        if (res) this.getData();
      },
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const sidebar = document.querySelector('.p-sidebar');
    if (this.visible() && sidebar && !sidebar.contains(event.target as Node)) {
      this.close();
    }
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}