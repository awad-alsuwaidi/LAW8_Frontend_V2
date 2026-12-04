import {
  ChangeDetectorRef,
  Component,
  effect,
  inject,
  input,
  InputSignal,
  OnInit,
  output,
} from '@angular/core';
import { FormlyFieldConfig } from '@ngx-formly/core';
import { combineLatest, finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { findField } from 'src/app/@core/utilities/functions/find-field';
import { getOptionsArray } from 'src/app/@core/utilities/functions/get-options-arr';
import { SharedSkeletonGridComponent } from 'src/app/@shared/components/shared-skeleton-grid/shared-skeleton-grid.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-bills-filter-editor',
  standalone: true,
  imports: [FormlyConfigModule, SharedSkeletonGridComponent],
  templateUrl: './bills-filter-editor.component.html',
  styleUrl: './bills-filter-editor.component.scss',
})
export class BillsFilterEditorComponent
  extends FormBaseClass
  implements OnInit
{
  cdr = inject(ChangeDetectorRef);
  onFilter = output();
  loading: InputSignal<boolean> = input(false);
  isInhouse = environment.brand === 'inhouse';
  allMattersOptions: any[] = [];

  ngOnInit(): void {
    this.initForm();
    this.getLookupsData();
  }

  override getLookupsData(): void {
    this.isLoading = true;

    combineLatest({
      clients: this._apiService.get(API_Config.general.getClients),
      matters: this._apiService.get(API_Config.general.getMatters),
    })
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        }),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const clients = res.clients?.result?.items ?? [];
          const matters = res.matters?.result?.items ?? [];

          this.lookupsData = {
            ...this.lookupsData,
            clients: getOptionsArray(
              clients.map((item: any) => ({
                id: item.id,
                name: `${item.clientCode} - ${item.nameEn || item.nameAr || ''}`,
              })),
              'id',
              'name',
            ),
            matters: getOptionsArray(
              matters.map((item: any) => ({
                id: item.id,
                name: `${item.code} - ${item.descr}`,
              })),
              'id',
              'name',
            ),
          };

          this.allMattersOptions = [...this.lookupsData.matters];

          const clientField = findField(this.formlyFields, 'ClientId');
          const matterField = findField(this.formlyFields, 'MatterId');

          if (clientField?.props) {
            clientField.props['optionsArr'] = this.lookupsData.clients;
          }

          if (matterField?.props) {
            matterField.props['optionsArr'] = this.lookupsData.matters;
          }

          console.log('Client Options:', this.lookupsData.clients);
          console.log('Matter Options:', this.lookupsData.matters);

          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Failed to load clients and matters:', err);
        },
      });
  }

  override initForm(): void {
    this.formlyFields = [
      {
        fieldGroupClassName:
          'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 bg-white p-6 rounded-2xl shadow-md',
        fieldGroup: [
          {
            key: 'FromDate',
            type: 'date',
            defaultValue: new Date().toISOString().split('T')[0],
            className: 'w-full',
            props: {
              label: this._languageService.getTransValue('billing.startDate'),
            },
          },
          {
            key: 'ToDate',
            type: 'date',
            defaultValue: new Date().toISOString().split('T')[0],
            className: 'w-full',
            props: {
              label: this._languageService.getTransValue('billing.endDate'),
            },
          },
          {
            key: 'ClientId',
            type: 'select',
            props: {
              label: this._languageService.getTransValue(
                this.isInhouse ? 'common.entity1' : 'common.client',
              ),
              placeholder: this._languageService.getTransValue(
                this.isInhouse ? 'common.selectEntity' : 'common.selectClient',
              ),
              optionsArr: this.lookupsData?.clients ?? [],
              disabled: false,
              onChange: () => {
                const clientId = this.formlyModel?.ClientId ?? null;

                this.formlyModel.MatterId = null;
                this.getMattersByClientId(clientId);
              },
            },
          },
          {
            key: 'MatterId',
            type: 'select',
            props: {
              label: this._languageService.getTransValue('common.matter'),
              virtualScroll: false,
              placeholder: this._languageService.getTransValue('common.selectmatter'),
              optionsArr: this.lookupsData?.matters ?? [],
              disabled: false,
            },
          },
        ],
        validators: {
          validation: [
            {
              name: 'dateRange',
              options: {
                startDate: 'FromDate',
                endDate: 'ToDate',
                errorPath: 'ToDate',
              },
            },
          ],
        },
      },
      {
        fieldGroupClassName:
          'flex flex-col sm:flex-row gap-4 justify-end mt-4 bg-white p-6 rounded-2xl shadow-md',
        fieldGroup: [
          {
            type: 'button',
            props: {
              label: this._languageService.getTransValue('common.reset'),
              class:
                'bg-white text-grey500 border border-grey500 hover:bg-grey50 !px-8 !py-3 rounded-md w-full sm:w-auto text-sm font-medium transition',
              onClick: () => this.onReset(),
            },
          },
          {
            key: 'LoadBtn',
            type: 'button',
            props: {
              label: this._languageService.getTransValue('common.load'),
              isLoading: false,
              disabled: false,
              class:
                'bg-primary text-white hover:bg-primary-dark !px-8 !py-3 rounded-md w-full sm:w-auto text-sm font-medium transition',
              onClick: () => this.onSubmit(),
            },
          },
        ],
      },
    ];
  }

  effect = effect(() => {
    const btn = findField(this.formlyFields, 'LoadBtn');
    if (btn?.props) {
      btn.props['isLoading'] = this.loading();
      btn.props['disabled'] = this.loading();
    }
  });

getMattersByClientId(clientId: number | null): void {
  const matterField = findField(this.formlyFields, 'MatterId');

  if (!clientId) {
    this.lookupsData.matters = [...this.allMattersOptions];

    if (matterField?.props) {
      matterField.props['optionsArr'] = this.lookupsData.matters;
    }

    this.cdr.detectChanges();
    return;
  }

  this._apiService
    .get(API_Config.general.getMatters, {
      clientId: clientId,
    })
    .pipe(this._unsubscribe.takeUntilDestroy())
    .subscribe({
      next: (res: any) => {
        const matters = res?.result?.items ?? [];

        this.lookupsData.matters = getOptionsArray(
          matters.map((item: any) => ({
            id: item.id,
            name: `${item.code} - ${item.descr}`,
          })),
          'id',
          'name',
        );

        if (matterField?.props) {
          matterField.props['optionsArr'] = this.lookupsData.matters;
        }

        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load matters:', err);
      },
    });
}

  onReset() {
    this.formly.reset();
    this.formlyModel = null;
  }

  override onSubmit(): void {
    this.onFilter.emit(this.formlyModel);
  }
}
