import { Component, inject, OnInit } from '@angular/core';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import {
  profileBaseEditorFormlyConfig,
  profilePersonalEditorFormlyConfig,
} from './profile-editor-formly.config';
import { FieldTypeConfig, FormlyFieldConfig } from '@ngx-formly/core';
import { SharedModule } from 'src/app/@shared/shared.module';
import { combineLatest, finalize } from 'rxjs';
import { findField } from 'src/app/@core/utilities/functions/find-field';
import { ProfileService } from '../services/profile.service';
import { FormsModule } from '@angular/forms';
import { AuthService } from 'src/app/@core/services';
import { DashboardModeService } from '../../dashboard/Service/dashboard-mode.service';
import {
  extractPayload,
  isApiSuccess,
  mapProfile,
} from '../interface/profile.mapper';
import { getOptionsArray } from 'src/app/@core/utilities/functions/get-options-arr';

@Component({
  selector: 'app-profile-editor',
  standalone: true,
  imports: [
    FormlyConfigModule,
    SharedButtonComponent,
    SharedModule,
    FormsModule,
  ],
  templateUrl: './profile-editor.component.html',
  styleUrl: './profile-editor.component.scss',
})
export class ProfileEditorComponent extends FormBaseClass implements OnInit {
  private _authService = inject(AuthService);
  formlyBaseFields: FormlyFieldConfig[] = [];
  formlyPersonalFields: FormlyFieldConfig[] = [];
  percentage: number = 0;
  radius: number = 22;
  strokeWidth: number = 5;
  strokeDashArray: number = 2 * Math.PI * this.radius;
  strokeDashOffset: number = this.strokeDashArray * (1 - this.percentage / 100);
  private _dashboardModeService = inject(DashboardModeService);
  private userPlaceholderKeys = [
    'fileName',
    'userName',
    'email',
    'mobileNo',
    'mobile2',
    'role',
    'team',
    'defUsrId',
    'address1',
    'zipCode',
    'country',
    'city',
    'state',
    'dashBoardTempletId',
  ];

  ngOnInit(): void {
    this.getLookupsData();
  }
  override getLookupsData() {
    this._apiService
      .get(API_Config.general.getBatchLookups, {
        'types[0]': 'departments',
        'types[1]': 'countries',
        'types[2]': 'users',
      })
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          if (!isApiSuccess(res)) return;
          this.lookupsData = extractPayload(res);
          this.initForm();
        },
      });
  }
  initForm(): void {
    this.formlyBaseFields = profileBaseEditorFormlyConfig(this);
    this.formlyPersonalFields = profilePersonalEditorFormlyConfig(this);
        this.formlyFields = [...this.formlyBaseFields, ...this.formlyPersonalFields]; 

    setTimeout(() => {
      this.setFormData();
    }, 0);
  }

  private hasDashBoardAdmin(): boolean {
    try {
      const token = this._authService.getToken();
      if (!token) return false;

      const payload = JSON.parse(atob(token.split('.')[1]));
      const roles: string[] = payload?.role ?? [];

      return roles.includes('DashBoardAdmin');
    } catch {
      return false;
    }
  }

  get dashboardTemplateOptions() {
    const options = [
      { label: 'Litigation', value: 1 },
      { label: 'Corporate', value: 2 },
      { label: 'Manager', value: 3 },
    ];

    // if (this.hasDashBoardAdmin()) {
    //   options.push({ label: 'Manager', value: 3 });
    // }

    return options;
  }
  setFormData() {
    this._apiService
      .get(API_Config.profile.get)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          if (!isApiSuccess(res)) return;

          const raw = extractPayload(res);
          const mapped = mapProfile(raw, 'en');

          const cleanedData = {
            ...mapped,
            FileName: mapped.filePath || null,
            DeptId: raw.deptId ?? null,
            Law_CountryId: mapped.Law_CountryId ?? null,
            city: mapped.city ?? null,
            state: mapped.state ?? null,
            address: mapped.address ?? null,
            zipCode: mapped.zipCode ?? null,
            dashBoardTempletId: mapped.dashboardMode, 
          };

          this.formlyModel = cleanedData;
          
          this.setFieldSelectedObj(
            'defUsrId',
            this.lookupsData?.users,
            'userId',
          );
          this.setFieldSelectedObj(
            'Law_CountryId',
            this.lookupsData?.countries,
            'id',
          );

          this.percentage = this.calculateProfileCompletionPercentage(
            this.formlyModel,
            this.userPlaceholderKeys,
          );
          this.updateProgress();
        },
      });
  }

  setFieldSelectedObj(
    key: string,
    items: any[] | undefined | null,
    idProp: string = 'id',
  ): void {
    const field: FieldTypeConfig = findField(this.formlyFields, key);
    const modelValue = this.formlyModel?.[key];

    if (!field || !modelValue || !items) return;

    const selected = items.find((obj: any) => obj[idProp] == modelValue);
    if (selected) {
      field.props['selectedObj'] = {
        label: selected[this.labelProp],
        value: selected[idProp],
      };
    }
  }

  onSubmit(): void {
    if (this.formly.invalid) {
      this.formly.markAllAsTouched();
      return;
    }
    this.isLoading = true;

    const formData = new FormData();
    formData.append(
      'DashBoardTempletId',
      String(Number(this.formlyModel.dashBoardTempletId ?? 1)),
    );

    const fileName = this.formlyModel.FileName;
    if (fileName instanceof File) {
      formData.append('FileName', fileName, fileName.name);
    } else if (typeof fileName === 'string' && fileName) {
      formData.append('FileName', fileName);
    } else {
      formData.append('FileName', '');
    }

    const editable: Array<[string, string]> = [
      ['Address', 'address'],
      ['ZipCode', 'zipCode'],
      ['Law_CountryId', 'Law_CountryId'],
      ['City', 'city'],
      ['State', 'state'],
    ];
    
    for (const [apiKey, modelKey] of editable) {
      let val = this.formlyModel[modelKey];
      if (val === null || val === undefined) {
        val = ''; 
      }
      formData.append(apiKey, String(val));
    }

    this._apiService
      .put(API_Config.profile.update, formData)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          if (!isApiSuccess(res)) {
            this._toastrNotifiService.displayError(res?.message || 'Something went wrong');
            return;
          }

          const raw = extractPayload(res);
          const mapped = mapProfile(raw, 'en');
          
          this._authService.updateUserProfile(mapped);

        const rawMode =
  raw?.dashBoardTempletId ??
  raw?.dashboardTempletId ??
  raw?.defaultDashboard;

const dashboardNames: Record<string, 1 | 2 | 3> = {
  litigation: 1,
  corporate: 2,
  manager: 3,
};

const mode =
  dashboardNames[String(rawMode).toLowerCase()] ??
  Number(rawMode);

if ([1, 2, 3].includes(mode)) {
  this._dashboardModeService.setMode(mode as 1 | 2 | 3);
}

          this._toastrNotifiService.displaySuccess(res.message || 'Updated Success');
          this.onCancel();
        },
        error: (err: any) => {
          this._toastrNotifiService.displayError(
            err?.error?.message || err?.message || 'Something went wrong',
          );
        },
      });
  }


  calculateProfileCompletionPercentage(
    user: Record<string, any>,
    keys: string[],
  ): number {
    const totalKeys = keys.length;
    let filledKeys = 0;

    keys.forEach((key) => {
      const value = user[key];
      if (value !== undefined && value !== null && value !== '') {
        filledKeys++;
      }
    });
    console.log('totalKeys', totalKeys);
    console.log('filledKeys', filledKeys);

    return Math.round((filledKeys / totalKeys) * 100);
  }

  lookupUsersOptions() {
    return getOptionsArray(
      this.lookupsData?.users ?? [],
      'userId',
      this.labelProp,
    );
  }

  lookupCountriesOptions() {
    return getOptionsArray(
      this.lookupsData?.countries ?? [],
      'id',
      this.labelProp,
    );
  }

  private get labelProp(): 'nameEn' | 'nameAr' {
    const lang = this._languageService.getSelectedLanguage() || 'en';
    return lang.startsWith('ar') ? 'nameAr' : 'nameEn';
  }
  getLookupOptions(items: any[] | undefined | null, idProp: string = 'id') {
    return getOptionsArray(items ?? [], idProp, this.labelProp);
  }

  updateProgress(): void {
    this.strokeDashOffset = this.strokeDashArray * (1 - this.percentage / 100);
  }
  onCancel() {
    this._router.navigate(['../'], { relativeTo: this._route });
  }
}
