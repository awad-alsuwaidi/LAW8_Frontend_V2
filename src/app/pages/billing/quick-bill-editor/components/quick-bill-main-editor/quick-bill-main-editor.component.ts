import {
  Component,
  inject,
  Input,
  input,
  InputSignal,
  output,
} from '@angular/core';
import { FormGroup } from '@angular/forms';
import { combineLatest } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { quickBillMainEditorFields } from './quick-bill-main-editor-formly.config';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-quick-bill-main-editor',
  standalone: true,
  imports: [FormlyConfigModule],
  templateUrl: './quick-bill-main-editor.component.html',
  styleUrl: './quick-bill-main-editor.component.scss',
})
export class QuickBillMainEditorComponent {
  _apiService = inject(ApiService);
  _languageService = inject(LanguageService);
  _toastrNotifiService = inject(ToastrNotifiService);
  _unsubscribe = inject(UnsubscribeService);

  @Input() formly!: FormGroup;
  model: InputSignal<any> = input();
  onMatterChange = output();
  fields: any;
  lookupsData: any = {};
  isInhouse = environment.brand === 'inhouse';

  ngOnInit(): void {
    localStorage.removeItem('selectedMatterId');
    this.initForm();
    this.getLookupsData();
  }

  initForm() {
    this.fields = quickBillMainEditorFields(this);
  }

  patchOptions(key: string, data: any[], valueKey: string, labelKey: string) {
    const field = this.fields[0].fieldGroup.find((f: any) => f.key === key);
    if (field) {
      field.props.optionsArr = data.map((d) => ({
        value: d[valueKey],
        label: d[labelKey],
      }));
      field.props.loading = false;
    }
  }
  billInvoiceNumberCheck(invoiceNumber: number) {
    if (!invoiceNumber) return;

    let params = { InvoiceNumber: invoiceNumber };
    this._apiService
      .get(API_Config.billInvoiceNumberCheck.get, params)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const payload = res?.data ?? res?.result;

          if (payload && payload.isValid === false) {
            this._toastrNotifiService.displayError(
              payload.message || res?.message,
            );
          }
        },
      });
  }
  getLookupsData(): void {
    combineLatest({
      matterList: this._apiService.get(API_Config.general.getMatterCodes),
      templateList: this._apiService.get(
        API_Config.general.getBillingTempletsList,
      ),
    })
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const isMatterSuccess =
            res?.matterList?.success === true ||
            res?.matterList?.isSuccess === true;
          const isTemplateSuccess =
            res?.templateList?.success === true ||
            res?.templateList?.isSuccess === true;

          if (!isMatterSuccess || !isTemplateSuccess) return;

          const matterItems =
            res.matterList?.data?.items ||
            res.matterList?.result?.items ||
            res.matterList?.result ||
            [];
          const templateItems =
            res.templateList?.data?.items ||
            res.templateList?.result?.items ||
            res.templateList?.result ||
            [];

          this.lookupsData = {
            matterList: matterItems,
            templateList: templateItems,
          };

          const langKey =
            this._languageService.getSelectedLanguage() === 'ar'
              ? 'nameAr'
              : 'nameEn';

          const mappedMatters = matterItems.map((m: any) => ({
            ...m,
            displayLabel: `${m.code} | ${m.descr}`,
          }));

          this.patchOptions(
            'law_MatterId',
            mappedMatters,
            'id',
            'displayLabel',
          );
          this.patchOptions('templetId', templateItems, 'id', langKey);
        },
      });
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
        error: (err) => console.error('Error fetching matter details:', err),
      });
  }
}
