import { FormlyFieldConfig } from '@ngx-formly/core';
import { ExpensesEditorComponent } from './expenses-editor.component';

function currentUser(THIS: ExpensesEditorComponent): { id: string; name: string } | null {
  const token: any = THIS._authService.getDecodedToken() ?? {};
  const profile: any = THIS._authService.getUserProfile() ?? {};
  const id = token.Id ?? token.id ?? token.sub ?? profile.id;
  if (!id) return null;
  const name = profile.nameEn || token.NameEn || token.UserName || profile.userName || "";
  return { id: String(id), name };
}

const sameId = (a: any, b: any) =>
  a != null && b != null && String(a).toLowerCase() === String(b).toLowerCase();

function lawyerOptions(THIS: ExpensesEditorComponent): { value: any; label: string }[] {
  const options = (THIS.lookupsData?.lawyers ?? []).map((item: any) => ({
    value: item.userId,
    label: item.nameEn,
  }));
  const me = currentUser(THIS);
  if (me && !options.some((o: any) => sameId(o.value, me.id))) {
    options.unshift({ value: me.id, label: me.name || me.id });
  }
  return options;
}

function currentLawyerId(THIS: ExpensesEditorComponent): any {
  const me = currentUser(THIS);
  if (!me) return null;
  return lawyerOptions(THIS).find((o) => sameId(o.value, me.id))?.value ?? me.id;
}

export function expensesEditorFormlyFields(
  THIS: ExpensesEditorComponent,
): FormlyFieldConfig[] {
  return [
    {
      fieldGroupClassName:
        'grid gap-4 md:grid-cols-2 bg-surfaceLevel2 rounded-2xl my-4 p-6',
      fieldGroup: [
        {
          className: 'col-span-2',
          template: `<h5 class="mb-4 text-grey500 text-lg font-bold">
                        ${THIS._languageService.getTransValue('Main')}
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
                label: THIS._languageService.getTransValue('billing.matter'),
                required: true,
                virtualScroll: true,
                optionsArr: (THIS.lookupsData?.matters ?? []).map(
                  (item: any) => ({
                    value: item.id,
                    label: `${item.code} | ${item.descr}`,
                  }),
                ),
                onChange: (e: any) => {
                  const matterControl = THIS.formly?.get('matter');
                  if (matterControl) {
                    matterControl.setValue(e?.originalEvent?.target?.innerText);
                  }
                },
              },
            },
            {
              key: 'matter',
            },
            {
              key: 'check_Receipt',
              type: 'input',
              className: 'col-4',
              props: {
                label: THIS._languageService.getTransValue('billing.check'),
              },
            },
            {
              key: 'typeId',
              type: 'select',
              className: 'col-6',
              props: {
                required: true,
                label: THIS._languageService.getTransValue('billing.type'),
                optionsArr: (THIS.lookupsData?.types ?? []).map(
                  (item: any) => ({
                    value: item.id,
                    label: item.nameEn,
                  }),
                ),
                onChange: (e: any) => {
                  const typeControl = THIS.formly?.get('type');
                  if (typeControl) {
                    typeControl.setValue(e?.originalEvent?.target?.innerText);
                  }
                },
              },
            },
            {
              key: 'type',
            },
          ],
        },

        {
          fieldGroupClassName:
            'grid gap-4 md:grid-cols-2 p-6 bg-grey100 rounded-2xl',
          fieldGroup: [
            {
              key: 'quantity',
              type: 'input',
              className: 'col-3',
              props: {
                label: THIS._languageService.getTransValue('billing.quantity'),
                pKeyFilter: 'int',
                keyup: () => {
                  THIS.calcAmount();
                },
              },
            },
            {
              key: 'price',
              type: 'input',
              className: 'col-3',
              props: {
                label: THIS._languageService.getTransValue('billing.price'),
                pKeyFilter: 'int',
                keyup: () => {
                  THIS.calcAmount();
                },
              },
            },
            {
              key: 'amount',
              type: 'input',
              className: 'col-span-2',
              props: {
                label: THIS._languageService.getTransValue('billing.amount'),
                pKeyFilter: 'int',
              },
            },
          ],
        },
      ],
    },

    {
      fieldGroupClassName:
        'grid gap-4 md:grid-cols-3 bg-white rounded-2xl my-4 p-6',
      fieldGroup: [
        {
          className: 'col-span-3',
          template: `<h5 class="mb-4 text-grey500 text-lg font-bold">
                        ${THIS._languageService.getTransValue('Details')}
                    </h5>`,
        },
        {
          key: 'date',
          type: 'date',
          className: 'col-3',
          props: {
            label: THIS._languageService.getTransValue('billing.date'),
          },
          defaultValue: new Date().toISOString().split('T')[0],
        },
        {
          key: 'paidToReceivedFrom',
          type: 'input',
          className: 'col-span-2',
          props: {
            label: THIS._languageService.getTransValue('billing.paidTo'),
          },
        },
        {
          key: 'lawyerId',
          type: 'select',
          defaultValue: currentLawyerId(THIS),
          props: {
            label: THIS._languageService.getTransValue('billing.lawyer'),
            optionsArr: lawyerOptions(THIS),
            onChange: (e: any) => {
              const lawyerNameControl = THIS.formly?.get('lawyerName');
              if (lawyerNameControl) {
                lawyerNameControl.setValue(e?.originalEvent?.target?.innerText);
              }
            },
          },
        },
        {
          key: 'lawyerName',
        },
        {
          key: 'explanation',
          type: 'textarea',
          className: 'col-span-2',
          props: {
            label: THIS._languageService.getTransValue('billing.explanation'),
            rows: 1,
          },
        },
        {
          key: 'holdId',
          type: 'select',
          className: 'col-4',
          defaultValue: 1,
          props: {
            showFilter: false,
            label: THIS._languageService.getTransValue('billing.hold'),
            optionsArr: (THIS.lookupsData?.holds ?? []).map((item: any) => ({
              value: item.id,
              label: item.nameEn,
            })),
            onChange: (e: any) => {
              const holdControl = THIS.formly?.get('hold');
              if (holdControl) {
                holdControl.setValue(e?.originalEvent?.target?.innerText);
              }
            },
          },
        },
        {
          key: 'hold',
        },
      ],
    },
  ];
}
