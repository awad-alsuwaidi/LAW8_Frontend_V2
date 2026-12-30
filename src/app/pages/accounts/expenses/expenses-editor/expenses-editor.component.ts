import {
  ChangeDetectorRef,
  Component,
  inject,
  input,
  InputSignal,
  OnInit,
} from '@angular/core';
import { catchError, combineLatest, finalize, forkJoin, of } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';
import { expensesEditorFormlyFields } from './expenses-editor-formly.config';
import { AuthService } from 'src/app/@core/services';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { SharedSkeletonGridComponent } from 'src/app/@shared/components/shared-skeleton-grid/shared-skeleton-grid.component';

@Component({
  selector: 'app-expenses-editor',
  standalone: true,
  imports: [
    SharedModule,
    FormlyConfigModule,
    SharedButtonComponent,
    SharedSkeletonGridComponent,
  ],
  templateUrl: './expenses-editor.component.html',
  styleUrl: './expenses-editor.component.scss',
})
export class ExpensesEditorComponent extends FormBaseClass implements OnInit {
  _authService = inject(AuthService);
  expensesIdentifier: InputSignal<any> = input();
  cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.getLookupsData();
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
      .pipe(this._unsubscribe.takeUntilDestroy())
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
          this.setFormData();
          this.cdr.detectChanges();
        },

        error: (err) => {
          this.isLoading = false;
          console.error('Expenses Lookups Error:', err);
          this._toastrNotifiService.displayError(
            'Failed to load expenses dropdowns',
          );
        },
      });
  }

  override initForm(): void {
    this.formlyFields = expensesEditorFormlyFields(this);
  }

  setFormData(): void {
    const expenseId = this.expensesIdentifier();

    if (!expenseId) {
      this.isLoading = false;
      return;
    }

    this._apiService
      .get(`${API_Config.billingExpenses.getById}/${expenseId}`)
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        }),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const expense = res?.data ?? res?.result;

          if (!expense) {
            console.error('Expense data not found:', res);
            return;
          }

          this.formlyModel = {
            matterId: expense.matterId,
            matter: expense.matterCode,

            typeId: expense.expenseTypeId,
            type: expense.expenseTypeName,

            check_Receipt: expense.receiptNumber,

            quantity: expense.quantity,
            price: expense.unitPrice,
            amount: expense.amount,

            date: expense.date?.split('T')[0],

            paidToReceivedFrom: expense.paidTo,

            lawyerId: expense.userId,
            lawyerName: expense.userName,

            explanation: expense.explanation,

            holdId: expense.hold,
            hold: expense.holdName,
          };

          console.log('Expense Form Model:', this.formlyModel);
        },
        error: (err) => {
          console.error('Get Expense By Id Error:', err);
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

  cancel() {
    const savedFilters = this._route.snapshot.queryParams['savedFilters'];
    this._router.navigate(['/accounts/expenses'], {
      queryParams: { savedFilters },
    });
  }

override onSubmit(): void {
  if (this.formly.invalid) {
    this.formly.markAllAsTouched();
    return;
  }

  const model = this.formlyModel;

  const requestPayload = {
    matterId: Number(model.matterId),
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

  const expenseId = this.expensesIdentifier();
  const isUpdate = !!expenseId;

  this.isSubmitted = true;

  const request$ = isUpdate
    ? this._apiService.put(
        `${API_Config.billingExpenses.update}/${expenseId}`,
        requestPayload,
      )
    : this._apiService.post(
        API_Config.billingExpenses.create,
        requestPayload,
      );

  request$
    .pipe(
      finalize(() => (this.isSubmitted = false)),
      this._unsubscribe.takeUntilDestroy(),
    )
    .subscribe({
      next: (res: ApiRes) => {
        this._toastrNotifiService.displaySuccess(res.message);

        const savedFilters = this._route.snapshot.queryParams['savedFilters'];

        this._router.navigate(['/accounts/expenses'], {
          queryParams: { savedFilters },
        });
      },
      error: (err) => {
        console.log(err);

        if (err?.error?.errors) {
          const messages = Object.values(err.error.errors).flat().join('\n');

          this._toastrNotifiService.displayError(messages);
        } else {
          this._toastrNotifiService.displayError(
            err?.error?.title || 'Something went wrong',
          );
        }
      },
    });
}
}
