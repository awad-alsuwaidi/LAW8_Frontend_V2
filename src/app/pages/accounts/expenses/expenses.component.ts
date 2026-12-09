import { Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { MenuModule } from 'primeng/menu';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { TableModule } from 'primeng/table';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { SharedModule } from 'src/app/@shared/shared.module';
import { MenuItem } from 'primeng/api';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { ActivatedRoute, Router } from '@angular/router';
import { Billing_Expenses_Columns } from './expenses-columns.config';
import { SharedConfirmDialogComponent } from 'src/app/@shared/components/shared-confirm-dialog/shared-confirm-dialog.component';
import { ConfirmDialogType } from 'src/app/@shared/enums/confirm-dialog-type';
import { DialogService } from 'primeng/dynamicdialog';
import { SharedEmptySectionComponent } from 'src/app/@shared/components/shared-empty-section/shared-empty-section.component';
import { EmptyConfig } from 'src/app/@shared/components/shared-empty-section/interface/empty-config.interface';
import { BillsFilterEditorComponent } from '../../billing/components/bills-filter-editor/bills-filter-editor.component';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-expenses',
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
  templateUrl: './expenses.component.html',
  styleUrl: './expenses.component.scss',
})
export class ExpensesComponent implements OnInit, OnDestroy {
  _router = inject(Router);
  _languageService = inject(LanguageService);
  _unsubscribeService = inject(UnsubscribeService);
  _apiService = inject(ApiService);
  _dialogService = inject(DialogService);
  _toastrNotifiService = inject(ToastrNotifiService);

  menuItems: MenuItem[] = [];
  selectedRow: any;
  filterOptions: any = {
    pageNumber: 1,
    pageSize: 10,
    isDescending: false,
  };
  emptyConfig: EmptyConfig = {
    addPermission: '',
    messageTitle: 'Load Data First',
    description:
      'Please select the billing period and relevant filters, then click "Load" to view your customized billing list.',
  };
  columns: any[] = [];
  selectedView = signal<string>('card');
  deleteDialogRef: any;
  _route = inject(ActivatedRoute);
  hasLoaded = false;
  data: any[] = [];
  totalRecords = 0;
  isLoading = false;

  
  ngOnInit(): void {
    this.updateColumnsBasedOnView();

    this._route.queryParams.subscribe((params) => {
      if (params['savedFilters']) {
        try {
          const saved = JSON.parse(params['savedFilters']);
          this.filterOptions = { ...this.filterOptions, ...saved };
        } catch (error) {
          console.error('Invalid saved filters:', error);
        }
      }
    });
  }

  updateColumnsBasedOnView() {
    if (this.selectedView() === 'card') {
      this.columns = Billing_Expenses_Columns.filter(
        (col) =>
          !['userName', 'check_Receipt', 'quantity', 'price'].includes(
            col.field,
          ),
      );
    } else {
      this.columns = [...Billing_Expenses_Columns];
    }
  }

getData(): void {
  this.isLoading = true;

  const {
    ClientId,
    MatterId,
    FromDate,
    ToDate,
    dateFrom,
    dateTo,
    ...otherFilters
  } = this.filterOptions;

  const from = FromDate ?? dateFrom;
  const to   = ToDate   ?? dateTo;

  const params: any = { ...otherFilters };

  if (ClientId != null && ClientId !== '') params['Filters[ClientId]'] = ClientId;
  if (MatterId != null && MatterId !== '') params['Filters[MatterId]'] = MatterId;

  if (from) params['filters[dateFrom]'] = from;
  if (to)   params['filters[dateTo]']   = to;

  console.log('Matter Expenses Request Params:', params);

    this._apiService
      .get(API_Config.billingExpenses.get, params)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribeService.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: ApiRes) => {
          const response = res as any;
          const result = response?.data ?? response?.result ?? response;

          const items = result?.items ?? result?.dataList ?? [];

          this.data = items.map((item: any) => ({
            ...item,
            paidToReceivedFrom: item.paidTo,
            typeName: item.expenseTypeName,
            invoiceNo: item.invoiceNumber,
            matterNo: item.matterCode,
            lawyerName: item.userName,
            check_Receipt: item.receiptNumber,
            price: item.unitPrice,
          }));

          this.totalRecords = result?.totalCount ?? 0;

          console.log('Expenses Data:', this.data);
          console.log('Total Records:', this.totalRecords);
        },

        error: (err) => {
          console.error('Get Expenses Error:', err);
          this.data = [];
          this.totalRecords = 0;
        },
      });
  }

  setMenuItems(row: any) {
    const disabled = !this.canEditOrDelete(row);

    this.menuItems = [
      {
        label: 'Edit',
        icon: 'icon-edit',
        disabled: disabled,
        command: () => {
          if (disabled) return;

          this._router.navigate(['accounts/expenses/update', row.id], {
            queryParams: {
              savedFilters: JSON.stringify(this.filterOptions),
            },
          });
        },
      },
      { separator: true },
      {
        label: 'Delete',
        icon: 'icon-trash',
        disabled: disabled,
        command: () => {
          if (disabled) return;
          this.onDelete();
        },
      },
    ];
  }

  canEditOrDelete(row: any): boolean {
    return row?.invoiceNo == null;
  }

  onRowSelected(rowData: any) {
    this.selectedRow = rowData;
    this.setMenuItems(rowData);
  }

  onFilter(event: any): void {
    this.filterOptions = {
      ...this.filterOptions,
      ...event,
      pageNumber: 1,
    };

    this.hasLoaded = true;
    this.getData();
  }

  onPageChange(event: PaginatorState): void {
    this.filterOptions = {
      ...this.filterOptions,
      pageSize: Number(event.rows),
      pageNumber: Math.floor((event.first ?? 0) / (event.rows ?? 10)) + 1,
    };

    this.getData();
  }

  setView(view: string) {
    this.selectedView.set(view);
    this.updateColumnsBasedOnView();
  }

  onDelete() {
    this.deleteDialogRef = this._dialogService.open(
      SharedConfirmDialogComponent,
      {
        modal: true,
        styleClass: 'w-[400px]',
        data: {
          type: ConfirmDialogType.Danger,
          title: this._languageService.getTransValue('messages.deleteTitle', {
            value: this.selectedRow?.id,
          }),
          message: this._languageService.getTransValue(
            'messages.deleteMessage',
          ),
          btns: [
            {
              label: this._languageService.getTransValue('lookups.discard'),
              styleClass: 'border border-grey500 text-grey500',
              command: () => {
                this.deleteDialogRef.close();
              },
            },
            {
              label: this._languageService.getTransValue('lookups.delete'),
              styleClass: 'bg-textErrorBase text-white',
              command: () => {
                this.deleteRow(this.selectedRow?.id);
              },
            },
          ],
        },
      },
    );
  }

deleteRow(rowDataId: number) {
  if (!rowDataId) return;

  this._apiService
    .delete(`${API_Config.billingExpenses.delete}/${rowDataId}`)
    .pipe(this._unsubscribeService.takeUntilDestroy())
    .subscribe({
      next: (res: ApiRes) => {
        if (res?.isSuccess) {
          this._toastrNotifiService.displaySuccess(
            res.message || 'Deleted successfully'
          );

          this.getData();
          this.deleteDialogRef.close();
        } else {
          this._toastrNotifiService.displayError(
            res?.message || 'Failed to delete'
          );
        }
      },

      error: (err) => {
        console.error('Delete Error:', err);

        this._toastrNotifiService.displayError(
          err?.error?.message ||
          err?.error?.title ||
          'Failed to delete'
        );
        this.deleteDialogRef.close();
      },

    });
}
  ngOnDestroy(): void {
    this._unsubscribeService.destroy();
  }
}
