import { Component, input, InputSignal, OnInit } from '@angular/core';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { SharedModule } from 'src/app/@shared/shared.module';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { BillsMainEditorComponent } from './components/bills-main-editor/bills-main-editor.component';
import { BillsTimeFeesEditorComponent } from './components/bills-time-fees-editor/bills-time-fees-editor.component';
import { BillsExpensesEditorComponent } from './components/bills-expenses-editor/bills-expenses-editor.component';
import { BillsSummaryComponent } from './components/bills-summary/bills-summary.component';
import { finalize } from 'rxjs';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { inject } from '@angular/core';
import { BillingApiService } from 'src/app/@core/services/billing-api.service';
import { AuthService } from 'src/app/@core/services';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-bills-editor',
  standalone: true,
  imports: [
    SharedModule,
    FormlyConfigModule,
    BillsMainEditorComponent,
    BillsTimeFeesEditorComponent,
    BillsExpensesEditorComponent,
    BillsSummaryComponent,
    SharedButtonComponent,
  ],
  templateUrl: './bills-editor.component.html',
  styleUrl: './bills-editor.component.scss',
})
export class BillsEditorComponent extends FormBaseClass implements OnInit {
  totalFees: number = 0;
  totalExpenses: number = 0;
  billIdentifier: InputSignal<any> = input();
  data: any = {};
  selectedFees: any[] = [];
  selectedExpenses: any[] = [];
  _billingApi = inject(BillingApiService);
  constructor(
    private _authService: AuthService,
    override _route: ActivatedRoute,
  ) {
    super();
  }

  ngOnInit(): void {
    this.initForm();
    const matterId = this._route.snapshot.queryParams['matterId'];

    if (matterId) {
      this.formly.patchValue({
        law_MatterId: +matterId,
      });

      this.formlyModel = {
        ...this.formlyModel,
        law_MatterId: +matterId,
      };
    }
  }

  override initForm(): void {
    this.formlyModel = {
      ...this.formlyModel,
      feesData: [],
      expensesData: [],
      totalFees: 0,
      totalExpenses: 0,
    };

    this.formlyFields = [
      { key: 'totalFees' },
      { key: 'totalExpenses' },
      { key: 'feesData' },
      { key: 'expensesData' },
      { key: 'previousBalance' },
      { key: 'trustBankAccount' },
      { key: 'taxes' },
      { key: 'taxe' },
      { key: 'grandTotal' },
    ];

    this.setFormData();
  }

  setFormData() {
    if (!this.billIdentifier()) return;
    const param = {
      id: this.billIdentifier(),
      LoadFile: false,
    };

    this._apiService
      .get(API_Config.bill.getById, param)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const ok = res?.success === true || res?.isSuccess === true;
          const payload = res?.data ?? res?.result;

          if (ok && payload) {
            const fees = payload.billingTimeFees || payload.feeIds || [];
            const expenses =
              payload.billingExpenses || payload.expenseIds || [];

            this.selectedFees = fees;
            this.selectedExpenses = expenses;

            this.formlyModel = {
              ...payload,
              date: payload.invoiceDate
                ? new Date(payload.invoiceDate)
                : new Date(),
              feesData: fees,
              expensesData: expenses,
              expenses: payload.expenses ?? {},
            };

            this.data = {
              ...payload,
              totalFees: Number(payload.totalFees ?? payload.feesSubTotal ?? 0),
              totalExpenses: Number(
                payload.totalExpenses ?? payload.expensesSubTotal ?? 0,
              ),
              clientId: payload.clientId,
            };

            this.formly.patchValue(
              {
                feesData: fees,
                expensesData: expenses,
                totalFees: this.data.totalFees,
                totalExpenses: this.data.totalExpenses,
              },
              { emitEvent: false },
            );
          }
        },
        error: (err) => console.error('Error loading bill:', err),
      });
  }

  getTotalFees(e: any) {
    const totalFees = Number(e?.total ?? 0);
    const selectedFees = e?.selected ?? [];

    this.selectedFees = selectedFees;

    this.formly.patchValue(
      {
        feesData: selectedFees,
        totalFees,
      },
      { emitEvent: false },
    );

    this.data = {
      ...this.data,
      totalFees,
    };

    this.calcSummary();
  }

  onMatterChange(e: any) {
    this.data = { ...this.data, ...e };
    this.calcSummary();
  }

  getTotalExpenses(e: any) {
    const totalExpenses = Number(e?.total ?? 0);
    const selectedExpenses = e?.selected ?? [];

    this.selectedExpenses = selectedExpenses;

    this.formly.patchValue(
      {
        expensesData: selectedExpenses,
        totalExpenses,
      },
      { emitEvent: false },
    );

    this.data = {
      ...this.data,
      totalExpenses,
    };

    this.calcSummary();
  }

  calcSummary() {
    const totalFees = Number(this.data?.totalFees ?? 0);
    const totalExpenses = Number(this.data?.totalExpenses ?? 0);

    const taxesFeesPercent = Number(this.data?.taxesFees ?? 0);
    const taxesExpensesPercent = Number(this.data?.taxesExpenses ?? 0);

    const taxesFees = +(totalFees * (taxesFeesPercent / 100));
    const expensesFees = +(totalExpenses * (taxesExpensesPercent / 100));

    const grandTotal = taxesFees + expensesFees + totalFees + totalExpenses;

    this.data = {
      ...this.data,
      totalFees,
      totalExpenses,
      taxes: taxesFees,
      taxe: expensesFees,
      grandTotal,
    };
  }

  onDiscountApplied(e: any) {
    this.data = {
      ...this.data,
      discountValue: e.discount,
      discountTypeId: e.discountTypeId,
      discountExplanation: e.explanation,
      totalAfterDiscount: e.totalAfterDiscount,
      taxes: e.taxes,
      grandTotal: e.grandTotal,
    };
  }

  cancel() {
    this._router.navigate(['/billing/bills']);
  }

  getDecodedToken(): any {
    const token = localStorage.getItem('token');
    if (!token) return null;

    const payload = token.split('.')[1];
    return JSON.parse(atob(payload));
  }

  override onSubmit(): void {
    if (this.formly.invalid) {
      this.scrollToTop();
      this._toastrNotifiService.displayError('Please fill all required fields');
      return;
    }

    const formValues = this.formly.value;

    const selectedFees =
      this.selectedFees.length > 0
        ? this.selectedFees
        : formValues?.feesData || [];
    const selectedExpenses =
      this.selectedExpenses.length > 0
        ? this.selectedExpenses
        : formValues?.expensesData || [];

    const isPercent = this.data?.discountTypeId === 1;
    const discountAmount = isPercent ? 0 : (this.data?.discountValue ?? 0);
    const discountPercent = isPercent ? (this.data?.discountValue ?? 0) : 0;

    const payload = {
      matterId: Number(formValues?.law_MatterId) || 0,
      clientId: Number(this.data?.clientId) || null,
      invoiceDate: formValues?.date
        ? new Date(formValues.date).toISOString()
        : new Date().toISOString(),
      dueDate: formValues?.date
        ? new Date(formValues.date).toISOString()
        : new Date().toISOString(),
      periodFrom: formValues?.timeSheetStartDate
        ? new Date(formValues.timeSheetStartDate).toISOString()
        : new Date().toISOString(),
      periodTo: formValues?.timeSheetEndDate
        ? new Date(formValues.timeSheetEndDate).toISOString()
        : new Date().toISOString(),
      currency: 'AED',

      taxRate: Number(this.data?.taxesFees ?? 0),
      expensesTaxRate: Number(this.data?.taxesExpenses ?? 0),

      discountAmount: Number(discountAmount),
      discountPercent: Number(discountPercent),
      discountExplanation: this.data?.discountExplanation ?? '',

      billingTemplateId: Number(formValues?.templetId) || null,

      // Time / Fees grid rows carry kind: 'timesheet' | 'fee' (rows without kind count as fees).
      timesheetEntryIds: selectedFees
        .filter((obj: any) => obj.kind === 'timesheet')
        .map((obj: any) => obj.id)
        .filter(Boolean),
      feeIds: selectedFees
        .filter((obj: any) => obj.kind !== 'timesheet')
        .map((obj: any) => obj.id)
        .filter(Boolean),
      expenseIds: selectedExpenses.map((obj: any) => obj.id).filter(Boolean),

      writeOffNeverBill: false,
      writeOffNeverBillExpenses: false,

      lines: [],
      issue: true,
    };

    this.isLoading = true;
    const isEdit = !!this.billIdentifier();

    const url = isEdit
      ? API_Config.bill.update 
      : API_Config.bill.create; 

    const request$ = isEdit
      ? this._apiService.post(url, payload) 
      : this._apiService.post(url, payload); 

    // Opened now (inside the click) so the browser does not block it once the PDF arrives.
    const pdfWindow = isEdit ? null : window.open('', '_blank');

    request$
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success === true || res?.isSuccess === true;

          if (ok) {
            this._toastrNotifiService.displaySuccess(
              this._languageService.getTransValue('billing.billsuccessmsg') ||
                'Success',
            );

            // build answers with JSON; the PDF comes from GET MatterInvoices/{id}/pdf.
            const invoiceId = this._billingApi.builtInvoiceId(res);
            if (invoiceId) {
              this._billingApi
                .invoicePdf(invoiceId, payload.billingTemplateId || undefined)
                .subscribe({
                  next: (blob) => this._billingApi.showPdf(blob, pdfWindow),
                  error: async (err) => {
                    pdfWindow?.close();
                    this._toastrNotifiService.displayError(
                      await this._billingApi.errorMessage(err, 'Failed to load invoice PDF'),
                    );
                  },
                });
            } else {
              pdfWindow?.close();
            }

            this._router
              .navigateByUrl('/', { skipLocationChange: true })
              .then(() => {
                this._router.navigate(['/billing/bills/add']);
              });

            this.resetForm();
          } else {
            pdfWindow?.close();
            this._toastrNotifiService.displayError(
              res.message || 'Failed to save bill',
            );
          }
        },
        error: async (err: any) => {
          pdfWindow?.close();
          console.error('Error saving bill:', err);
          this._toastrNotifiService.displayError(
            await this._billingApi.errorMessage(err),
          );
        },
      });
  }

  scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }

  resetForm(): void {
    this.formly.reset();
    this.formlyModel = {
      expenses: { expensesData: [] },
      feesData: [],
    };
  }
}
