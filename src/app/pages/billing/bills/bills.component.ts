import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { SharedModule } from 'src/app/@shared/shared.module';
import { TableModule } from 'primeng/table';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { Bill_Columns, Bill_List_Columns } from './bill-columns.config';
import { MenuModule } from 'primeng/menu';
import { MenuItem } from 'primeng/api';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { BillsFilterEditorComponent } from '../components/bills-filter-editor/bills-filter-editor.component';
import { EmptyConfig } from 'src/app/@shared/components/shared-empty-section/interface/empty-config.interface';
import { SharedEmptySectionComponent } from 'src/app/@shared/components/shared-empty-section/shared-empty-section.component';
import { finalize } from 'rxjs';
import { ApplyDiscountDialogComponent } from './apply-discount/apply-discount-dialog.component';
import { DialogService } from 'primeng/dynamicdialog';
import { SharedConfirmDialogComponent } from 'src/app/@shared/components/shared-confirm-dialog/shared-confirm-dialog.component';
import { ConfirmDialogType } from 'src/app/@shared/enums/confirm-dialog-type';
import { RecreateBillDialogComponent } from './recreate-bill-dialog.component';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-bills',
  standalone: true,
  imports: [
    SharedModule,
    SharedButtonComponent,
    BillsFilterEditorComponent,
    TableModule,
    PaginatorModule,
    MenuModule,
    SharedTableComponent,
    SharedEmptySectionComponent,
  ],
  templateUrl: './bills.component.html',
  styleUrl: './bills.component.scss',
})
export class BillsComponent implements OnInit, OnDestroy {
  _router = inject(Router);
  _languageService = inject(LanguageService);
  _unsubscribeService = inject(UnsubscribeService);
  _apiService = inject(ApiService);
  _http = inject(HttpClient);

  menuItems: MenuItem[] = [];
  selectedRow: any;
  deleteDialogRef: any;

  filterOptions: any = {
    PageNumber: 1,
    PageSize: 10,
    SortBy: null,
    IsDescending: false,
    MatterId: null,
    ClientId: null,
    FromDate: null,
    ToDate: null,
  };
  emptyConfig: EmptyConfig = {
    addPermission: '',
    messageTitle: 'Load Data First',
    description:
      'Please select the billing period and relevant filters, then click "Load" to view your customized billing list.',
  };
  data: any[] = [];
  totalRecords: number = 0;
  columns: any[] = [];
  isLoading = false;
  selectedView = signal<string>('card');
  _dialogService = inject(DialogService);
  _toastrNotifiService = inject(ToastrNotifiService);
  sortField = '';
  sortOrder = 1;

  ngOnInit(): void {
    this.updateColumnsBasedOnView();
  }

  updateColumnsBasedOnView() {
    this.columns =
      this.selectedView() == 'card'
        ? [...Bill_Columns]
        : [...Bill_List_Columns];
  }

  getData() {
    this.isLoading = true;
    const params = Object.fromEntries(
      Object.entries(this.filterOptions).filter(
        ([_, v]) => v !== null && v !== '',
      ),
    );

    this._apiService
      .get(API_Config.bill.get, params)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribeService.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const root = res?.data ?? res?.result ?? res;
          const ok = res?.success === true || res?.isSuccess === true;

          if (!ok) return;

          const items: any[] =
            root?.items ??
            root?.dataList ??
            root?.results ??
            (Array.isArray(root) ? root : []);
          const total: number = root?.totalCount ?? root?.total ?? items.length;

          this.data = items.map((item: any) => ({
            ...item,
            matter: item.matterCode ?? item.matter ?? '-',
            client: item.clientName ?? item.client ?? '-',
            invoice: item.invoiceNumber ?? item.invoice ?? '-',
            lawyer: item.responsibleLawyerName ?? item.lawyer ?? '-',
            fees: item.feesSubTotal ?? item.fees ?? 0,
            taxes: item.feesTaxAmount ?? item.taxes ?? 0,
            disbs: item.expensesSubTotal ?? item.disbs ?? 0,
            tax: item.expensesTaxAmount ?? item.tax ?? 0,
            billied: item.total ?? item.billied ?? 0,
            paid: item.paidAmount ?? item.paid ?? 0,
            balance: item.balance ?? 0,
            date: item.invoiceDate ?? item.date ?? null,
          }));

          this.totalRecords = total;
          this.setMenuItems();
        },
        error: (err) => {
          this.data = [];
          this.totalRecords = 0;
        },
      });
  }

  onPageChange(event: PaginatorState): void {
    const rows = Number(event.rows) || 10;
    const first = Number(event.first) || 0;

    this.filterOptions.PageSize = rows;
    this.filterOptions.PageNumber = Math.floor(first / rows) + 1;

    this.getData();
  }

  onSort(event: any): void {
    const field = event.field ?? event.sortField ?? '';
    const order = event.order ?? event.sortOrder ?? 0;

    this.filterOptions.SortBy = field;
    this.filterOptions.IsDescending = order === -1;
    this.filterOptions.PageNumber = 1;

    this.getData();
  }

  onFilter(e: any) {
    console.log('Filter Emitted Data:', e);
    const matterId = e.matterId ?? e.MatterId ?? e.law_MatterId;
    const clientId = e.clientId ?? e.ClientId;
    
    let dateFrom = e.dateFrom ?? e.FromDate ?? e.fromDate;
    let dateTo = e.dateTo ?? e.ToDate ?? e.toDate;

    if (Array.isArray(e.dateRange)) {
      dateFrom = e.dateRange[0];
      dateTo = e.dateRange[1];
    }

    const payload: any = {
      PageNumber: 1, 
      PageSize: this.filterOptions.PageSize || 10,
      SortBy: this.filterOptions.SortBy || null,
      IsDescending: this.filterOptions.IsDescending || false,
    };

    if (matterId) {
      payload['filters[matterId]'] = matterId;
    }
    
    if (clientId) {
      payload['filters[clientId]'] = clientId;
    }

    if (dateFrom) {
      payload['filters[dateFrom]'] = new Date(dateFrom).toISOString().split('T')[0];
    }

    if (dateTo) {
      payload['filters[dateTo]'] = new Date(dateTo).toISOString().split('T')[0];
    }

    this.filterOptions = payload;
    this.getData();
  }

  applyDiscount(billId: number) {
    if (!billId) return;
    const url = `${API_Config.bill.getById.replace(/\/+$/, '')}/${billId}`;
    this._apiService
      .get(url)
      .pipe(this._unsubscribeService.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          console.log('RAW BILL BY ID:', res);
          const billData = res?.result ?? res?.data ?? res;

          if (billData?.id) {
            const ref = this._dialogService.open(ApplyDiscountDialogComponent, {
              header: this._languageService.getTransValue(
                'billing.applyDiscount',
              ),
              width: '45vw',
              data: { billId, billData },
            });
            ref.onClose.subscribe((value) => {
              if (value) this.getData();
            });
          } else {
            this._toastrNotifiService.displayError(
              'Failed to load bill details',
            );
          }
        },
        error: (err) => {
          console.error('BILL BY ID ERROR:', err);
          this._toastrNotifiService.displayError('Failed to load bill details');
        },
      });
  }

  openRecreateDialog() {
    const ref = this._dialogService.open(RecreateBillDialogComponent, {
      header: this._languageService.getTransValue('billing.recreate'),
      width: '30vw',
      height: '45vh',
      data: {
        billId: this.selectedRow?.id,
      },
    });

    ref.onClose.subscribe((templateId: number) => {
      if (templateId) {
        this.recreateBill(this.selectedRow?.id, templateId);
      }
    });
  }

  confirmUndo() {
    this.deleteDialogRef = this._dialogService.open(
      SharedConfirmDialogComponent,
      {
        modal: true,
        styleClass: 'w-[400px]',
        data: {
          type: ConfirmDialogType.Danger,
          title: this._languageService.getTransValue('billing.undoTitle', {
            value: this.selectedRow?.id,
          }),
          message: this._languageService.getTransValue('billing.undoMessage'),

          btns: [
            {
              label: this._languageService.getTransValue('lookups.discard'),
              styleClass: 'border border-grey500 text-grey500',
              command: () => {
                this.deleteDialogRef.close();
              },
            },

            {
              label: this._languageService.getTransValue('billing.undo'),
              styleClass: 'bg-textErrorBase text-white',
              command: () => {
                this.undoBill(this.selectedRow?.id);
                this.deleteDialogRef.close();
              },
            },
          ],
        },
      },
    );
  }

  recreateBill(billId: number, templateId: number) {
    if (!billId || !templateId) return;
    const url = `${environment.apiUrl}/${API_Config.bill.pdf(billId, templateId)}`;
    this._http
      .get(url, { responseType: 'blob' })
      .pipe(this._unsubscribeService.takeUntilDestroy())
      .subscribe({
        next: (blob: Blob) => {
          const fileBlob = new Blob([blob], { type: 'application/pdf' });
          const objectUrl = URL.createObjectURL(fileBlob);
          window.open(objectUrl, '_blank');
          setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
        },
        error: (err) => {
          console.error('PDF ERROR:', err);
          this._toastrNotifiService.displayError('Failed to recreate invoice');
        },
      });
  }

  undoBill(id: number) {
    if (!id) return;
    const url = API_Config.bill.cancel(id);
    this._apiService
      .post(url, {})
      .pipe(this._unsubscribeService.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const ok = res?.success === true || res?.isSuccess === true;
          if (ok) {
            this._toastrNotifiService.displaySuccess(
              res?.message ?? 'Bill cancelled',
            );
            this.getData();
          } else {
            this._toastrNotifiService.displayError(
              res?.message ?? 'Failed to cancel bill',
            );
          }
        },
        error: (err) => {
          console.error('CANCEL ERROR:', err);
          this._toastrNotifiService.displayError(
            err?.error?.message ?? 'Failed to cancel bill',
          );
        },
      });
  }

  setMenuItems() {
    this.menuItems = [
      {
        label: this._languageService.getTransValue('billing.undo'),
        icon: 'icon-undo',
        command: () => {
          this.confirmUndo();
        },
      },
      {
        label: this._languageService.getTransValue('billing.recreate'),
        icon: 'icon-reload',
        command: () => {
          this.openRecreateDialog();
        },
      },
      {
        label: this._languageService.getTransValue('billing.applyDiscount'),
        icon: 'icon-discount',
        command: () => {
          this.applyDiscount(this.selectedRow?.id);
        },
      },
    ];
  }
  writeOff(id: number) {
    console.log('Write Off', id);
  }

  onRowSelected(rowData: any) {
    this.selectedRow = rowData;
  }
  setView(view: string) {
    this.selectedView.set(view);
    this.updateColumnsBasedOnView();
  }
  ngOnDestroy(): void {
    this._unsubscribeService.destroy();
  }
}
