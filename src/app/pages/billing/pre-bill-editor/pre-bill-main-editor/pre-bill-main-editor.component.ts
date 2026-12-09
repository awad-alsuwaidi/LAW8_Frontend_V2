import {
  Component,
  inject,
  Input,
  input,
  InputSignal,
  output,
} from '@angular/core';
import { FormGroup } from '@angular/forms';
import { combineLatest, finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { LanguageService, ToastrNotifiService } from 'src/app/@core/services';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { getOptionsArray } from 'src/app/@core/utilities/functions/get-options-arr';
import { preBillsMainEditorFields } from './pre-bills-main-editor-formly.config';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-pre-bill-main-editor',
  standalone: true,
  imports: [FormlyConfigModule],
  templateUrl: './pre-bill-main-editor.component.html',
  styleUrl: './pre-bill-main-editor.component.scss',
})
export class PreBillMainEditorComponent {
  _apiService = inject(ApiService);
  _languageService = inject(LanguageService);
  _toastrNotifiService = inject(ToastrNotifiService);
  _unsubscribe = inject(UnsubscribeService);

  @Input() formly!: FormGroup;
  model: InputSignal<any> = input();
  onMatterChange = output();
  isInhouse = environment.brand === 'inhouse';

  fields: any;
  lookupsData: any = {};
  isLoading = false;
  isPreBill = true;

  ngOnInit(): void {
    this.initForm();
    this.loadLookups();

    if (this.model()) {
      this.getMatterDetailsById(this.model()?.law_MatterId);
    }
  }

  initForm() {
    this.fields = preBillsMainEditorFields(this);
  }

  patchOptions(key: string, data: any[], valueKey: string, labelKey: string) {
    const field = this.fields[0].fieldGroup.find((f: any) => f.key === key);
    if (field) {
      field.props.optionsArr = getOptionsArray(data, valueKey, labelKey);
      field.props.loading = false;
    }
  }

  billInvoiceNumberCheck(invoiceNumber: number) {
    if (!invoiceNumber) return;

    this._apiService
      .get(API_Config.billInvoiceNumberCheck.get, {
        InvoiceNumber: invoiceNumber,
      })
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

  loadLookups(): void {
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

          if (this.model()) {
            this.getMatterDetailsById(this.model()?.law_MatterId);
          }
        },
      });
  }
}
