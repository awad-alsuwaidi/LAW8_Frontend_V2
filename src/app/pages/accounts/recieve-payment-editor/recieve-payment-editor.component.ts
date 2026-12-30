import { Component, inject, OnInit } from '@angular/core';
import { PermissionService } from 'src/app/@core/services/permission.service';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { SharedSkeletonGridComponent } from 'src/app/@shared/components/shared-skeleton-grid/shared-skeleton-grid.component';
import { SkeletonModule } from 'primeng/skeleton';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { recievePaymentMainEditorFields } from './recieve-payment-editor-main-formly.config';
import { recievePaymentReferenceEditorFields } from './recieve-payment-editor-reference-formly.config';
import { recievePaymentSummaryEditorFields } from './recieve-payment-summary-formly.config';
import {
  catchError,
  combineLatest,
  defaultIfEmpty,
  finalize,
  of,
  tap,
} from 'rxjs';
import { FormlyFieldConfig } from '@ngx-formly/core';
import { findField } from 'src/app/@core/utilities/functions/find-field';
import { getOptionsArray } from 'src/app/@core/utilities/functions/get-options-arr';
import { environment } from 'src/environments/environment';
import {
  extractPayload,
  isApiSuccess,
} from '../../profile/interface/profile.mapper';

@Component({
  selector: 'app-recieve-payment-editor',
  standalone: true,
  imports: [
    SharedModule,
    FormlyConfigModule,
    SharedButtonComponent,
    SharedSkeletonGridComponent,
    SkeletonModule,
  ],
  templateUrl: './recieve-payment-editor.component.html',
  styleUrl: './recieve-payment-editor.component.scss',
})
export class RecievePaymentEditorComponent
  extends FormBaseClass
  implements OnInit
{
  [x: string]: any;
  sumPaymentsExceedAmount: boolean = false;
  isInhouse = environment.brand === 'inhouse';
  isLoadingInvoices = false;
  _permissionService = inject(PermissionService);
  isForbidden = false;

  get canSubmit(): boolean {
    return (
      !this.isForbidden &&
      this._permissionService.hasPermission('Add_ReceivePayment')
    );
  }
  mattersOptions: any[] = [];
  clientsOptions: any[] = [];
  invoiceNumbersOptions: any[] = [];
  isLoadingInvoiceNumbers = false;

  ngOnInit(): void {
    this.getLookupsData();
  }

  override getLookupsData(): void {
    this.isLoading = true;

    const safe = (name: string, obs$: any) =>
      obs$.pipe(
        tap((r: any) => console.log(`RAW ${name}`, r)),
        catchError((err) => {
          console.error(`${name} failed`, err);
          return of(null);
        }),
        defaultIfEmpty(null),
      );

    combineLatest({
      lookups: safe(
        'lookups',
        this._apiService.get(API_Config.general.getBatchLookups, {
          'types[0]': 'bankaccounttypes',
          'types[1]': 'paymentmethods',
        }),
      ),
      matters: safe(
        'matters',
        this._apiService.get(API_Config.general.getMatterCodes),
      ),
      clients: safe(
        'clients',
        this._apiService.get(API_Config.general.getClients),
      ),
      invoiceNumbers: safe(
        'invoiceNumbers',
        this._apiService.get(API_Config.general.getInvoiceNumbers, {
          pageNum: 1,
          pagSize: 500,
        }),
      ),
    })
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: ({ lookups, matters, clients, invoiceNumbers }: any) => {
          if (isApiSuccess(lookups)) {
            this.lookupsData = extractPayload(lookups);
          }

          const matterItems = matters?.isSuccess
            ? (matters.result?.items ?? [])
            : [];
          this.mattersOptions = getOptionsArray(
            matterItems.map((m: any) => ({
              ...m,
              displayName: `${m.code} 
            | ${m.descr}`,
            })),
            'id',
            'displayName',
          );

          const clientItems = clients?.isSuccess
            ? (clients.result?.items ?? [])
            : [];
          this.clientsOptions = getOptionsArray(
            clientItems.map((c: any) => ({
              ...c,
              displayName: c.nameEn || c.nameAr || c.clientCode,
            })),
            'id',
            'displayName',
          );

          if (invoiceNumbers?.success) {
            const items: any[] = invoiceNumbers?.data?.items ?? [];
            this.invoiceNumbersOptions = items.map((it: any) => ({
              label:
                it.invoiceNumber ??
                it.number ??
                it.invoiceNo ??
                it.code ??
                it.name ??
                String(it),
              value:
                it.invoiceNumber ??
                it.number ??
                it.invoiceNo ??
                it.code ??
                it.id ??
                it,
            }));
            console.log('INVOICE NUMBERS OPTIONS:', this.invoiceNumbersOptions);
          }

          this.initForm();
        },
        error: (e) => console.error('combineLatest error', e),
      });
  }

  override initForm(): void {
    this.formlyFields = [
      ...recievePaymentMainEditorFields(this),
      ...recievePaymentReferenceEditorFields(this),
      ...recievePaymentSummaryEditorFields(this),
    ];
  }

  getMatters() {
    this._apiService
      .get(API_Config.general.getMatterCodes)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe((res: any) => {
        if (!res?.success) return;
        const mapped = (res.data?.items ?? []).map((m: any) => ({
          ...m,
          displayName: `${m.code} | ${m.descr}`,
        }));
        this.mattersOptions = getOptionsArray(mapped, 'id', 'displayName');
        console.log('matters', this.mattersOptions);
      });
  }

  getClients() {
    this._apiService
      .get(API_Config.general.getClients)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe((res: any) => {
        if (!res?.success) return;
        const mapped = (res.data?.items ?? []).map((c: any) => ({
          ...c,
          displayName: c.nameEn || c.nameAr || c.clientCode,
        }));
        this.clientsOptions = getOptionsArray(mapped, 'id', 'displayName');
        console.log('clients', this.clientsOptions);
      });
  }

  getInvoiceNumbers(): void {
    this.isLoadingInvoiceNumbers = true;

    this._apiService
      .get(API_Config.general.getInvoiceNumbers, {
        pageNum: 1,
        pagSize: 500,
      })
      .pipe(
        finalize(() => (this.isLoadingInvoiceNumbers = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          console.log('INVOICE NUMBERS RAW:', res);

          if (!res?.success) return;

          const items: any[] = res?.data?.items ?? [];

          this.invoiceNumbersOptions = items.map((it: any) => ({
            label:
              it.invoiceNumber ??
              it.number ??
              it.invoiceNo ??
              it.code ??
              it.name ??
              String(it),
            value:
              it.invoiceNumber ??
              it.number ??
              it.invoiceNo ??
              it.code ??
              it.id ??
              it,
          }));

          const field = findField(this.formlyFields, 'invoiceId');
          if (field?.props) {
            field.props['optionsArr'] = this.invoiceNumbersOptions;
          }

          console.log('INVOICE NUMBERS OPTIONS:', this.invoiceNumbersOptions);
        },
        error: (err) => {
          console.error('INVOICE NUMBERS ERROR:', err);
        },
      });
  }

  private setLoadingInvoices(value: boolean): void {
    this.isLoadingInvoices = value;
    this.formlyModel = { ...this.formlyModel };
  }

  getInvoiceList() {
    const extractId = (v: any): number | string | undefined => {
      if (v === null || v === undefined) return undefined;
      if (typeof v === 'number' || typeof v === 'string') return v;
      if (typeof v.value === 'number' || typeof v.value === 'string')
        return v.value;
      if (v.value?.id !== undefined) return v.value.id;
      if (v.id !== undefined) return v.id;
      return undefined;
    };

    const params: any = {
      clientId: extractId(this.formlyModel?.clientId),
      matterId: extractId(this.formlyModel?.matterId),
      currency: this.formlyModel?.currency,
      search: extractId(this.formlyModel?.invoiceId),
    };

    Object.keys(params).forEach((k) => {
      if (params[k] === null || params[k] === undefined || params[k] === '') {
        delete params[k];
      }
    });

    if (!params.clientId && !params.matterId && !params.search) {
      this._toastrNotifiService.displayError(
        'Pick a client, a matter or an invoice number.',
      );
      return;
    }

    this.setLoadingInvoices(true);

    this._apiService
      .get(API_Config.recievePayment.getOpenInvoices, params)
      .pipe(
        finalize(() => this.setLoadingInvoices(false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          if (!res?.isSuccess) {
            const msg =
              (Array.isArray(res?.error) ? res.error[0] : res?.error) ||
              res?.message ||
              'Failed to load invoices';
            this._toastrNotifiService.displayError(msg);
            return;
          }

          const items = Array.isArray(res.result)
            ? res.result
            : (res.result?.items ?? []);

          if (!items.length) {
            this.formlyModel = {
              ...this.formlyModel,
              invoicesDetails: [],
            };
            this._toastrNotifiService.displayError?.('No invoices found.');
            return;
          }

          const invoicesData = items.map((invoice: any) => ({
            ...invoice,
            id: invoice.invoiceId ?? invoice.id,
            date: invoice.invoiceDate
              ? String(invoice.invoiceDate).split('T')[0]
              : '',
            invoiceNumber: invoice.invoiceNumber ?? '',
            matter: invoice.matterCode ?? '',
            totalFees: Number(invoice.fees ?? 0),
            taxes: Number(invoice.feesTax ?? 0),
            disb: Number(invoice.expenses ?? 0),
            taxe: Number(invoice.expensesTax ?? 0),
            grandTotal: Number(invoice.total ?? 0),
            paid: Number(invoice.paidAmount ?? 0),
            remain: Number(invoice.balance ?? 0),
          }));

          this.formlyModel = {
            ...this.formlyModel,
            invoicesDetails: invoicesData,
          };
        },
        error: (err: any) => {
          if (err?.error?.success === true || err?.success === true) {
            const body = err.error || err;
            const items = Array.isArray(body.data)
              ? body.data
              : (body.data?.items ?? []);

            this.formlyModel = {
              ...this.formlyModel,
              invoicesDetails: [],
            };
            this._toastrNotifiService.displayError?.('No invoices found.');
            return;
          }

          const msg =
            err?.error?.message ||
            err?.error?.error?.[0] ||
            err?.message ||
            'Something went wrong';
          this._toastrNotifiService.displayError(msg);
        },
      });
  }

  checkMoreThanAmount() {
    console.log('this.checkMoreThanAmount');
    const totalPayment =
      this.formlyModel?.invoicesDetails?.reduce(
        (acc: any, curr: any) => acc + +curr.payment,
        0,
      ) || 0;
    const totalAllocated = this.formlyModel.amount - totalPayment;
    if (totalAllocated < 0) {
      this.sumPaymentsExceedAmount = true;
      this._toastrNotifiService.displayError(
        'Total payment should not be more than Amount',
      );
      return;
    } else {
      this.sumPaymentsExceedAmount = false;
      this.formlyModel.totalAllocated = totalPayment || 0;
      this.formlyModel.unAllocated = totalAllocated || 0;
      this.formlyModel = { ...this.formlyModel };
    }
  }

  checkMoreThanUnallocated(value: any) {
    return +value > +this.formlyModel.unAllocated;
  }
  calcUnallocated() {
    const totalPayment =
      this.formlyModel?.invoicesDetails?.reduce(
        (acc: any, curr: any) => acc + +curr.payment,
        0,
      ) || 0;

    const transferOrRemaining =
      this.formlyModel.transferToTrust ||
      this.formlyModel.sendRefundToClient ||
      0;

    const totalAllocated = totalPayment + Number(transferOrRemaining);
    const unAllocated = (this.formlyModel.amount ?? 0) - totalAllocated;

    this.formlyModel.totalAllocated = totalAllocated;
    this.formlyModel.unAllocated = unAllocated;
    this.formly.patchValue({
      totalAllocated: totalAllocated,
      unAllocated: unAllocated,
    });
  }

  private getErrorMessage(body: any): string {
    if (typeof body === 'string' && body.trim()) return body;
    if (body?.message) return body.message;
    if (Array.isArray(body?.error) && body.error.length) return body.error.join('\n');
    if (typeof body?.error === 'string') return body.error;
    if (body?.errors) return Object.values(body.errors).flat().join('\n');
    if (body?.title) return body.title;
    return 'Failed to record payment';
  }

  override onSubmit(): void {
    if (this.isSubmitted) return;
    if (!this.canSubmit) {
      this._toastrNotifiService.displayError(this.noPermissionMessage());
      return;
    }

    this.calcUnallocated();

    if (this.formly.invalid || this.sumPaymentsExceedAmount) {
      this.formly.markAllAsTouched();
      return;
    }
    if (this.formlyModel.unAllocated !== 0) {
      this._toastrNotifiService.displayError(
        `Unallocated amount must be zero "0": ${this.formlyModel.unAllocated}`,
      );
      return;
    }

    this.isSubmitted = true;
    const m = this.formlyModel;

    const lines = (m.invoicesDetails ?? [])
      .map((obj: any) => ({
        invoiceId: Number(obj.id ?? obj.invoiceId),
        amount: Number(obj.payment ?? 0),
      }))
      .filter((l: any) => l.invoiceId && l.amount > 0);

    const payload = {
      direction: 1, 
      amount: Number(m.amount ?? 0),
      currency: m.currency ?? 'AED',
      paymentDate: m.date,
      paymentMethodId: m.paymentMethodId,
      bankAccountId: m.accId?.id ?? m.accId,
      clientId: m.clientId?.id ?? m.clientId,
      matterId: m.matterId?.id ?? m.matterId,
      referenceNumber: m.clientCheckNo ?? m.receipt,
      payerName: m.fromName,
      payerBank: m.originalBank,
      lines,
      allocateOldestFirst: false,
      transferToTrust: Number(m.transferToTrust ?? 0),
      refundToClient: Number(m.sendRefundToClient ?? 0),
    };

    this._apiService
      .post(API_Config.recievePayment.receive, payload)
      .pipe(
        finalize(() => (this.isSubmitted = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: ApiRes) => {
          if (res.isSuccess) {
            this._toastrNotifiService.displaySuccess(res.message);
          } else {
            this._toastrNotifiService.displayError(this.getErrorMessage(res));
          }
        },
        error: (err: any) => {
          if (err?.status === 403) {
            this.isForbidden = true;
            this._toastrNotifiService.displayError(this.noPermissionMessage());
            return;
          }
          this._toastrNotifiService.displayError(
            this.getErrorMessage(err?.error ?? err),
          );
        },
      });
  }

  private noPermissionMessage(): string {
    return this._languageService.getTransValue(
      'common.noPermissionReceivePayment',
    );
  }
}
