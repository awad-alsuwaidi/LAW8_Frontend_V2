import { CommonModule } from '@angular/common';
import {
  Component,
  effect,
  inject,
  input,
  Input,
  InputSignal,
  Output,
  EventEmitter,
} from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { AccordionModule } from 'primeng/accordion';
import { firstValueFrom } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { SharedModule } from 'src/app/@shared/shared.module';
import { preBillTimeFeesFormlyField } from './pre-bills-time-fees-editor.config';
import { Bill_Time_Fees_Columns } from './pre-bill-time-fees-columns.config';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-pre-bill-time-fees-editor',
  standalone: true,
  imports: [
    FormlyConfigModule,
    SharedTableComponent,
    AccordionModule,
    CommonModule,
    SharedModule,
  ],
  templateUrl: './pre-bill-time-fees-editor.component.html',
  styleUrl: './pre-bill-time-fees-editor.component.scss',
})
export class PreBillTimeFeesEditorComponent {
  @Input() formly!: FormGroup;
  @Output() onCalc = new EventEmitter<any>();
  @Output() onDataLoaded = new EventEmitter<boolean>();
  model: InputSignal<any> = input<any>();
  isProgrammaticSelection = false;
  fields: any;
  data: any[] = [];
  defaultSelected: any[] = [];
  totalHours: number = 0;
  totalAmount: number = 0;
  isLoading: boolean = false;
  /** Selected rows by uid ("ts-{id}" / "fee-{id}"): timesheet and fee ids can repeat. */
  globalSelectedIds: Set<any> = new Set();
  allRecords: any[] = [];
  _apiService = inject(ApiService);
  first!: number;
  _unsubscribeService = inject(UnsubscribeService);
  columns = Bill_Time_Fees_Columns;
  ToastrService = inject(ToastrService);

  signalEffect = effect(() => {
    if (this.model()) {
      this.data = this.model().feesData;
      this.defaultSelected = this.data;
      this.formly.patchValue({
        feesData: this.defaultSelected,
      });
      this.calcTotalAmountAndHours();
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
    this.ensureFeesControls();
    this.initForm();
  }

  initForm() {
    this.fields = preBillTimeFeesFormlyField(this);
    if (this.model()) this.defaultSelected = this.model().feesData;
  }

  private rowKey(r: any) {
    return r?.uid ?? r?.id;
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

  /** GET MatterInvoices/unbilled/{matterId}: timesheet + fees go in this grid. */
  async loadEverything() {
    this.formly.updateValueAndValidity();

    const v = this.formly.value;
    const matterId = Number(v?.law_MatterId);

    if (!matterId || matterId === 0) {
      this.ToastrService.error('Please select a valid matter before loading data.');
      return;
    }

    if (!v?.timeSheetStartDate || !v?.timeSheetEndDate) {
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

      this.allRecords = this.mapRows((res as any)?.result);
      this.globalSelectedIds = new Set(this.allRecords.map((r) => r.uid));
      this.sortAllRecords();
      this.applyClientPagination();
    } catch (err: any) {
      this.ToastrService.error(err?.error?.message || 'Failed to load time / fees.');
    } finally {
      this.isLoading = false;
      this.updateButtonLoadingState();
    }
  }

  private buildFilter() {
    const v = this.formly.value;
    return {
      DateFrom: this.formatLocalDate(v?.timeSheetStartDate),
      DateTo: this.formatLocalDate(v?.timeSheetEndDate),
      NeverBill: v?.NeverBillFees,
      IncludeHold: !!v?.IncludeHoldFees,
    };
  }

  private mapRows(payload: any): any[] {
    const timesheet = (payload?.timesheet || []).map((t: any) => ({
      ...t,
      uid: `ts-${t.id}`,
      kind: 'timesheet',
      kindLabel: 'Time',
      amount: Number(t.amount || 0),
    }));
    const fees = (payload?.fees || []).map((f: any) => ({
      ...f,
      uid: `fee-${f.id}`,
      kind: 'fee',
      kindLabel: 'Fee',
      taskCodeName: null,
      hours: null,
      rateAmount: null,
      amount: Number(f.amountInBase ?? f.amount ?? 0),
    }));
    return [...timesheet, ...fees];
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

  private formatLocalDate(d: any): string | null {
    if (!d) return null;
    const date = d instanceof Date ? d : new Date(d);
    if (isNaN(date.getTime())) return null;

    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private syncTotalsFromGlobalSelection() {
    const selectedAll = this.allRecords.filter((r) =>
      this.globalSelectedIds.has(this.rowKey(r))
    );

    this.totalHours = selectedAll.reduce(
      (s, x) => s + Number(x.hours || 0),
      0
    );

    this.totalAmount = selectedAll.reduce(
      (s, x) => s + Number(x.amount || 0),
      0
    );

    this.formly.patchValue(
      {
        feesData: selectedAll,
        totalFees: this.totalAmount,
      },
      { emitEvent: false }
    );

    this.emitFeesChange(selectedAll);
  }

  calcTotalAmountAndHours() {
    const selected = this.defaultSelected || [];

    this.globalSelectedIds = new Set(selected.map((r: any) => this.rowKey(r)));

    this.totalHours = selected.reduce(
      (s, x) => s + Number(x.hours || 0),
      0
    );

    this.totalAmount = selected.reduce(
      (s, x) => s + Number(x.amount || 0),
      0
    );

    this.formly.patchValue(
      {
        feesData: selected,
        totalFees: this.totalAmount,
      },
      { emitEvent: false }
    );

    this.emitFeesChange(selected);
  }

  private ensureFeesControls() {
    if (!this.formly.get('feesData')) {
      this.formly.addControl('feesData', new FormControl([]));
    }

    if (!this.formly.get('totalFees')) {
      this.formly.addControl('totalFees', new FormControl(0));
    }
  }

  private emitFeesChange(selectedAll: any[]) {
    this.onCalc.emit({
      total: this.totalAmount,
      selected: selectedAll,
    });
  }

  private syncCurrentPageSelection() {
    this.isProgrammaticSelection = true;

    this.defaultSelected = this.data.filter((r) =>
      this.globalSelectedIds.has(this.rowKey(r))
    );

    setTimeout(() => {
      this.isProgrammaticSelection = false;
    });
  }

  onRowSelect(selectedRows: any[]) {
    if (this.isProgrammaticSelection) return;

    const selectedIdsOnCurrentPage = new Set(
      (selectedRows || []).map((row) => this.rowKey(row))
    );

    this.data.forEach((row) => {
      const key = this.rowKey(row);
      if (selectedIdsOnCurrentPage.has(key)) {
        this.globalSelectedIds.add(key);
      } else {
        this.globalSelectedIds.delete(key);
      }
    });

    this.syncCurrentPageSelection();
    this.syncTotalsFromGlobalSelection();
  }

  getTaskClass(task: string): string {
    switch (task) {
      case 'Billable':
        return 'bg-green-100 text-green-700';

      case 'Non-Billable':
        return 'bg-gray-200 text-gray-700';

      case 'No-Charge':
        return 'bg-yellow-100 text-yellow-600';

      case 'Research':
        return 'bg-blue-100 text-blue-700';

      default:
        return 'bg-gray-100 text-gray-600';
    }
  }
}
