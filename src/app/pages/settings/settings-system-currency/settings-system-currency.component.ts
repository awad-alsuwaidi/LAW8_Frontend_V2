import { Component, OnInit } from '@angular/core';
import { finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';

@Component({
  selector: 'app-settings-system-currency',
  standalone: true,
  imports: [SharedButtonComponent, SharedModule, FormlyConfigModule],
  templateUrl: './settings-system-currency.component.html',
  styleUrl: './settings-system-currency.component.scss',
})
export class SettingsSystemCurrencyComponent
  extends FormBaseClass
  implements OnInit
{
  private currencies: any[] = [];
  private currentBaseId: number | null = null;

  isLoadingData = true; 

  ngOnInit(): void {
    this.getLookupsData();
  }

  override getLookupsData(): void {
    this.isLoadingData = true; 

    this._apiService
      .get(API_Config.setting.getCurrencies)
      .pipe(
        this._unsubscribe.takeUntilDestroy(),
        finalize(() => (this.isLoadingData = false)), 
      )
      .subscribe({
        next: (res: any) => {
          const body = res?.data ?? res?.result ?? res;
          const list =
            body?.items ?? body?.dataList ?? (Array.isArray(body) ? body : []);

          this.currencies = list;
          const base = this.currencies.find((c: any) => c.isBase === true);
          this.currentBaseId = base?.id ?? null;
          this.initForm();
        },
        error: (err) => {
          console.error('Failed to load currencies:', err);
          this._toastrNotifiService.displayError(
            err?.error?.message ?? 'Failed to load currencies',
          );
        },
      });
  }

  initForm(): void {
    const lang = this._languageService.getSelectedLanguage();

    this.formlyFields = [
      {
        fieldGroupClassName:
          'grid md:grid-cols-3 gap-4 bg-white p-6 rounded-lg mb-4',
        fieldGroup: [
          {
            template: `<h5 class="text-grey500 mb-4 text-lg font-bold">${this._languageService.getTransValue('setting.systemCurrency')}</h5>`,
            className: 'col-span-3',
          },
          {
            className: 'col-span-2',
            fieldGroupClassName: 'grid md:grid-cols-2 gap-4',
            fieldGroup: [
              {
                type: 'select',
                key: 'currencyId',
                props: {
                  label: this._languageService.getTransValue(
                    'setting.defaultCurrency',
                  ),
                  optionsArr: this.currencies.map((c) => ({
                    label:
                      lang === 'ar'
                        ? (c.nameAr ?? c.nameEn ?? c.isoCode)
                        : `${c.nameEn} (${c.isoCode})`,
                    value: c.id,
                  })),
                },
                defaultValue: this.currentBaseId,
              },
            ],
          },
        ],
      },
    ];

    this.formlyModel = { currencyId: this.currentBaseId };
  }

  reset() {
    this.formly.reset();
    this.formlyModel = { currencyId: this.currentBaseId };
  }

  onSubmit(): void {
    if (this.formly.invalid) {
      this.formly.markAllAsTouched();
      return;
    }

    const newId = this.formlyModel.currencyId;
    if (!newId) return;

    if (newId === this.currentBaseId) {
      this._toastrNotifiService.displaySuccess(
        this._languageService.getTransValue('common.noChanges'),
      );
      return;
    }

    this.isLoading = true;
    this._apiService
      .post(`${API_Config.setting.setBaseCurrency}/${newId}/set-base`, {})
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: (res: ApiRes) => {
          if (res.isSuccess) {
            this.currentBaseId = newId;
            this._toastrNotifiService.displaySuccess(res.message);
          }
        },
        error: (err) =>
          this._toastrNotifiService.displayError(
            err?.error?.message ?? 'Failed to set base currency',
          ),
      });
  }
}
