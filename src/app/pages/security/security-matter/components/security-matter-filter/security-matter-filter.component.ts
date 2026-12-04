import { Component, OnInit, output } from '@angular/core';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { getOptionsArray } from 'src/app/@core/utilities/functions/get-options-arr';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { Matter_Security_API } from 'src/app/@core/api/api-config/security/matter-security';

@Component({
  selector: 'app-security-matter-filter',
  standalone: true,
  imports: [FormlyConfigModule],
  templateUrl: './security-matter-filter.component.html',
  styleUrl: './security-matter-filter.component.scss',
})
export class SecurityMatterFilterComponent extends FormBaseClass implements OnInit {
  onFilter = output<any>();

  ngOnInit(): void {
    this.getLookupsData();
  }

  // GET /api/v1/users/lookup  (بدل predefinedtasks/lookups/users)
  override getLookupsData(): void {
    this._apiService
      .get(Matter_Security_API.usersLookup)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const raw = res?.data ?? res?.result ?? [];
          const users: any[] = Array.isArray(raw) ? raw : raw?.items ?? [];

          // alias: userId → id، nameEn/nameAr → name
          const isAr = document.documentElement.dir === 'rtl';
          const mapped = users.map((u: any) => ({
            ...u,
            id:   u.userId ?? u.id,
            name: isAr
              ? u.nameAr || u.nameEn || ''
              : u.nameEn || u.nameAr || '',
          }));

          this.lookupsData = { ...res, result: mapped };
          this.initForm();
        },
        error: (err) => console.error('[MatterFilter] lookup error', err),
      });
  }

  initForm() {
    this.formlyFields = [
      {
        type: 'select',
        key: 'userId',
        className: 'w-1/2 text-sm',
        props: {
          placeholder: this._languageService.getTransValue('common.selectUser'),
          optionsArr: getOptionsArray(this.lookupsData.result, 'id', 'name'),
          onChange: () => this.onSubmit(),
        },
      },
    ];
  }

  override onSubmit(): void {
    this.onFilter.emit(this.formlyModel);
  }
}