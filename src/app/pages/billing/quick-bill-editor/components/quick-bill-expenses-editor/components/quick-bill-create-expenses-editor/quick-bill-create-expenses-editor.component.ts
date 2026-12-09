import {
  ChangeDetectorRef,
  Component,
  inject,
  Input,
  input,
  InputSignal,
  OnInit,
} from '@angular/core';
import { DynamicDialogConfig } from 'primeng/dynamicdialog';
import { combineLatest, finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { AuthService } from 'src/app/@core/services';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { SharedSkeletonGridComponent } from 'src/app/@shared/components/shared-skeleton-grid/shared-skeleton-grid.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';
import { expensesEditorFormlyFields } from 'src/app/pages/accounts/expenses/expenses-editor/expenses-editor-formly.config';

/**
 * "Add New Expenses" popup of Quick Bill. Same lookups, form and
 * POST MatterExpenses payload as accounts/expenses/expenses-editor,
 * with the matter fixed to the one chosen on the Quick Bill page.
 */
@Component({
  selector: 'app-quick-bill-create-expenses-editor',
  standalone: true,
  imports: [
    SharedModule,
    FormlyConfigModule,
    SharedButtonComponent,
    SharedSkeletonGridComponent,
  ],
  templateUrl: './quick-bill-create-expenses-editor.component.html',
  styleUrl: './quick-bill-create-expenses-editor.component.scss',
})
export class QuickBillCreateExpensesEditorComponent
  extends FormBaseClass
  implements OnInit
{
  _authService = inject(AuthService);
  expensesIdentifier: InputSignal<any> = input();
  cdr = inject(ChangeDetectorRef);

  config = inject(DynamicDialogConfig);
  @Input() matter!: number;

  ngOnInit(): void {
    this.matter = this.config.data?.matter;
    this.getLookupsData();
  }

  override initForm(): void {
    this.formlyFields = expensesEditorFormlyFields(this as any);
    this.formlyModel = { ...this.formlyModel, matterId: this.matter };
    setTimeout(() => {
      const matterControl = this.formly.get('matterId');
      if (matterControl) {
        matterControl.setValue(this.matter);
        matterControl.disable();
      }
    });
  }

  override getLookupsData(): void {
    this.isLoading = true;

    combineLatest({
      lawyers: this._apiService.get(API_Config.general.getUsersLookupForReports),
      matters: this._apiService.get(API_Config.general.getMainMatters),
      lookups: this._apiService.get('lookups', {
        'types[0]': 'expenseTypes',
        'types[1]': 'billingHolds',
      }),
    })
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          this.lookupsData = {
            lawyers:
              res.lawyers?.data?.items ??
              res.lawyers?.data ??
              res.lawyers?.result?.items ??
              res.lawyers?.result ??
              [],

            matters:
              res.matters?.data?.items ?? res.matters?.result?.items ?? [],

            types:
              res.lookups?.data?.expenseTypes ??
              res.lookups?.result?.expenseTypes ??
              [],

            holds:
              res.lookups?.data?.billingHolds ??
              res.lookups?.result?.billingHolds ??
              [],
          };

          this.initForm();
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Expenses Lookups Error:', err);
          this._toastrNotifiService.displayError(
            'Failed to load expenses dropdowns',
          );
        },
      });
  }

  calcAmount() {
    const price = +this.formlyModel.price;
    const quantity = +this.formlyModel.quantity;
    if (price && quantity) {
      const amount = price * quantity;
      const amountControl = this.formly.get('amount');
      if (amountControl) {
        amountControl.setValue(amount);
      }
    }
  }

  cancel() {}

  override onSubmit(): void {
    if (this.formly.invalid) {
      this.formly.markAllAsTouched();
      return;
    }

    const model = this.formlyModel;

    const requestPayload = {
      matterId: Number(this.matter ?? model.matterId),
      userId: model.lawyerId,
      date: new Date(model.date).toISOString(),
      expenseTypeId: Number(model.typeId),
      quantity: Number(model.quantity),
      unitPrice: Number(model.price),
      amount: Number(model.amount),
      isBillable: true,
      receiptNumber: model.check_Receipt,
      paidTo: model.paidToReceivedFrom,
      explanation: model.explanation,
      hold: Number(model.holdId),
      submit: true,
    };

    this.isSubmitted = true;

    this._apiService
      .post(API_Config.billingExpenses.create, requestPayload)
      .pipe(
        finalize(() => (this.isSubmitted = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: ApiRes) => {
          if (res?.isSuccess) {
            this._toastrNotifiService.displaySuccess(res?.message || 'Success');
            this._dynamicDialogRef.close(true);
          } else {
            this._toastrNotifiService.displayError(
              res?.message || 'Something went wrong',
            );
          }
        },
        error: (err) => {
          if (err?.error?.errors) {
            const messages = Object.values(err.error.errors).flat().join('\n');
            this._toastrNotifiService.displayError(messages);
          } else {
            this._toastrNotifiService.displayError(
              err?.error?.message || err?.error?.title || 'Something went wrong',
            );
          }
        },
      });
  }
}
