import { Component, OnInit, output } from '@angular/core';
import { Matter_Security_API } from 'src/app/@core/api/api-config/security/matter-security';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { getOptionsArray } from 'src/app/@core/utilities/functions/get-options-arr';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';

@Component({
  selector: 'app-security-timesheet-filter-editor',
  standalone: true,
  imports: [FormlyConfigModule],
  templateUrl: './security-timesheet-filter-editor.component.html',
  styleUrl: './security-timesheet-filter-editor.component.scss',
})
export class SecurityTimesheetFilterEditorComponent
  extends FormBaseClass
  implements OnInit
{
  
  onFilter = output<any>();

  ngOnInit(): void {
    this.getLookupsData();
  }

  override getLookupsData(): void {
    this._apiService
      .get(Matter_Security_API.usersLookup)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const raw = res?.result ?? res?.data ?? [];
          const users: any[] = Array.isArray(raw) ? raw : raw?.items ?? [];
          const isArabic = document.documentElement.dir === 'rtl';
          const mapped = users.map((u: any) => ({
            ...u,
            id:   u.userId ?? u.id,
            name: isArabic
              ? u.nameAr || u.nameEn || u.name || ''
              : u.nameEn || u.nameAr || u.name || '',
          }));

          this.lookupsData = { ...res, result: mapped };
          this.initForm();
        },
        error: (err) => console.error('[TimesheetFilter] lookup error', err),
      });
  }

  initForm() {
    this.formlyFields = [
      {
        fieldGroupClassName: 'flex justify-between py-6',
        fieldGroup: [
          {
            type: 'input',
            key: 'search',
            props: {
              placeholder: this._languageService.getTransValue('common.search'),
              icon: 'icon-search text-grey400',
              input: () => {
                this.formlyModel = { ...this.formly.value };
                this.onFilter.emit(this.formlyModel);
              },
            },
          },
          {
            type: 'select',
            key: 'userId',
            className: 'w-1/4 text-sm',
            props: {
              placeholder: this._languageService.getTransValue('common.selectUser'),
              optionsArr: getOptionsArray(
                this.lookupsData.result,
                'id',
                'name'
              ),
              onChange: () => this.onSubmit(),
            },
          },
        ],
      },
    ];
  }

  override onSubmit(): void {
    this.onFilter.emit(this.formlyModel);
  }
}