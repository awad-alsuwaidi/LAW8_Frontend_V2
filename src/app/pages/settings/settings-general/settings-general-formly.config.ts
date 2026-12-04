import { FormlyFieldConfig } from '@ngx-formly/core';
import { SettingsGeneralComponent } from './settings-general.component';

export function settingsGeneralFormlyConfig(
  THIS: SettingsGeneralComponent,
): FormlyFieldConfig[] {
  return [
    {
      fieldGroupClassName: 'grid md:grid-cols-3 gap-4',
      fieldGroup: [
        {
          type: 'switch',
          key: 'enabled',
          defaultValue: false,
          className: 'col-span-3',
          props: {
            label: THIS._languageService.getTransValue(
              'setting.sapAccountinginformation',
            ),
          },
        },
        {
          className: 'col-span-2',
          fieldGroupClassName: 'grid md:grid-cols-2 gap-4',
          fieldGroup: [
            {
              type: 'input',
              key: 'serviceLayerUrl',
              props: {
                label:
                  THIS._languageService.getTransValue('setting.serverName'),
                // placeholder: 'https://sap:50000/b1s/v1',
                // required: true,
              },
            },
            {
              type: 'input',
              key: 'companyDb',
              props: {
                label: THIS._languageService.getTransValue(
                  'setting.databaseName',
                ),
                // required: true,
              },
            },
          ],
          expressions: { hide: '!model.enabled' },
        },
        {
          className: 'col-span-2',
          fieldGroupClassName: 'grid md:grid-cols-2 gap-4',
          fieldGroup: [
            {
              type: 'input',
              key: 'userName',
              props: {
                label: THIS._languageService.getTransValue('common.username'),
                // required: true,
              },
            },
            {
              type: 'input',
              key: 'password',
              props: {
                type: 'password',
                label: THIS.hasPassword
                  ? THIS._languageService.getTransValue('common.password') +
                    ' (leave blank to keep)'
                  : THIS._languageService.getTransValue('common.password'),
                // required: !THIS.hasPassword,
              },
            },
          ],
          expressions: { hide: '!model.enabled' },
        },
        // {
        //   className: 'col-span-2',
        //   fieldGroupClassName: 'grid md:grid-cols-2 gap-4',
        //   fieldGroup: [
        //     {
        //       type: 'input',
        //       key: 'clientSeries',
        //       props: {
        //         label: THIS._languageService.getTransValue('setting.clientSeries'),
        //         type: 'number',
        //       },
        //     },
        //     {
        //       type: 'switch',
        //       key: 'allowInvalidCertificate',
        //       props: {
        //         label: THIS._languageService.getTransValue('setting.allowInvalidCertificate'),
        //       },
        //     },
        //   ],
        //   expressions: { hide: '!model.enabled' },
        // },
      ],
    },
  ];
}
