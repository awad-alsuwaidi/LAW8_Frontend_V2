import {
  Component,
  OnInit,
  OnDestroy,
  AfterViewInit,
  inject,
} from '@angular/core';
import { ChartModule } from 'primeng/chart';
import { DashboardChartComponent } from './components/dashboard-chart/dashboard-chart.component';
import { SharedStatusComponent } from 'src/app/@shared/components/shared-status/shared-status.component';
import { activity_priorityConfig } from './activity-priority.config';
import { hearingSession_statusConfig } from './hearing-session-status.config';
import { DashboardChartListComponent } from './components/dashboard-chart-list/dashboard-chart-list.component';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { ApiService } from 'src/app/@core/api/api.service';
import { finalize } from 'rxjs';
import { DashboardRoleEditorComponent } from './components/dashboard-role-editor/dashboard-role-editor.component';
import { DashboardTaskFilterEditorComponent } from './components/dashboard-task-filter-editor/dashboard-task-filter-editor.component';
import { RouterLink } from '@angular/router';
import { DashboardDurationFilterEditorComponent } from './components/dashboard-duration-filter-editor/dashboard-duration-filter-editor.component';
import { DatePipe } from '@angular/common';
import { TaskManagementActivityEditorComponent } from '../task-management/components/task-management-activity-editor/task-management-activity-editor.component';
import { DialogService } from 'primeng/dynamicdialog';
import { SharedModule } from 'src/app/@shared/shared.module';
import { LanguageService } from 'src/app/@core/services';
import { DashboardDurationtimesheetFilterEditorComponent } from './components/dashboard-timesheet/components/dashboard-durationtimesheet-filter-editor/dashboard-durationtimesheet-filter-editor.component';
import { EmptyConfig } from 'src/app/@shared/components/shared-empty-section/interface/empty-config.interface';
import { SharedEmptySectionComponent } from '../../@shared/components/shared-empty-section/shared-empty-section.component';
import { TmTaskTabEditorComponent } from '../task-management/tm-tasks/tm-tasks-tab/components/tm-task-tab-editor/tm-task-tab-editor.component';
import { SharedSkeletonGridComponent } from 'src/app/@shared/components/shared-skeleton-grid/shared-skeleton-grid.component';
import { DashboardChartSkeletonComponent } from './components/dashboard-chart-skeleton/dashboard-chart-skeleton.component';
import { DashboardTimesheetComponent } from './components/dashboard-timesheet/dashboard-timesheet.component';
import { GridStack, GridStackOptions, GridStackWidget } from 'gridstack';
import { FileService } from 'src/app/@shared/services/file/file.service';
import { IMAGE_EXTENSIONS } from 'src/app/@core/utilities/defines';
import { FileIconDirective } from 'src/app/@shared/directives/file-icon.directive';
import { AppUserComponent } from 'src/app/layout/components/topbar/app-user/app-user.component';
import { DashboardModeService } from './Service/dashboard-mode.service';
import { environment } from 'src/environments/environment';
import { NotificationsService } from 'src/app/layout/components/topbar/app-notification/service/notifications.service';

type DashboardWidgetId =
  | 'clients'
  | 'matters'
  | 'invoices'
  | 'billingByMonth'
  | 'billingByPracticeArea'
  | 'ar'
  | 'productivity'
  | 'hearingSessions'
  | 'activities'
  | 'sessions'
  | 'timesheet'
  | 'tasks'
  | 'documentExpired';

interface DashboardWidgetLayout {
  id: DashboardWidgetId;
  x: number;
  y: number;
  w: number;
  h: number;
}

type DashboardMode = 1 | 2 | 3;
type Availability = 'today' | 'tomorrow' | 'thisWeek';

const AVAILABILITY_BY_ID: Record<number, Availability> = {
  1: 'today',
  2: 'tomorrow',
  3: 'thisWeek',
};

const FINANCE_WIDGETS: DashboardWidgetId[] = [
  'invoices',
  'billingByMonth',
  'billingByPracticeArea',
  'ar',
  'productivity',
];

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    ChartModule,
    DashboardChartComponent,
    SharedStatusComponent,
    DashboardChartListComponent,
    DashboardRoleEditorComponent,
    DashboardTaskFilterEditorComponent,
    DashboardDurationFilterEditorComponent,
    DatePipe,
    RouterLink,
    SharedModule,
    DashboardDurationtimesheetFilterEditorComponent,
    SharedEmptySectionComponent,
    DashboardChartSkeletonComponent,
    SharedSkeletonGridComponent,
    DashboardTimesheetComponent,
    FileIconDirective,
    AppUserComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  private _unsubscribe = inject(UnsubscribeService);
  private _apiService = inject(ApiService);
  private _dialogService = inject(DialogService);
  private _languageService = inject(LanguageService);
  private _modeService = inject(DashboardModeService);
  private _notificationsService = inject(NotificationsService);

  _fileService = inject(FileService);
  isInhouse = environment.brand === 'inhouse';

  private grid?: GridStack;
  private viewReady = false;
  gridInitialized = false;
  private ignoreGridChange = false;
  extensions = IMAGE_EXTENSIONS;
  emptyConfig: EmptyConfig = {
    messageTitle: this._languageService.getTransValue('common.nodataavailable'),
    addPermission: '',
  };

  clients: any = [
    {
      label: this._languageService.getTransValue(
        this.isInhouse ? 'clients.newEntities' : 'dashboard.newClients',
      ),
      key: 'newClients',
      kind: 'new-clients',
      value: '',
      bgColor: '--blue-700',
      type: 'Client',
      showLast30Days: true,
    },
    {
      label: this._languageService.getTransValue(
        this.isInhouse ? 'clients.entities' : 'dashboard.clients',
      ),
      key: 'clients',
      kind: 'clients',
      value: '',
      bgColor: '--primary',
      type: 'Client',
      showLast30Days: false,
    },
  ];

  matters: any = [
    {
      label: this._languageService.getTransValue('dashboard.totalMatters'),
      value: '',
      bgColor: '--success-800',
      key: 'newMatters',
      kind: 'new-matters',
      type: 'Matter',
      showLast30Days: true,
    },
    {
      label: this._languageService.getTransValue('dashboard.favourites'),
      value: '',
      bgColor: '--success-700',
      key: 'favouriteMatters',
      kind: 'favourite-matters',
      type: 'Matter',
      showLast30Days: false,
    },
    {
      label: this._languageService.getTransValue('dashboard.active'),
      value: '',
      bgColor: '--success-base-500',
      key: 'activeMatters',
      kind: 'active-matters',
      type: 'Matter',
      showLast30Days: false,
    },
    {
      label: this._languageService.getTransValue('dashboard.closed'),
      value: '',
      bgColor: '--success-200',
      key: 'closedMatters',
      kind: 'closed-matters',
      type: 'Matter',
      showLast30Days: true,
    },
  ];

  hearingSessions: any = [
    {
      label: this._languageService.getTransValue('dashboard.pastSessions'),
      value: '',
      key: 'hearingsWithoutOutcome',
      kind: 'hearings-without-outcome',
      bgColor: '--alert-500',
      type: 'PastSession',
      showLast30Days: false,
    },
    {
      label: this._languageService.getTransValue('dashboard.upcomingSessions'),
      value: '',
      key: 'upcomingHearings',
      kind: 'upcoming-hearings',
      bgColor: '--alert-300',
      type: 'UpcomingSession',
      showLast30Days: false,
    },
  ];

  isLoading = false;
  priorityConfig = activity_priorityConfig;
  hearingSessionConfig = hearingSession_statusConfig;
  sidebarVisible = false;
  isManager = false;
  sidebarConfig: any = null;

  tasks: any[] = [];
  activities: any[] = [];
  sessions: any[] = [];
  currentDashboardMode: DashboardMode | null = null;

  private activityAvailability: Availability = 'today';
  private sessionAvailability: Availability = 'today';
  private taskAvailability?: Availability;
  private taskPriorityId: number | null = null;
  private taskPriorityReady = false;

  private hiddenWidgets = new Set<DashboardWidgetId>();
  private inflight = new Map<string, string>();

  mode1Layout: DashboardWidgetLayout[] = [
    { id: 'clients', x: 0, y: 0, w: 2, h: 1 },
    { id: 'matters', x: 2, y: 0, w: 2, h: 1 },
    { id: 'hearingSessions', x: 4, y: 0, w: 2, h: 1 },
    { id: 'activities', x: 0, y: 1, w: 3, h: 2 },
    { id: 'sessions', x: 3, y: 1, w: 3, h: 2 },
    { id: 'tasks', x: 2, y: 3, w: 4, h: 2 },
    { id: 'timesheet', x: 0, y: 3, w: 2, h: 2.2 },
  ];
  mode2Layout: DashboardWidgetLayout[] = [
    { id: 'clients', x: 0, y: 0, w: 2, h: 1 },
    { id: 'matters', x: 2, y: 0, w: 2, h: 1 },
    { id: 'timesheet', x: 4, y: 0, w: 2, h: 2.2 },
    { id: 'documentExpired', x: 0, y: 1, w: 4, h: 1.2 },
    { id: 'activities', x: 0.00000001, y: 2, w: 3, h: 2 },
    { id: 'tasks', x: 4, y: 2, w: 2.99999999, h: 2 },
  ];
  mode3Layout: DashboardWidgetLayout[] = [
    { id: 'clients', x: 0, y: 0, w: 2, h: 1 },
    { id: 'matters', x: 2, y: 0, w: 2, h: 1 },
    { id: 'invoices', x: 4, y: 0, w: 2, h: 1 },
    { id: 'billingByMonth', x: 0, y: 1, w: 3, h: 1 },
    { id: 'billingByPracticeArea', x: 3, y: 1, w: 3, h: 1 },
    { id: 'ar', x: 0, y: 3, w: 2, h: 1.2 },
    { id: 'productivity', x: 2, y: 3, w: 4, h: 1.2 },
  ];

  widgetsLayout: DashboardWidgetLayout[] = this.mode1Layout.map((w) => ({
    ...w,
  }));
  widgetsOrder: DashboardWidgetId[] = this.widgetsLayout.map((w) => w.id);

  expiredDocuments: any[] = [];
  isExpiredDocumentsLoading = false;

  invoiceSummary = {
    countInvoices: 0,
    sumInvoices: 0,
    sumPaid: 0,
    sumRemain: 0,
  };
  billingByMonthData: any;
  billingByMonthOptions: any;
  billingByPracticeAreaData: any;
  billingByPracticeAreaOptions: any;
  arAging = {
    current: 0,
    days1To30: 0,
    days31To60: 0,
    days61To90: 0,
    days91Plus: 0,
    total: 0,
  };
  arPieData: any;
  arPieOptions: any;
  productivityList: { name: string; hours: number }[] = [];
  invoicePieData: any;
  invoicePieOptions: any;

  ngOnInit(): void {
    this._notificationsService.connect();
    this._modeService.mode$
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe((mode) => {
        if (!mode || mode === this.currentDashboardMode) return;
        this.currentDashboardMode = mode;
        this.isManager = mode === 3;
        this.setDashboardMode(mode);
      });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.initGridIfReady();
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
    if (this.grid) {
      this.grid.destroy(false);
    }
  }

  get orderedWidgets() {
    return [...this.widgetsLayout]
      .filter((w) => !this.hiddenWidgets.has(w.id))
      .sort((a, b) => a.y - b.y || a.x - b.x);
  }

  changeDashboardMode(mode: DashboardMode) {
    this.currentDashboardMode = mode;
    this.isManager = mode === 3;
    this.setDashboardMode(mode);
  }

  setDashboardMode(mode: DashboardMode) {
    if (this.grid) {
      this.grid.destroy(false);
      this.grid = undefined;
      this.gridInitialized = false;
    }

    this.hiddenWidgets.clear();
    this.taskAvailability = undefined;
    this.taskPriorityReady = false;
    this.taskPriorityId = null;

    const saved = localStorage.getItem(this.getLayoutKey(mode));
    const selectedLayout = saved
      ? JSON.parse(saved)
      : mode === 1
        ? this.mode1Layout
        : mode === 2
          ? this.mode2Layout
          : this.mode3Layout;

    this.widgetsLayout = selectedLayout.map((w: any) => ({ ...w }));
    this.widgetsOrder = this.widgetsLayout.map((w) => w.id);
    this.loadModeData(mode);
    setTimeout(() => this.initGridIfReady(), 50);
  }

  private getLayoutKey(mode: DashboardMode): string {
    const roleKey = this.isManager ? 'manager' : 'employee';
    return `layout-${roleKey}-mode-${mode}`;
  }

  private loadModeData(mode: DashboardMode): void {
    this.getStatistics();

    if (mode === 2) {
      this.getExpiredDocuments();
    }
    if (mode === 3) {
      this.loadFinanceDashboard();
    }
  }

  private initGridIfReady(): void {
    if (this.gridInitialized) return;
    if (!this.viewReady) return;

    const options: GridStackOptions = {
      column: 6,
      cellHeight: 270,
      margin: 9,
      float: false,
      draggable: { handle: '.dashboard-card-header' },
    };

    if (!document.querySelector('.grid-stack')) return;

    const grid = GridStack.init(options, '.grid-stack');
    if (!grid) return;
    this.grid = grid;
    this.grid.setStatic(true);

    this.grid.on('change', () => {
      if (!this.ignoreGridChange) {
        this.syncFromGrid();
      }
    });

    this.gridInitialized = true;
  }

  private syncFromGrid(): void {
    if (!this.grid) return;
    if (!this.currentDashboardMode) return;

    const nodes = (this.grid.save() || []) as GridStackWidget[];

    this.widgetsLayout = nodes.map((n) => ({
      id: n.id as DashboardWidgetId,
      x: n.x ?? 0,
      y: n.y ?? 0,
      w: n.w ?? 1,
      h: n.h ?? 1,
    }));

    this.widgetsOrder = this.widgetsLayout.map((w) => w.id);
    localStorage.setItem(
      this.getLayoutKey(this.currentDashboardMode),
      JSON.stringify(this.widgetsLayout),
    );
  }

  private unwrap(res: any): any {
    const body = res?.body ?? res;
    return body?.data ?? body?.result ?? body ?? {};
  }

  private toAvailability(raw: any): Availability | undefined {
    if (raw == null || raw === '') return undefined;
    if (typeof raw === 'string' && isNaN(Number(raw))) {
      return raw as Availability;
    }
    return AVAILABILITY_BY_ID[Number(raw)];
  }

  private handleError(widgets: DashboardWidgetId[], err: any): void {
    if (err?.status === 403) {
      widgets.forEach((w) => this.hiddenWidgets.add(w));
    }
  }

  private scopeParams(): any {
    return this.isManager ? { scope: 'firm' } : {};
  }

  getStatistics() {
    this.isLoading = true;

    this._apiService
      .get('Dashboards/counts', this.scopeParams())
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          console.log('counts res', res);
          const d = this.unwrap(res);
          const apply = (list: any[]) =>
            list.map((el: any) => ({ ...el, value: d[el.key] ?? 0 }));

          this.clients = apply(this.clients);
          this.matters = apply(this.matters);
          this.hearingSessions = apply(this.hearingSessions);
        },
        error: (err) =>
          this.handleError(['clients', 'matters', 'hearingSessions'], err),
      });
  }

  getSidebarData(item: any) {
    this.sidebarConfig = item;
    this.sidebarVisible = true;
  }

  onHide() {
    this.sidebarVisible = false;
    this.sidebarConfig = null;
  }

  onFilter(type: string, filterValue: any) {
    const availability = this.toAvailability(
      filterValue?.beriod ?? filterValue?.availability,
    );

    switch (type) {
      case 'session':
        if (availability) this.sessionAvailability = availability;
        this.getSessions();
        break;

      case 'task': {
        if (availability) this.taskAvailability = availability;
        if (
          filterValue &&
          ('StatusId' in filterValue || 'priorityId' in filterValue)
        ) {
          const p = filterValue.StatusId ?? filterValue.priorityId;
          this.taskPriorityId = p == null || p === '' ? null : Number(p);
          this.taskPriorityReady = true;
        }
        this.getTasks();
        break;
      }

      default:
        if (availability) this.activityAvailability = availability;
        this.getActivities();
        break;
    }
  }

  private loadActivities(
    kind: 'activity' | 'hearing',
    availability: Availability,
    widget: DashboardWidgetId,
    assign: (items: any[]) => void,
  ) {
    const params = {
      pageNumber: 1,
      pageSize: 10,
      'filters[kind]': kind,
      'filters[availability]': availability,
      sortBy: 'startDate',
      isDescending: 'true',
    };

    const key = JSON.stringify(params);
    if (this.inflight.get(widget) === key) return;
    this.inflight.set(widget, key);

    this._apiService
      .get('MatterActivities', params)
      .pipe(
        finalize(() => this.inflight.delete(widget)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => assign(this.unwrap(res).items ?? []),
        error: (err) => {
          assign([]);
          this.handleError([widget], err);
        },
      });
  }

  getActivities() {
    this.loadActivities(
      'activity',
      this.activityAvailability,
      'activities',
      (items) => (this.activities = items),
    );
  }

  getSessions() {
    this.loadActivities(
      'hearing',
      this.sessionAvailability,
      'sessions',
      (items) => (this.sessions = items),
    );
  }

  getTasks() {
    if (!this.taskAvailability || !this.taskPriorityReady) return;

    const params: any = {
      pageNumber: 1,
      pageSize: 10,
      'filters[view]': 'mine',
      'filters[availability]': this.taskAvailability,
      sortBy: 'startDate',
      isDescending: 'true',
    };
    if (this.taskPriorityId != null) {
      params['filters[priorityId]'] = this.taskPriorityId;
    }

    const key = JSON.stringify(params);
    if (this.inflight.get('tasks') === key) return;
    this.inflight.set('tasks', key);

    this._apiService
      .get('MatterTasks', params)
      .pipe(
        finalize(() => this.inflight.delete('tasks')),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => (this.tasks = this.unwrap(res).items ?? []),
        error: (err) => {
          this.tasks = [];
          this.handleError(['tasks'], err);
        },
      });
  }

  openActivityEditor(rowData: any, type: string, mode?: string) {
    const ref = this._dialogService.open(
      TaskManagementActivityEditorComponent,
      {
        header:
          type === 'session'
            ? this._languageService.getTransValue('newTranslations.updateHearingSession')
            : mode === 'view'
              ? this._languageService.getTransValue('newTranslations.viewActivity')
              : this._languageService.getTransValue('newTranslations.updateActivity'),
        data: { rowData, mode },
        width: '720px',
      },
    );
    ref.onClose.subscribe({
      next: (res: any) => {
        if (!res) return;
        if (type === 'session') this.getSessions();
        else if (type === 'task') this.getTasks();
        else this.getActivities();
      },
    });
  }

  openTaskEditor(rowData?: any, mode?: string) {
    const ref = this._dialogService.open(TmTaskTabEditorComponent, {
      header: mode ? (mode === 'view' ? 'View Task' : 'Save') : 'Add Task',
      data: { rowData, mode },
      width: '720px',
    });
    ref.onClose.subscribe({
      next: (res: any) => {
        if (res) this.getTasks();
      },
    });
  }

  getExpiredDocuments() {
    this.isExpiredDocumentsLoading = true;

    this._apiService
      .get('MatterDocuments/expiring', { pageNumber: 1, pageSize: 10 })
      .pipe(
        finalize(() => (this.isExpiredDocumentsLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          this.expiredDocuments = this.unwrap(res).items ?? [];
        },
        error: (err) => {
          this.expiredDocuments = [];
          this.handleError(['documentExpired'], err);
        },
      });
  }

  canPreview(doc: any): boolean {
    if (!doc || doc.isLink) return false;
    const ext = String(doc.extension ?? '')
      .replace('.', '')
      .toLowerCase();
    return this.extensions.includes(ext);
  }

  private withDocumentBlob(
    doc: any,
    inline: boolean,
    done: (blob: Blob) => void,
  ) {
    this._fileService
      .downloadMatterDocument(doc.id, inline)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const blob =
            res instanceof Blob
              ? res
              : new Blob([res?.body ?? res], {
                  type:
                    res?.headers?.get?.('content-type') ??
                    'application/octet-stream',
                });
          done(blob);
        },
      });
  }

  viewDocument(doc: any) {
    if (doc.isLink) {
      window.open(doc.url, '_blank');
      return;
    }
    this.withDocumentBlob(doc, true, (blob) => {
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
    });
  }

  downloadAttachment(doc: any) {
    if (doc.isLink) {
      window.open(doc.url, '_blank');
      return;
    }
    this.withDocumentBlob(doc, false, (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalFileName ?? doc.name ?? 'download';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    });
  }

  private loadFinanceDashboard(): void {
    const lang =
      this._languageService.getSelectedLanguage() === 'ar' ? 'ar' : 'en';

    this._apiService
      .get('Dashboards/financial', { lang })
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const d = this.unwrap(res);
          const getNoLegendOptions = () => ({
            plugins: { legend: { display: false } },
            maintainAspectRatio: false,
          });

          this.invoiceSummary = {
            countInvoices: d.invoicesThisYear ?? 0,
            sumInvoices: d.billedThisYear ?? 0,
            sumPaid: d.collectedThisYear ?? 0,
            sumRemain: d.receivables?.total ?? 0,
          };
          this.invoicePieData = {
            labels: ['Collected', 'Remaining'],
            datasets: [
              {
                data: [
                  this.invoiceSummary.sumPaid,
                  this.invoiceSummary.sumRemain,
                ],
                borderWidth: 0,
              },
            ],
          };
          this.invoicePieOptions = getNoLegendOptions();

          const startMonth = d.fiscalYearStartMonth ?? 1;
          const year = d.year ?? new Date().getFullYear();
          const months: any[] = d.billedByMonth ?? [];
          this.billingByMonthData = {
            labels: months.map((m) => {
              const y = m.month < startMonth ? year + 1 : year;
              return `${String(m.month).padStart(2, '0')}-${y}`;
            }),
            datasets: [
              { data: months.map((m) => m.amount ?? 0), tension: 0.3 },
            ],
          };
          this.billingByMonthOptions = getNoLegendOptions();

          const areas: any[] = d.billedByPracticeArea ?? [];
          this.billingByPracticeAreaData = {
            labels: areas.map((a) => a.name),
            datasets: [{ data: areas.map((a) => a.amount ?? 0) }],
          };
          this.billingByPracticeAreaOptions = getNoLegendOptions();

          const r = d.receivables ?? {};
          this.arAging = {
            current: r.current ?? 0,
            days1To30: r.days1To30 ?? 0,
            days31To60: r.days31To60 ?? 0,
            days61To90: r.days61To90 ?? 0,
            days91Plus: r.days91Plus ?? 0,
            total: r.total ?? 0,
          };
          this.arPieData = {
            labels: ['Current', '<= 30', '<= 60', '<= 90', '> 90'],
            datasets: [
              {
                data: [
                  this.arAging.current,
                  this.arAging.days1To30,
                  this.arAging.days31To60,
                  this.arAging.days61To90,
                  this.arAging.days91Plus,
                ],
              },
            ],
          };
          this.arPieOptions = getNoLegendOptions();

          this.productivityList = (d.topLawyersByHours ?? []).map((x: any) => ({
            name: x.name,
            hours: x.amount ?? 0,
          }));
        },
        error: (err) => {
          this.productivityList = [];
          this.handleError(FINANCE_WIDGETS, err);
        },
      });
  }
}
