import { FormlyFieldConfig } from '@ngx-formly/core';
import { FeesEditorComponent } from './fees-editor.component';
import { getOptionsArray } from 'src/app/@core/utilities/functions/get-options-arr';
import { toYmd } from 'src/app/@core/utilities/functions/to-ymd';

export function feesEditorFormlyFields(
  THIS: FeesEditorComponent,
): FormlyFieldConfig[] {
  return [
    {
      fieldGroupClassName:
        'grid gap-4 md:grid-cols-2 bg-surfaceLevel2 rounded-2xl my-4 p-6',
      fieldGroup: [
        {
          className: 'col-span-2',
          template: `<h5 class="mb-4 text-grey500 text-lg font-bold"> 
                        ${THIS._languageService.getTransValue('Fees')}
                    </h5>`,
        },
        {
          fieldGroupClassName:
            'grid gap-4 md:grid-cols-2 p-6 bg-grey100 rounded-2xl',
          fieldGroup: [
            {
              key: 'matterId',
              type: 'select',
              className: 'col-span-2',
              props: {
                label: THIS._languageService.getTransValue('timesheet.matter'),
                required: true,
                virtualScroll: true,
                optionsArr: getOptionsArray(
                  (
                    THIS.lookupsData?.matters?.items ??
                    THIS.lookupsData?.matters ??
                    []
                  ).map((m: any) => ({
                    ...m,
                    displayName: `${m.code} | ${m.descr}`,
                  })),
                  'id',
                  'displayName',
                ),
              },
            },
            {
              key: 'mtrNo',
            },
            {
              key: 'law_LawerId',
              type: 'select',
              className: 'col-span-2',
              props: {
                label: THIS._languageService.getTransValue('timesheet.lawyer'),
                required: true,
                optionsArr: getOptionsArray(
                  (
                    THIS.lookupsData?.lawyers?.items ??
                    THIS.lookupsData?.lawyers ??
                    []
                  ).filter((u: any) => u.isLawyer),
                  'userId',
                  THIS._languageService.languages ? 'nameEn' : 'nameAr',
                ),
              },
            },
            {
              key: 'amount',
              type: 'input',
              className: 'col-span-2',
              props: {
                label: THIS._languageService.getTransValue('billing.value'),
                pKeyFilter: 'num',
                required: true,
              },
            },
          ],
        },
        {
          fieldGroupClassName:
            'grid gap-4 md:grid-cols-2 p-6 bg-grey100 rounded-2xl',
          fieldGroup: [
            {
              key: 'tmDate',
              type: 'date',
              className: 'col-span-2',
              defaultValue: toYmd(new Date()),
              props: {
                label: THIS._languageService.getTransValue('timesheet.date'),
                required: true,
              },
            },
            {
              key: 'explanationExplanation',
              type: 'textarea',
              className: 'col-span-2',
              props: {
                label: THIS._languageService.getTransValue(
                  'billing.description',
                ),
                rows: 1,
                required: true,
              },
            },
{
  key: 'holdId',
  type: 'select',
  className: 'col-span-2',
  props: {
    label: THIS._languageService.getTransValue('billing.hold'),
    optionsArr: getOptionsArray(
      THIS.lookupsData?.holds ?? [],
      'id',
      THIS._languageService.languages ? 'nameEn' : 'nameAr'
    ),
  },
  hideExpression: () => !THIS.isEditMode,
}
          ],
        },
      ],
    },
  ];
}
