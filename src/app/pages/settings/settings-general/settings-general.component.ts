import { Component, OnDestroy, OnInit } from '@angular/core';
import { finalize, retry, timer } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';
import { settingsGeneralFormlyConfig } from './settings-general-formly.config';
import { SettingsGeneralAddSapComponent } from './settings-general-add-sap/settings-general-add-sap.component';

@Component({
  selector: 'app-settings-general',
  standalone: true,
  imports: [SharedButtonComponent, SharedModule, FormlyConfigModule],
  templateUrl: './settings-general.component.html',
  styleUrl: './settings-general.component.scss',
})
export class SettingsGeneralComponent
  extends FormBaseClass
  implements OnInit, OnDestroy
{
  hasPassword = false;
  isLoadingData = false;

  ngOnInit(): void {
    this.getLookupsData();
  }

  override getLookupsData(): void {
    this.isLoadingData = true;

    this._apiService
      .get(API_Config.setting.getSapSettings)
      .pipe(
        retry({
          count: 3,
          delay: (error, retryCount) => {
            if (error.status === 503 || error.status === 504) {
              return timer(retryCount * 1000);
            }
            throw error;
          },
        }),
        this._unsubscribe.takeUntilDestroy(),
        finalize(() => (this.isLoadingData = false)),
      )
      .subscribe({
        next: (res: any) => {
          const data = res?.data ?? res?.result ?? {};

          this.hasPassword = !!data.hasPassword;

          this.initForm({
            enabled: !!data.enabled,
            serviceLayerUrl: data.serviceLayerUrl ?? '',
            companyDb: data.companyDb ?? '',
            userName: data.userName ?? '',
            clientSeries: data.clientSeries ?? 0,
            allowInvalidCertificate: !!data.allowInvalidCertificate,
          });
        },
        error: (err) => {
          console.error('Failed to load SAP settings:', err);
          this._toastrNotifiService.displayError(
            'تعذر تحميل إعدادات SAP. برجاء المحاولة مرة أخرى لاحقاً.',
          );
        },
      });
  }

  initForm(model?: any): void {
    this.formlyFields = settingsGeneralFormlyConfig(this);
    this.formlyModel = model ?? {};
  }

  AddToSap(): void {
    this._dialogService.open(SettingsGeneralAddSapComponent, {
      header: 'Send Matter To SAP',
      width: '30vw',
    });
  }

  reset(): void {
    this.formly.reset();
  }

  onSubmit(): void {
    if (this.formly.invalid) {
      this.formly.markAllAsTouched();
      return;
    }
    const payload: any = { ...this.formlyModel };
    if (!payload.password) {
      delete payload.password;
    }

    this.isLoading = true;
    this._apiService
      .put(API_Config.setting.updateSapSettings, payload)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: (res: ApiRes) => {
          if (res.isSuccess) {
            this._toastrNotifiService.displaySuccess(res.message);
            this.getLookupsData();
          }
        },
        error: (err) =>
          this._toastrNotifiService.displayError(
            err?.error?.message ?? 'Failed to update SAP settings',
          ),
      });
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}
