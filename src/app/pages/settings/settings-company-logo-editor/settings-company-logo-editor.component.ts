import {
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  inject,
} from '@angular/core';
import { finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';

@Component({
  selector: 'app-settings-company-logo-editor',
  standalone: true,
  imports: [FormlyConfigModule, SharedButtonComponent, SharedModule],
  templateUrl: './settings-company-logo-editor.component.html',
  styleUrl: './settings-company-logo-editor.component.scss',
})
export class SettingsCompanyLogoEditorComponent
  extends FormBaseClass
  implements OnInit, OnDestroy
{
  private currentLogoUrl: string | null = null;
  private cd = inject(ChangeDetectorRef);

  isLoadingData = true;

  ngOnInit(): void {
    this.getLookupsData();

    this.formly.valueChanges
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe(() => {
        this.cd.detectChanges();
      });
  }
  override getLookupsData(): void {
    this.isLoadingData = true;

    this._apiService
      .get(API_Config.setting.getCompany)
      .pipe(
        this._unsubscribe.takeUntilDestroy(),
        finalize(() => (this.isLoadingData = false)),
      )
      .subscribe({
        next: (res: any) => {
          const data = res?.data ?? res?.result ?? {};
          this.currentLogoUrl = data.logoUrl ?? null;
          this.formlyModel = {
            showLogo: data.showLogo ?? true,
            Logo: data.logoUrl ?? null,
          };
          this.initForm();
        },
        error: (err) => {
          console.error('Failed to load company:', err);
          this._toastrNotifiService.displayError(
            err?.error?.message ?? 'Failed to load company',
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
            className: 'md:col-span-3',
            template: `<h5 class="text-grey500 mb-8 text-lg font-bold">${this._languageService.getTransValue('setting.companyLogo')}</h5>`,
          },
          {
            type: 'switch',
            key: 'showLogo',
            defaultValue: true,
            className: 'col-span-3',
            props: {
              label: this._languageService.getTransValue(
                'setting.activateCompanyLogo',
              ),
            },
          },
          {
            type: 'inline-upload',
            key: 'Logo',
            props: {
              label: this._languageService.getTransValue('setting.companyLogo'),
              returnType: 'file',
            },
            expressions: {
              hide: '!model.showLogo',
            },
          },
        ],
      },
    ];
  }

 onSubmit(): void {
  if (this.formly.invalid) {
    this.formly.markAllAsTouched();
    return;
  }

  this.isSubmitted = true;
  this.isLoading = true;

  const formData = new FormData();
  formData.append('showLogo', String(!!this.formlyModel.showLogo));

  const logoValue = this.formlyModel.Logo;

  if (logoValue instanceof File) {
    formData.append('logo', logoValue);
  } else if (!logoValue && this.currentLogoUrl) {
    formData.append('logo', '');
  }

  this._apiService
    .put(API_Config.setting.updateCompany, formData)
    .pipe(
      finalize(() => (this.isLoading = false)),
      this._unsubscribe.takeUntilDestroy(),
    )
    .subscribe({
      next: (res: ApiRes) => {
        if (res.isSuccess) {
          this._toastrNotifiService.displaySuccess(res.message);
          this.getLookupsData();
        }
      },
      error: (err) =>
        this._toastrNotifiService.displayError(
          err?.error?.message ?? 'Failed to update company',
        ),
    });
}

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}
