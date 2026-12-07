import { Component, OnInit } from '@angular/core';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';
import { matterAddressFormlyFields } from './matter-address-editor-formly.config';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { combineLatest, finalize } from 'rxjs';

@Component({
  selector: 'app-matter-billing-rate-exception-editor',
  standalone: true,
  imports: [SharedModule, FormlyConfigModule, SharedButtonComponent],
  templateUrl: './matter-billing-rate-exception-editor.component.html',
  styleUrl: './matter-billing-rate-exception-editor.component.scss'
})
export class MatterBillingRateExceptionEditorComponent extends FormBaseClass implements OnInit {
  ngOnInit(): void {
    this.getLookupsData();
  }

  override getLookupsData() {
    this.isLoading = true;
    combineLatest({
      lawyer: this._apiService.get(API_Config.general.getLawyerShort),
      taskCode: this._apiService.get(API_Config.general.getTaskCode),
    }).pipe(
      this._unsubscribe.takeUntilDestroy()
    ).subscribe({
      next: (res: any) => {
        const extractList = (obj: any): any[] => {
          if (!obj) return [];
          if (Array.isArray(obj)) return obj;
          if (Array.isArray(obj.data)) return obj.data;
          if (Array.isArray(obj.result)) return obj.result;
          if (Array.isArray(obj.data?.items)) return obj.data.items;
          if (Array.isArray(obj.result?.items)) return obj.result.items;
          if (Array.isArray(obj.result?.dataList)) return obj.result.dataList;
          return [];
        };

        this.lookupsData = {
          lawyer: { result: extractList(res.lawyer) },
          taskCode: { result: extractList(res.taskCode) }
        };

        this.initForm();
        this.isLoading = false;
      },
      error: () => this.isLoading = false
    });
  }

  override initForm(): void {
    this.formlyFields = matterAddressFormlyFields(this);
    this.setFormData();
  }

  setFormData() {
    const rowData = this._dynamicDialogConfig.data.rowData;
    if (rowData) {
      this.formlyModel = {
        lawyerId: rowData.userId,
        taskCodeId: rowData.taskCodeId,
        rateAmount: rowData.amount
      };
    } else {
      this.formlyModel = {};
    }
  }

  reset() {
    this.formlyModel = {};
    this.formly.reset();
  }

  override onSubmit(): void {
    if (this.formly.invalid) {
      this.formly.markAllAsTouched();
      return;
    }
    this.isLoading = true;

    const isEdit = !!this._dynamicDialogConfig?.data?.rowData;
    const matterId = this._dynamicDialogConfig?.data?.matterIdentifier;

    // بناء الـ Payload بالشكل اللي الـ API مستنيه
    const requestPayload = {
      userId: this.formlyModel.lawyerId,
      taskCodeId: this.formlyModel.taskCodeId,
      amount: this.formlyModel.rateAmount
    };

    let url = `${API_Config.matterBilling.base}/${matterId}/rate-exceptions`;
    let request$;

    if (isEdit) {
      const exceptionId = this._dynamicDialogConfig?.data?.rowData?.id;
      url = `${url}/${exceptionId}`;
      request$ = this._apiService.put(url, requestPayload); // أو patch حسب الـ API
    } else {
      request$ = this._apiService.post(url, requestPayload);
    }

    request$
      .pipe(
        finalize(() => this.isLoading = false),
        this._unsubscribe.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success === true || res?.isSuccess === true;
          if (ok) {
            this._toastrNotifiService.displaySuccess(res?.message || 'Success');
            this.reset();
            this._dynamicDialogRef.close(true);
          } else {
            this._toastrNotifiService.displayError(res?.message || 'Failed');
          }
        },
        error: (err: any) => {
          this._toastrNotifiService.displayError(err?.error?.message || 'Something went wrong');
        },
      });
  }
}