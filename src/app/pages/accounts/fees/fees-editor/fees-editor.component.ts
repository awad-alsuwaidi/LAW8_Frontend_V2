import {
  Component,
  inject,
  input,
  InputSignal,
  OnInit,
  ChangeDetectorRef,
} from '@angular/core';
import { combineLatest, finalize, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';
import { feesEditorFormlyFields } from './fees-editor-formly.config';
import { toYmd } from 'src/app/@core/utilities/functions/to-ymd';
import { AuthService } from 'src/app/@core/services';
import { SharedSkeletonGridComponent } from 'src/app/@shared/components/shared-skeleton-grid/shared-skeleton-grid.component';

@Component({
  selector: 'app-fees-editor',
  standalone: true,
  imports: [
    SharedModule,
    FormlyConfigModule,
    SharedButtonComponent,
    SharedSkeletonGridComponent,
  ],
  templateUrl: './fees-editor.component.html',
  styleUrl: './fees-editor.component.scss',
})
export class FeesEditorComponent extends FormBaseClass implements OnInit {
  _authService = inject(AuthService);
  _cdr = inject(ChangeDetectorRef); 
  feesIdentifier: InputSignal<any> = input();
  isEditMode = false;
  isPageReady = false;

  ngOnInit(): void {
    this.isEditMode = !!this.feesIdentifier();
    this.loadAllData();
  }


private loadAllData(): void {
  this.isLoading = true;
  this.isPageReady = false;

  const lookups$ = combineLatest({
    lawyers: this._apiService
      .get(API_Config.responsibleLawyerSecurity.get)
      .pipe(
        catchError(err => {
          console.error('Lawyers API Error:', err);
          return of({ data: [] });
        })
      ),

    matters: this._apiService
      .get(API_Config.general.getMatterCodes)
      .pipe(
        catchError(err => {
          console.error('Matters API Error:', err);
          return of({ data: [] });
        })
      ),

    lookups: this._apiService.get('lookups', {
      'types[0]': 'billingHolds',
    }).pipe(
      catchError(err => {
        console.error('Billing Holds API Error:', err);
        return of({ data: { billingHolds: [] } });
      })
    ),
  });

  const editData$ = this.isEditMode
    ? this._apiService.get(
        `${API_Config.fees.getById}/${this.feesIdentifier()}`
      )
    : of(null);

  combineLatest([lookups$, editData$])
    .pipe(
      this._unsubscribe.takeUntilDestroy(),
      finalize(() => {
        this.isLoading = false;
        this.isPageReady = true;
        this._cdr.detectChanges();
      })
    )
    .subscribe({
      next: ([res, editRes]: any) => {
        this.lookupsData = {
          lawyers:
            res.lawyers?.data?.items ??
            res.lawyers?.data ??
            res.lawyers?.result?.items ??
            res.lawyers?.result ??
            [],

          matters:
            res.matters?.data?.items ??
            res.matters?.data ??
            res.matters?.result?.items ??
            res.matters?.result ??
            [],

          holds:
            res.lookups?.data?.billingHolds ??
            res.lookups?.result?.billingHolds ??
            [],
        };

        this.initForm();

        const editRoot = editRes?.data ?? editRes?.result;

        if (this.isEditMode && editRoot) {
          const mappedData = this.mapApiToForm(editRoot);

          this.formlyModel = mappedData;
          this.formly.patchValue(mappedData);
        }

        console.log('Fees Holds:', this.lookupsData.holds);
        console.log('Fees Model:', this.formlyModel);
      },

      error: err => {
        console.error('Fees Lookups Error:', err);
      },
    });
}


  override initForm(): void {
    this.formlyFields = feesEditorFormlyFields(this);
  }

private mapApiToForm(raw: any) {
  return {
    matterId: raw.matterId,
    mtrNo: raw.matterCode,
    law_LawerId: raw.userId,
    tmDate: raw.date ? toYmd(raw.date) || null : null,
    explanationExplanation: raw.description ?? '',
    amount: raw.amount ?? 0,
    currency: raw.currency ?? 'AED',
    holdId: Number(raw.hold ?? 1),
  };
}

  private toApiDate(value: any): string | null {
    if (!value) return null;
    const ymd =
      typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)
        ? value.slice(0, 10)
        : toYmd(value);
    return ymd ? `${ymd}T00:00:00.000Z` : null;
  }

  override onSubmit(): void {
    if (this.formly.invalid) {
      this.formly.markAllAsTouched();
      return;
    }

    const m = this.formlyModel;

    const payload = {
      matterId: Number(m.matterId),
      userId: m.law_LawerId,
      date: this.toApiDate(m.tmDate),
      description: m.explanationExplanation ?? '',
      amount: Number(m.amount ?? 0),
      currency: m.currency ?? 'AED',
      hold: Number(m.holdId ?? 1),
    };

    this.isSubmitted = true;

    const id = this.feesIdentifier();
    const request$ = id
      ? this._apiService.put(`${API_Config.fees.update}/${id}`, payload)
      : this._apiService.post(API_Config.fees.create, payload);

    request$
      .pipe(
        finalize(() => (this.isSubmitted = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success === true || res?.isSuccess === true;
          if (ok) {
            this._toastrNotifiService.displaySuccess(res?.message ?? 'Saved');
            this.cancel();
          } else {
            this._toastrNotifiService.displayError(res?.message ?? 'Failed');
          }
        },
        error: (err) => {
          this._toastrNotifiService.displayError(
            err?.error?.message ?? 'Failed',
          );
        },
      });
  }

  cancel() {
    const savedFilters = this._route.snapshot.queryParams['savedFilters'];
    this._router.navigate(['/accounts/fees'], {
      queryParams: { savedFilters },
    });
  }
}