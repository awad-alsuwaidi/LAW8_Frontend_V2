import {
  Component,
  effect,
  inject,
  Input,
  input,
  InputSignal,
  output,
} from '@angular/core';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { billsMainEditorFields } from './bills-main-editor-formly.config';
import { FormGroup } from '@angular/forms';
import { combineLatest, finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { getOptionsArray } from 'src/app/@core/utilities/functions/get-options-arr';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-bills-main-editor',
  standalone: true,
  imports: [FormlyConfigModule],
  templateUrl: './bills-main-editor.component.html',
  styleUrl: './bills-main-editor.component.scss',
})
export class BillsMainEditorComponent {
  _apiService = inject(ApiService);
  _languageService = inject(LanguageService);
  _toastrNotifiService = inject(ToastrNotifiService);
  _unsubscribe = inject(UnsubscribeService);
  isInhouse = environment.brand === 'inhouse';

  @Input() formly!: FormGroup;
  model: InputSignal<any> = input();
  onMatterChange = output();
  fields: any;
  lookupsData: any = {};
  isLoading = false;

  ngOnInit(): void {
    this.initForm();
    this.loadMatterList();
    this.loadTemplateList();
  }

  initForm() {
    this.fields = billsMainEditorFields(this);
  }
  getMatterDetailsById(matterId: number) {
    if (!matterId) return;

    const url = API_Config.bill.getMatterDetailsById;

    this._apiService
      .get(url, { matterId: matterId })
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const ok = res?.success === true || res?.isSuccess === true;
          const payload = res?.data ?? res?.result;

          if (ok && payload) {
            this.onMatterChange.emit(payload);
            this.formly.patchValue(payload);
          }
        },
        error: (err) => {
          console.error('Error fetching matter details:', err);
        },
      });
  }
  
  loadMatterList() {
    this._apiService
      .get(API_Config.general.getMatterCodes)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const isSuccess = res?.success === true || res?.isSuccess === true;
          const items = res?.data?.items || res?.result?.items || res?.result || [];

          if (isSuccess) {
            const mappedMatters = items.map((m: any) => ({
              ...m,
              displayLabel: `${m.code || ''} | ${m.descr || ''}`
            }));

            this.lookupsData = { ...this.lookupsData, matterList: mappedMatters };
                        this.patchOptions('law_MatterId', mappedMatters, 'id', 'displayLabel');
          }
        },
      });
  }

  loadTemplateList() {
    this._apiService
      .get(API_Config.general.getBillingTempletsList)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const isSuccess = res?.success === true || res?.isSuccess === true;
          const items =
            res?.data?.items || res?.result?.items || res?.result || [];

          if (isSuccess) {
            this.lookupsData = { ...this.lookupsData, templateList: items };
            const labelKey =
              this._languageService.getSelectedLanguage() === 'ar'
                ? 'nameAr'
                : 'nameEn';
            this.patchOptions('templetId', items, 'id', labelKey);
          }
        },
      });
  }

  patchOptions(key: string, data: any[], valueKey: string, labelKey: string) {
    const field = this.fields[0].fieldGroup.find((f: any) => f.key === key);
    if (field) {
      field.props.optionsArr = getOptionsArray(data, valueKey, labelKey);
      field.props.loading = false;
    }
  }

  getLookupsData(): void {
    this.isLoading = true;
    combineLatest({
      matterList: this._apiService.get(API_Config.general.getMatterCodes),
      templateList: this._apiService.get(
        API_Config.general.getBillingTempletsList,
      ),
    })
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: ({ matterList, templateList }) => {
          if (!matterList.isSuccess || !templateList.isSuccess) return;

          this.lookupsData = { matterList, templateList };

          this.patchOptions('law_MatterId', matterList.result, 'id', 'name');
          
          this.patchOptions('templetId', templateList.result, 'id', 'name');

          if (this.model()) {
            this.getMatterDetailsById(this.model()?.law_MatterId);
          }
        },
      });
  }

  billInvoiceNumberCheck(invoiceNumber: number) {
    this._apiService
      .get(API_Config.billInvoiceNumberCheck.get, {
        InvoiceNumber: invoiceNumber,
      })
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: ApiRes) => {
          if (!res.result.isValid) {
            this._toastrNotifiService.displayError(res.result.message);
          }
        },
      });
  }
}
