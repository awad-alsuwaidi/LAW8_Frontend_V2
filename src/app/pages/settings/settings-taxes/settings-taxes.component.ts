import { Component, OnInit } from '@angular/core';
import { finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';

@Component({
  selector: 'app-settings-taxes',
  standalone: true,
  imports: [SharedButtonComponent, SharedModule, FormlyConfigModule],
  templateUrl: './settings-taxes.component.html',
  styleUrl: './settings-taxes.component.scss',
})
export class SettingsTaxesComponent extends FormBaseClass implements OnInit {
  private originalModel: any = {};

  isLoadingData = true; 

  ngOnInit(): void {
    this.getLookupsData();
  }

  override getLookupsData(): void {
    this.isLoadingData = true; 

    this._apiService
      .get(API_Config.setting.getSettings)
      .pipe(
        this._unsubscribe.takeUntilDestroy(),
        finalize(() => (this.isLoadingData = false))
      )
      .subscribe({
        next: (res: any) => {
          const data = res?.data ?? res?.result ?? {};
          this.originalModel = {
            taxesEnabled: data.taxesEnabled ?? false,
            defaultTaxRate: data.defaultTaxRate ?? 0,
            defaultExpenseTaxRate: data.defaultExpenseTaxRate ?? 0,
          };
          this.initForm();
        },
        error: (err) => {
          console.error('Failed to load settings:', err);
          this._toastrNotifiService.displayError(
            err?.error?.message ?? 'Failed to load settings'
          );
        },
      });
  }

  initForm(): void {
    this.formlyFields = [
      {
        fieldGroupClassName:
          'grid md:grid-cols-3 gap-4 bg-white p-6 rounded-lg mb-4',
        fieldGroup: [
          {
            template: `<h5 class="text-grey500 mb-4 text-lg font-bold">${this._languageService.getTransValue('setting.taxes')}</h5>`,
            className: 'col-span-3',
          },
          {
            type: 'switch',
            key: 'taxesEnabled',
            defaultValue: false,
            className: 'col-span-3',
            props: {
              label: this._languageService.getTransValue('setting.taxes'),
            },
          },
          {
            className: 'col-span-2',
            fieldGroupClassName: 'grid md:grid-cols-2 gap-4',
            fieldGroup: [
              {
                type: 'input',
                key: 'defaultTaxRate',
                defaultValue: 0,
                props: {
                  label: this._languageService.getTransValue('setting.fees'),
                  type: 'number',
                  min: 0,
                  max: 100,
                },
              },
              {
                type: 'input',
                key: 'defaultExpenseTaxRate',
                defaultValue: 0,
                props: {
                  label: this._languageService.getTransValue(
                    'setting.disbursements'
                  ),
                  type: 'number',
                  min: 0,
                  max: 100,
                },
              },
            ],
            expressions: {
              hide: '!model.taxesEnabled',
            },
          },
        ],
      },
    ];

    this.formlyModel = { ...this.originalModel };
  }

  reset() {
    this.formly.reset();
    this.formlyModel = { ...this.originalModel };
  }

  onSubmit(): void {
    if (this.formly.invalid) {
      this.formly.markAllAsTouched();
      return;
    }

    const changed: any = {};
    Object.keys(this.formlyModel).forEach((k) => {
      if (this.formlyModel[k] !== this.originalModel[k]) {
        changed[k] = this.formlyModel[k];
      }
    });

    if (Object.keys(changed).length === 0) {
      this._toastrNotifiService.displaySuccess(
        this._languageService.getTransValue('common.noChanges')
      );
      return;
    }

    this.isLoading = true;
    this._apiService
      .put(API_Config.setting.updateSettings, changed)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: (res: ApiRes) => {
          if (res.isSuccess) {
            this.originalModel = { ...this.formlyModel };
            this._toastrNotifiService.displaySuccess(res.message);
          }
        },
        error: (err) =>
          this._toastrNotifiService.displayError(
            err?.error?.message ?? 'Failed to update'
          ),
      });
  }
}