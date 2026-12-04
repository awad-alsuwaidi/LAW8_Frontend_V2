import { DecimalPipe } from "@angular/common";
import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { DynamicDialogConfig, DynamicDialogRef } from "primeng/dynamicdialog";
import { finalize } from "rxjs";
import { API_Config } from "src/app/@core/api/api-config/api.config";
import { ApiService } from "src/app/@core/api/api.service";
import { ToastrNotifiService } from "src/app/@core/services";

@Component({
  selector: 'app-apply-discount-dialog',
  standalone: true,
  imports: [FormsModule,DecimalPipe],
  templateUrl: './apply-discount-dialog.component.html'
})
export class ApplyDiscountDialogComponent {
  private raw = this.config.data.billData;

  billId: number = this.config.data.billId;
  isLoading = false;

  bill = {
    totalFees:     Number(this.raw?.feesSubTotal     ?? 0),
    totalExpenses: Number(this.raw?.expensesSubTotal ?? 0),
    subTotal:      Number(this.raw?.subTotal         ?? 0),
    taxAmount:     Number(this.raw?.taxAmount        ?? 0),
    grandTotal:    Number(this.raw?.total            ?? 0),
    paid:          Number(this.raw?.paidAmount       ?? 0),
    balance:       Number(this.raw?.balance          ?? 0),
    currency:      this.raw?.currency ?? 'AED',
  };

  model: any = {
    discountPercent: Number(this.raw?.discountPercent ?? 0) || null,
    discountValue:   Number(this.raw?.discountAmount  ?? 0) || null,
    notes:           this.raw?.discountExplanation ?? '',
  };

  constructor(
    public config: DynamicDialogConfig,
    public ref: DynamicDialogRef,
    private api: ApiService,
    private toast: ToastrNotifiService,
  ) {}

  onPercentChange() {
    const pct = Number(this.model.discountPercent || 0);
    this.model.discountValue = +(this.bill.grandTotal * (pct / 100)).toFixed(2);
  }

  onValueChange() {
    const val = Number(this.model.discountValue || 0);
    this.model.discountPercent = this.bill.grandTotal
      ? +((val / this.bill.grandTotal) * 100).toFixed(2)
      : 0;
  }

save() {
  if (this.isLoading) return;

  const percent = Number(this.model.discountPercent || 0);
  const amount  = Number(this.model.discountValue   || 0);

  if (!percent && !amount) {
    this.toast.displayError('Enter a discount percentage or amount');
    return;
  }

  const body = {
    discountPercent:     percent,
    discountAmount:      amount,
    discountExplanation: this.model.notes ?? '',
  };

  const url = API_Config.bill.adjustments(this.billId);

  this.isLoading = true;
  this.api.post(url, body)
    .pipe(finalize(() => (this.isLoading = false)))
    .subscribe({
      next: (res: any) => {
        const ok = res?.success === true || res?.isSuccess === true;
        if (ok) {
          this.toast.displaySuccess(res?.message ?? 'Discount applied successfully');
          this.ref.close(true);
        } else {
          this.toast.displayError(res?.message ?? 'Failed to apply discount');
        }
      },
      error: (err) => {
        console.error('ADJUSTMENTS ERROR:', err);
        this.toast.displayError(
          err?.error?.message ?? 'Failed to apply discount'
        );
      },
    });
}
}