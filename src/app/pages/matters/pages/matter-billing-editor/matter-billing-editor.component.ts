import {
  ChangeDetectorRef,
  Component,
  effect,
  inject,
  Input,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { matterBillingEditorFieldsConfig } from './matter-billing-editor-formly.config';
import { combineLatest, finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { SharedModule } from 'src/app/@shared/shared.module';
import { MatterDetailsEditorComponent } from '../matter-editor/pages/matter-details-editor/matter-details-editor.component';
import { MatterBillingRateExceptionComponent } from './components/matter-billing-rate-exception/matter-billing-rate-exception.component';
import { MatterService } from '../../services/matter.service';
import { findField } from 'src/app/@core/utilities/functions/find-field';
import { SharedSkeletonGridComponent } from 'src/app/@shared/components/shared-skeleton-grid/shared-skeleton-grid.component';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { getOptionsArray } from 'src/app/@core/utilities/functions/get-options-arr';
import { PermissionService } from 'src/app/@core/services/permission.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-matter-billing-editor',
  standalone: true,
  imports: [
    FormlyConfigModule,
    SharedButtonComponent,
    SharedSkeletonGridComponent,
    SharedModule,
    CommonModule,
    MatterBillingRateExceptionComponent,
  ],
  providers: [MatterDetailsEditorComponent],
  templateUrl: './matter-billing-editor.component.html',
  styleUrl: './matter-billing-editor.component.scss',
})
export class MatterBillingEditorComponent
  extends FormBaseClass
  implements OnInit, OnDestroy
{
  matterDetailsEditorComponent = inject(MatterDetailsEditorComponent);
  @Input() set id(value: number) {
    this.matterIdentifier = value;
  }
  private originalModel: any;
  refreshData = effect(() => {
    if (this._matterService.getMatter()) {
      this.formlyModel = { ...this._matterService.getMatter() };
      console.log('this.formlyModel', this.formlyModel);
    }
  });
  matterIdentifier: any;
  _matterService = inject(MatterService);
  _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.initForm().then(() => {
      if (this._router.url.includes('add')) this.editMode();
      else this.viewMode();

      if (this.matterIdentifier) {
        this.getMatterBillingById();
        this.loadClaimAmount();
      }
    });
  }

  _permissionService = inject(PermissionService);

  hasPermission(permission: string): boolean {
    return this._permissionService.hasPermission(permission);
  }

  override async initForm() {
    this.formlyFields = await matterBillingEditorFieldsConfig(this);

    if (!this.formlyModel) this.formlyModel = {};

    this.loadLookups(() => {
      const mappings = [
        ['feesFrequencyId', 'frequency'],
        ['billingTemplatId', 'billingTemplate'],
        ['emailTemplatId', 'emailTemplate'],
        ['defaultTaskTypeId', 'taskCode'],
        ['defaultRateId', 'defaultRate'],
        ['feesTaskGroupId', 'taskGroup'],
        ['feesQuoteTypeId', 'quote'],
        ['disbursementId', 'disbursement'],
        ['typeId', 'type'],
      ];

      mappings.forEach(([fieldKey, lookupKey]) => {
        const field = this.findFieldByKey(fieldKey);
        if (!field) return;

        const lookupArr = this.getLookupArray(lookupKey as any);
        const labelKey = this.getLookupLabelKey(lookupKey as any);

        field.props.optionsArr = getOptionsArray(lookupArr, 'id', labelKey);
        field.props.loading = false;

        const selectedId = this.formlyModel?.[fieldKey];
        const selectedItem = lookupArr.find((x: any) => x.id == selectedId);

        if (selectedItem) {
          field.props.selectedObj = {
            label: selectedItem?.[labelKey],
            value: selectedItem.id,
          };
          field.formControl?.setValue(selectedItem.id, { emitEvent: false });
        }
      });
    });

    this.getFormValue();
  }
  private getLookupArray(lookupKey: keyof typeof this.lookupsData): any[] {
    const result = this.lookupsData?.[lookupKey]?.result;

    if (Array.isArray(result)) return result;

    if (Array.isArray(result?.dataList)) return result.dataList;

    return [];
  }

  private getLookupLabelKey(lookupKey: keyof typeof this.lookupsData): string {
    return this._languageService.getSelectedLanguage() === 'ar'
      ? 'nameAr'
      : 'nameEn';
  }

  setSelectedValue(
    key: keyof typeof this.formlyModel,
    lookupKey: keyof typeof this.lookupsData,
  ): { label: string; value: number } | null {
    const selectedId = this.formlyModel?.[key];
    const lookupArr = this.getLookupArray(lookupKey);
    const labelKey = this.getLookupLabelKey(lookupKey);

    const selectedItem = lookupArr.find((item: any) => item.id == selectedId);
    if (!selectedItem) return null;

    return {
      label:
        selectedItem?.[labelKey] ??
        selectedItem?.nameEn ??
        selectedItem?.nameAr ??
        '',
      value: selectedItem.id,
    };
  }

  getMatterBillingById() {
    const matterId = this.matterIdentifier;

    this._apiService
      .get(`${API_Config.matterBilling.base}/${matterId}`)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const payload = res?.data ?? res?.result;
          const ok = res?.success === true || res?.isSuccess === true;

          if (!ok || !payload) {
            console.warn('[Billing] invalid response', res);
            return;
          }

          const rateLevels: { code: string; name: string }[] =
            payload.rateLevels ?? [];

          const defaultRateField = this.findFieldByKey('defaultRateCode');
          if (defaultRateField) {
            defaultRateField.props.optionsArr = rateLevels.map((r) => ({
              label: r.name,
              value: r.code,
            }));
            defaultRateField.props.loading = false;
          }

          const mappedModel: any = {
            feesFrequencyId: payload.frequencyId ?? null,
            billingTemplatId: payload.billingTemplateId ?? null,
            emailTemplatId: payload.emailTemplateId ?? null,

            isBasedBilling: payload.taskBasedBilling === true,
            feesTaskGroupId: payload.taskCodeGroupId ?? null,
            defaultTaskTypeId: payload.defaultTaskCodeId ?? null,

            billingTypeId: payload.billingType ?? 1,
            defaultRateCode: payload.defaultRateCode ?? null,
            rateAmount: payload.hourlyAmount ?? null,

            isDiscountFees: payload.discountPercent != null,
            discountValue: payload.discountPercent ?? null,

            feesQuoteTypeId: payload.quoteTypeId ?? null,
            amount: payload.quoteAmount ?? null,

            billOption:
              payload.billOption === 1
                ? 'noOfBillRadio'
                : payload.billOption === 2
                  ? 'everyBillRadio'
                  : null,
            numbersOfBill: payload.numberOfBills ?? null,

            maxFees: payload.maxFees ?? null,
            billedAmount: payload.billedAmount ?? null,

            isCreateDisbursement: payload.isDefault
              ? true
              : payload.autoCreateDisbursement === true,
            isTaxes: payload.isDefault ? true : payload.taxesEnabled === true,
            typeId: payload.disbursementTypeId ?? null,
            amountDisbursements: payload.disbursementAmount ?? null,
            explanationId: payload.disbursementExplanation ?? null,
            salesTaxOnDisbursement: payload.expensesTaxRate ?? null,
            salesTaxOnFees: payload.feesTaxRate ?? null,

            billingClaimAmount: payload.claimAmount ?? this.claimAmount ?? 0,
          };

          this.originalModel = { ...mappedModel, isDefault: payload.isDefault };
          this.formlyModel = { ...mappedModel };

          setTimeout(() => {
            this.formly.setValue(this.formlyModel, { emitEvent: false });
            this.refreshSelectValues();
            this._cdr.detectChanges?.();
          });
        },
        error: (err) => {
          console.error('[Billing] GET error:', err);
        },
      });
  }

  getDefaultTasksByGroup(taskGroupId: number) {
    if (!taskGroupId) return;

    const allTaskCodes = this.lookupsData?.taskCode?.result || [];

    const filteredTasks = allTaskCodes.filter(
      (task: any) =>
        task.taskCodeGroupId == taskGroupId || task.parentId == taskGroupId,
    );

    const field = this.findFieldByKey('defaultTaskTypeId');
    if (field) {
      field.props.optionsArr = getOptionsArray(filteredTasks, 'id', 'nameEn');
    }
  }


  private claimAmount: number | null = null;

  private loadClaimAmount(): void {
    if (!this.matterIdentifier) return;

    this._apiService
      .get(`${API_Config.matters.claim}/${this.matterIdentifier}/claim`)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const payload = res?.data ?? res?.result;
          const amount =
            typeof payload === 'number'
              ? payload
              : (payload?.claimAmount ?? payload?.amount ?? 0);

          this.claimAmount = amount;
          this.formlyModel = {
            ...this.formlyModel,
            billingClaimAmount: amount,
          };
          this.formly
            ?.get('billingClaimAmount')
            ?.setValue(amount, { emitEvent: false });
        },
        error: (err) => console.error('[Billing] claim error:', err),
      });
  }

  loadLookups(done?: () => void): void {
    this.isLoading = true;

    const types = [
      'billingFrequencies',
      'billingTemplates',
      'emailTemplates',
      'taskCodeGroups',
      'taskCodes',
      'quoteTypes',
      'disbursementTypes',
      // ✂️ شيل disbursementItems — مش موجود في الـ API
    ];

    this._apiService
      .get(API_Config.general.getLookups, { types })
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const data = res?.data ?? res?.result ?? {};

          this.lookupsData = {
            frequency: { result: data.billingFrequencies || [] },
            billingTemplate: { result: data.billingTemplates || [] },
            emailTemplate: { result: data.emailTemplates || [] },
            taskGroup: { result: data.taskCodeGroups || [] },
            quote: { result: data.quoteTypes || [] },
            taskCode: { result: data.taskCodes || [] },
            type: { result: data.disbursementTypes || [] },
            // defaultRate: { result: [] }  ← شيلها، هتيجي من rateLevels
          } as any;

          this.isLoading = false;
          if (done) done();
        },
        error: (err) => {
          console.error('Failed to load lookups', err);
          this.isLoading = false;
          if (done) done();
        },
      });
  }

  findFieldByKey(key: string) {
    return findField(this.formlyFields, key);
  }

  editMode() {
    this.formlyOptions.formState = {
      readonly: false,
    };
  }

  override onSubmit(): void {
    this.isLoading = true;

    if (this.formly.invalid) {
      this._toastrNotifiService.displayError(
        this._languageService.getTransValue('common.pleaseFillRequiredData'),
      );
      this.isLoading = false;
      return;
    }

    const m = this.formlyModel;

    const billOptionNumber =
      m.billOption === 'noOfBillRadio'
        ? 1
        : m.billOption === 'everyBillRadio'
          ? 2
          : null;

    const payload: any = {
      frequencyId: m.feesFrequencyId ?? null,
      billingTemplateId: m.billingTemplatId ?? null,
      emailTemplateId: m.emailTemplatId ?? null,

      taskBasedBilling: m.isBasedBilling === true,
      taskCodeGroupId: m.feesTaskGroupId ?? null,
      defaultTaskCodeId: m.defaultTaskTypeId ?? null,

      billingType: m.billingTypeId ?? 1,
      defaultRateCode:
        m.billingTypeId === 1 ? (m.defaultRateCode ?? null) : null,
      hourlyAmount: m.billingTypeId === 2 ? (m.rateAmount ?? null) : null,

      discountPercent:
        m.isDiscountFees === true ? (m.discountValue ?? null) : null,

      quoteTypeId: m.feesQuoteTypeId ?? null,
      quoteAmount: m.amount ?? null,
      billOption: billOptionNumber,
      numberOfBills: m.numbersOfBill ?? null,
      maxFees: m.maxFees ?? null,
      billedAmount: m.billedAmount ?? null,

      autoCreateDisbursement: m.isCreateDisbursement === true,
      disbursementTypeId: m.typeId ?? null,
      disbursementAmount: m.amountDisbursements ?? null,
      disbursementExplanation: m.explanationId ?? null,

      taxesEnabled: m.isTaxes === true,
      feesTaxRate: m.salesTaxOnFees ?? null,
      expensesTaxRate: m.salesTaxOnDisbursement ?? null,

      claimAmount:
        m.billingClaimAmount === '' || m.billingClaimAmount == null
          ? null
          : Number(m.billingClaimAmount),
    };

    const url = `${API_Config.matterBilling.base}/${this.matterIdentifier}`;

    this._apiService
      .put(url, payload)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success === true || res?.isSuccess === true;
          if (ok) {
            this._toastrNotifiService.displaySuccess(
              res?.message || 'Updated successfully',
            );
            this.viewMode();
            this.claimAmount = payload.claimAmount;
            this.getMatterBillingById();
            this.loadClaimAmount(); 
          } else {
            this._toastrNotifiService.displayError(
              res?.message || 'Update failed',
            );
          }
        },
        error: (err: any) => {
          this._toastrNotifiService.displayError(
            err?.error?.message || 'Unexpected error occurred',
          );
        },
      });
  }

  setRadioValue(key: string) {
    const field = findField(this.formlyFields, key);
    if (field && field.props?.options) {
      const optionLabel = field.props.options.find(
        (option: any) => option.value === this.formlyModel[key],
      )?.label;
      field.props['optionLabel'] = optionLabel;
    }
  }
  viewMode() {
    if (this.originalModel) {
      this.formlyModel = { ...this.originalModel };

      setTimeout(() => {
        this.formly.reset(this.originalModel, { emitEvent: false });
        this.refreshSelectValues(); // 👈 عشان تحديث القيم لما نرجع للـ View
      });
    }

    this.formlyOptions.formState = {
      readonly: true,
    };
  }
  getFormValue() {
    this.formly.valueChanges.subscribe({
      next: () => {
        this._matterService.updateMatter({
          ...this._matterService.getMatter(),
          ...this.formlyModel,
        });
        this.refreshSelectValues(); // 👈 استدعاء الدالة
      },
    });
  }
  private refreshSelectValues() {
    const selectFieldMap: [string, keyof typeof this.lookupsData][] = [
      ['feesFrequencyId', 'frequency'],
      ['billingTemplatId', 'billingTemplate'],
      ['emailTemplatId', 'emailTemplate'],
      ['defaultTaskTypeId', 'taskCode'],
      ['feesTaskGroupId', 'taskGroup'],
      ['feesQuoteTypeId', 'quote'],
      ['typeId', 'type'],
    ];

    selectFieldMap.forEach(([modelKey, lookupKey]) => {
      const field = findField(this.formlyFields, modelKey);
      if (field) {
        field.props['selectedObj'] = this.setSelectedValue(modelKey, lookupKey);
      }
    });

    const rateField = findField(this.formlyFields, 'defaultRateCode');
    if (rateField) {
      const code = this.formlyModel?.defaultRateCode;
      const opt = rateField.props?.optionsArr?.find(
        (o: any) => o.value === code,
      );
      rateField.props['selectedObj'] = opt ?? null;
    }

    const radioFieldMap = [
      'isDiscountFees',
      'isBasedBilling',
      'billingTypeId',
      'billOption', // 👈 ضفنا billOption هنا عشان يظهر كنص في وضع الـ View
    ];
    radioFieldMap.forEach((key) => this.setRadioValue(key));
  }
  generateChars() {
    const arr = [];
    for (let i = 0; i < 26; i++) {
      const char = String.fromCharCode(65 + i);
      arr.push({ value: char, label: char });
    }
    return arr;
  }
  ngOnDestroy(): void {
    this._matterService.updateMatter({
      ...this._matterService.getMatter(),
      ...this.formlyModel,
    });
  }
}
