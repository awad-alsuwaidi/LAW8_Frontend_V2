import { Component, inject, OnInit } from '@angular/core';
import { BillingApiService } from 'src/app/@core/services/billing-api.service';
import { finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';
import { QuickBillMainEditorComponent } from './components/quick-bill-main-editor/quick-bill-main-editor.component';
import { QuickBillTimeFeesEditorComponent } from './components/quick-bill-time-fees-editor/quick-bill-time-fees-editor.component';
import { QuickBillExpensesEditorComponent } from './components/quick-bill-expenses-editor/quick-bill-expenses-editor.component';
import { QuickBillSummaryComponent } from './components/quick-bill-summary/quick-bill-summary.component';

@Component({
  selector: 'app-quick-bill-editor',
  standalone: true,
  imports: [
    SharedModule,
    FormlyConfigModule,
    SharedButtonComponent,
    QuickBillMainEditorComponent,
    QuickBillTimeFeesEditorComponent,
    QuickBillExpensesEditorComponent,
    QuickBillSummaryComponent,
  ],
  templateUrl: './quick-bill-editor.component.html',
  styleUrl: './quick-bill-editor.component.scss',
})
export class QuickBillEditorComponent extends FormBaseClass implements OnInit {
  totalFees: number = 0;
  totalExpenses: number = 0;
  data: any;
  _billingApi = inject(BillingApiService);
  ngOnInit(): void {
    this.initForm();
  }
  override initForm(): void {
    this.formlyFields = [
      { key: 'totalExpenses' },
      { key: 'previousBalance' },
      { key: 'trustBankAccount' },
      { key: 'taxes' },
      { key: 'taxe' },
      { key: 'grandTotal' },
    ];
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
  onMatterChange(e: any) {
    this.data = { ...this.data, ...e };
    this.calcSummary();
  }

  getTotalExpenses(totalExpenses: number) {
    this.data = { ...this.data, totalExpenses: totalExpenses };
    this.calcSummary();
  }
  calcSummary() {
    const taxesFees = +(this.data?.totalFees * (this.data?.taxesFees / 100));
    const expensesFees = +(
      this.data?.totalExpenses *
      (this.data?.taxesExpenses / 100)
    );

    const grandTotal =
      taxesFees +
      expensesFees +
      this.data?.totalFees +
      this.data?.totalExpenses;
    this.data = {
      ...this.data,
      taxes: taxesFees,
      taxe: expensesFees,
      grandTotal,
    };
  }

  onAmountChanged(amount: number) {
    console.log('%c[Parent] Received amount:', 'color:blue', amount);
    this.data = { ...this.data, totalFees: amount };
    this.calcSummary();
  }
  private getLawyerIdFromToken(): string | null {
    const token = localStorage.getItem('token');
    if (!token) return null;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload?.DefUsrId || payload?.Id || null;
    } catch {
      return null;
    }
  }
  private createDiscountFeesRow(bill: any) {
    const matterId = Number(
      this.formly.value?.law_MatterId ?? this.data?.law_MatterId,
    );
    if (!matterId) return;

    const lawyerId = this.getLawyerIdFromToken();
    if (!lawyerId) return;

    const payload = [
      {
        matterId,
        law_LawerId: lawyerId,
        amount: this.data?.discountValue ?? 0,
        tmDate: bill?.date ?? new Date(),
        typeId: 2,
        hours: 0,
        tsTimmer: 0,
        rate: 0,
        law_TaskCodeId: 1,
        explanationExplanation: this.data?.discountExplanation || '',
      },
    ];

    this._apiService
      .post('/api/TimeSheet/SubmitTemps', payload)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res) => console.log('SubmitTemps success', res),
        error: (err) => console.error('SubmitTemps error', err),
      });
  }

  cancel() {}
  override onSubmit(): void {
    if (this.formly.invalid) {
      this._toastrNotifiService.displayError('Please fill all required fields');
      return;
    }

    this.isLoading = true;

    const formValues = this.formly.value;
    
    const expenseIds = (formValues?.expensesData || []).map((obj: any) => obj.id);
    const feeIds = (formValues?.feesData || []).map((obj: any) => obj.id);

    const isPercent = this.data?.discountTypeId === 1; 
    const discountAmount = isPercent ? 0 : (this.data?.discountValue ?? 0);
    const discountPercent = isPercent ? (this.data?.discountValue ?? 0) : 0;

    const payload = {
      matterId: Number(formValues?.law_MatterId) || 0,
      clientId: Number(this.data?.clientId) || null, 
      invoiceDate: formValues?.date ? new Date(formValues.date).toISOString() : new Date().toISOString(),
      dueDate: formValues?.date ? new Date(formValues.date).toISOString() : new Date().toISOString(), 
      periodFrom: new Date().toISOString(),
      periodTo: new Date().toISOString(),
      currency: "AED", 
      
      taxRate: Number(this.data?.taxesFees ?? 0),
      expensesTaxRate: Number(this.data?.taxesExpenses ?? 0),
      
      discountAmount: Number(discountAmount),
      discountPercent: Number(discountPercent),
      discountExplanation: this.data?.discountExplanation ?? '',
      
      billingTemplateId: Number(formValues?.templetId) || null,
      
      timesheetEntryIds: [],
      feeIds: feeIds,
      expenseIds: expenseIds,
      
      writeOffNeverBill: false,
      writeOffNeverBillExpenses: false,
      
      // Manual Time / Fees entry (Explanation + Amount) goes in as one invoice line (BuildLineDto).
      lines: Number(formValues?.amount) > 0
        ? [{ description: formValues?.explanation ?? '', amount: Number(formValues.amount) }]
        : [],

      issue: true
    };

    const url = API_Config.quickBill.create;
    // Opened now (inside the click) so the browser does not block it once the PDF arrives.
    const pdfWindow = window.open('', '_blank');

    this._apiService
      .post(url, payload)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success === true || res?.isSuccess === true;

          if (ok) {
            this._toastrNotifiService.displaySuccess(res.message || 'Invoice built successfully');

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

            this.resetForm();
            this._router
              .navigateByUrl('/', { skipLocationChange: true })
              .then(() => {
                this._router.navigate(['/billing/quick-bill/add']);
              });
          } else {
            pdfWindow?.close();
            this._toastrNotifiService.displayError(res.message || 'Failed to build invoice');
          }
        },
        error: async (err: any) => {
          pdfWindow?.close();
          console.error('Quick Bill Build Error:', err);
          this._toastrNotifiService.displayError(await this._billingApi.errorMessage(err));
        },
      });
  }
  resetForm(): void {
    this.formly.reset();
    this.formlyModel = {
      expenses: { expensesData: [] },
      feesData: [],
    };
  }
}
