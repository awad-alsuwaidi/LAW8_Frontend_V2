import {
  Component,
  effect,
  inject,
  Input,
  input,
  InputSignal,
  output,
} from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { Bill_Time_Fees_Columns } from './pre-bill-expenses-columns.config';
import { getPreBillExpensesFormlyField } from './pre-bills-expenses-editor.config';
import { CommonModule } from '@angular/common';
import { AccordionModule } from 'primeng/accordion';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-pre-bill-expenses-editor',
  standalone: true,
  imports: [
    FormlyConfigModule,
    SharedTableComponent,
    AccordionModule,
    CommonModule,
    SharedModule,
  ],
  templateUrl: './pre-bill-expenses-editor.component.html',
  styleUrl: './pre-bill-expenses-editor.component.scss',
})
export class PreBillExpensesEditorComponent {
  onCalc: any = output();
  @Input() formly!: FormGroup;
  model: InputSignal<any> = input<any>();
  fields: any;
  data: any[] = [];
  isProgrammaticSelection = false;
  defaultSelected: any[] = [];
  totalAmount: number = 0;
  first!: number;
  isLoading: boolean = false;
  _apiService = inject(ApiService);
  globalSelectedIds: Set<number> = new Set();
  allRecords: any[] = [];
  _unsubscribeService = inject(UnsubscribeService);
  ToastrService = inject(ToastrService);
  columns = Bill_Time_Fees_Columns;
  signalEffect = effect(() => {
    if (this.model()) {
      this.data = this.model().expensesData;
      this.defaultSelected = this.data;
      this.formly.patchValue({
        expensesData: this.defaultSelected,
      });
      this.calcTotalAmount();
    }
  });
  pagination = {
    pagSize: 10,
    pageNum: 1,
    totalElements: 0,
    orderByDirection: 'ASC',
    orderBy: 'date',
  };

  ngOnInit(): void {
    this.ensureExpensesControls();
    this.initForm();
  }

  private ensureExpensesControls() {
    if (!this.formly.get('expensesData')) {
      this.formly.addControl('expensesData', new FormControl([]));
    }

    if (!this.formly.get('totalExpenses')) {
      this.formly.addControl('totalExpenses', new FormControl(0));
    }
  }

  private emitExpensesChange(selectedAll: any[]) {
    this.onCalc.emit({
      total: this.totalAmount,
      selected: selectedAll,
    });
  }

  private syncTotalsFromGlobalSelection() {
    const selectedAll = this.allRecords.filter((r) =>
      this.globalSelectedIds.has(r.id)
    );

    this.totalAmount = selectedAll.reduce(
      (s, x) => s + Number(x.amountInBase ?? x.amount ?? 0),
      0
    );

    this.formly.patchValue(
      {
        expensesData: selectedAll,
        totalExpenses: this.totalAmount,
      },
      { emitEvent: false }
    );

    this.emitExpensesChange(selectedAll);
  }

  initForm() {
    this.fields = getPreBillExpensesFormlyField(this);
    if (this.model()) this.defaultSelected = this.model().expensesData;
  }

  changePage(event: any) {
    this.pagination = {
      ...this.pagination,
      pageNum: event.page + 1,
      pagSize: event.rows,
    };
    this.applyClientPagination();
  }

  onSort(e: any) {
    this.pagination = {
      ...this.pagination,
      orderBy: e.field,
      orderByDirection: e.order === 1 ? 'ASC' : 'DESC',
      pageNum: 1,
    };
    this.first = 0;
    this.sortAllRecords();
    this.applyClientPagination();
  }

  private updateButtonLoadingState() {
    const buttonField = this.fields?.[0]?.fieldGroup?.find(
      (field: any) => field.type === 'button'
    );

    if (buttonField) {
      buttonField.props = {
        ...buttonField.props,
        isLoading: this.isLoading,
        disabled: this.isLoading,
      };

      this.fields = [...this.fields];
    }
  }

  private formatLocalDate(d: any): string | null {
    if (!d) return null;
    const date = d instanceof Date ? d : new Date(d);
    if (isNaN(date.getTime())) return null;
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${mm}-${dd}`;
  }

  private buildFilter() {
    const v = this.formly.value;
    return {
      ExpensesDateFrom: this.formatLocalDate(v?.ExpFromDate),
      ExpensesDateTo: this.formatLocalDate(v?.ExpToDate),
      ExpensesNeverBill: v?.NeverBillExpenses,
      ExpensesIncludeHold: !!v?.IncludeHoldExpenses,
    };
  }

  private syncCurrentPageSelection() {
    this.isProgrammaticSelection = true;

    this.defaultSelected = this.data.filter((r) =>
      this.globalSelectedIds.has(r.id)
    );

    setTimeout(() => {
      this.isProgrammaticSelection = false;
    });
  }

  private sortAllRecords() {
    const field = this.pagination.orderBy;
    const direction = this.pagination.orderByDirection;

    this.allRecords = [...this.allRecords].sort((a, b) => {
      const valueA = a?.[field];
      const valueB = b?.[field];

      if (valueA == null && valueB == null) return 0;
      if (valueA == null) return direction === 'ASC' ? -1 : 1;
      if (valueB == null) return direction === 'ASC' ? 1 : -1;

      if (typeof valueA === 'number' && typeof valueB === 'number') {
        return direction === 'ASC' ? valueA - valueB : valueB - valueA;
      }

      const dateA = Date.parse(valueA);
      const dateB = Date.parse(valueB);
      if (!isNaN(dateA) && !isNaN(dateB)) {
        return direction === 'ASC' ? dateA - dateB : dateB - dateA;
      }

      return direction === 'ASC'
        ? String(valueA).localeCompare(String(valueB))
        : String(valueB).localeCompare(String(valueA));
    });
  }

  private applyClientPagination() {
    const start = (this.pagination.pageNum - 1) * this.pagination.pagSize;
    const end = start + this.pagination.pagSize;

    this.data = this.allRecords.slice(start, end);
    this.pagination = {
      ...this.pagination,
      totalElements: this.allRecords.length,
    };

    this.syncCurrentPageSelection();
    this.syncTotalsFromGlobalSelection();
  }

  /** GET MatterInvoices/unbilled/{matterId}: the expenses list goes in this grid. */
  async loadEverything() {
    this.formly.updateValueAndValidity();

    const v = this.formly.value;
    const matterId = Number(v?.law_MatterId);

    if (!matterId || matterId === 0) {
      this.ToastrService.error('Please select a valid matter before loading data.');
      return;
    }

    if (!v?.ExpFromDate || !v?.ExpToDate) {
      this.ToastrService.error('Please select both start and end dates.');
      return;
    }

    this.pagination = { ...this.pagination, pageNum: 1 };
    this.first = 0;

    this.globalSelectedIds.clear();
    this.allRecords = [];
    this.defaultSelected = [];

    this.isLoading = true;
    this.updateButtonLoadingState();

    try {
      const res: ApiRes = await firstValueFrom(
        this._apiService
          .get(`${API_Config.matterInvoices.unbilled}/${matterId}`, this.buildFilter())
          .pipe(this._unsubscribeService.takeUntilDestroy())
      );

      this.allRecords = ((res as any)?.result?.expenses || []).map((e: any) => ({
        ...e,
        amountInBase: Number(e.amountInBase ?? e.amount ?? 0),
      }));
      this.globalSelectedIds = new Set(this.allRecords.map((r) => r.id));
      this.sortAllRecords();
      this.applyClientPagination();
    } catch (err: any) {
      this.ToastrService.error(err?.error?.message || 'Failed to load expenses.');
    } finally {
      this.isLoading = false;
      this.updateButtonLoadingState();
    }
  }

  onRowSelect(selectedRows: any[]) {
    if (this.isProgrammaticSelection) return;

    const selectedIdsOnCurrentPage = new Set(
      (selectedRows || []).map((row) => row.id)
    );

    this.data.forEach((row) => {
      if (selectedIdsOnCurrentPage.has(row.id)) {
        this.globalSelectedIds.add(row.id);
      } else {
        this.globalSelectedIds.delete(row.id);
      }
    });

    this.syncCurrentPageSelection();
    this.syncTotalsFromGlobalSelection();
  }

  calcTotalAmount() {
    this.syncTotalsFromGlobalSelection();
  }
}
