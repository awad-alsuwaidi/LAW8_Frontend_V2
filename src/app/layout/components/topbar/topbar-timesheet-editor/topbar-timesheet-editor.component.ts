import { Component, Input, OnInit, inject } from '@angular/core';
import { combineLatest, finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { SharedModule } from 'src/app/@shared/shared.module';
import { topbarTimesheetEditorFormlyConfig } from './topbar-timesheet-editor-formly.config';
import { SharedSkeletonGridComponent } from 'src/app/@shared/components/shared-skeleton-grid/shared-skeleton-grid.component';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { timeStringToSeconds } from 'src/app/@core/utilities/functions/time-string-to-seconds';
import { AuthService } from 'src/app/@core/services';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { environment } from 'src/environments/environment';
import { TimesheetEditorTimerComponent } from 'src/app/pages/timesheet/timesheet-editor/components/timesheet-editor-timer/timesheet-editor-timer.component';

@Component({
  selector: 'app-topbar-timesheet-editor',
  standalone: true,
  imports: [
    FormlyConfigModule,
    SharedButtonComponent,
    SharedModule,
    SharedSkeletonGridComponent,
    TimesheetEditorTimerComponent,
  ],
  templateUrl: './topbar-timesheet-editor.component.html',
  styleUrl: './topbar-timesheet-editor.component.scss',
})
export class TopbarTimesheetEditorComponent
  extends FormBaseClass
  implements OnInit
{
  _authService = inject(AuthService);
  isInhouse = environment.brand === 'inhouse';

  ngOnInit(): void {
    this.getLookupsData();
  }

  override getLookupsData(): void {
    this.isLoading = true;

    combineLatest({
      mattersRes: this._apiService.get('/Matters', {
        pageNumber: 1,
        pageSize: 200,
        searchTerm: '',
        isActive: true,
      }),
      lookupsRes: this._apiService.get(API_Config.general.getBatchLookups, {
        'types[0]': 'users',
        'types[1]': 'taskCodes',
      }),
    })
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const mattersList = res.mattersRes?.result?.items || [];
          const usersList = res.lookupsRes?.result?.users || [];
          const taskCodesList = res.lookupsRes?.result?.taskCodes || [];

          this.lookupsData = {
            matters: mattersList.map((m: any) => ({
              id: m.id,
              name: `${m.matterCode} | ${m.descr || ''}`,
              mtrNo: m.matterCode,
              clientName: m.clientName,
            })),
            users: usersList.map((u: any) => ({
              id: u.userId || u.id, 
              name: u.nameEn || u.nameAr || u.name,
              initial: u.initial || '',
            })),
            tasks: taskCodesList.map((t: any) => ({
              id: t.id,
              name: t.nameEn || t.nameAr || t.name,
            })),
          };

          this.initForm();
        },
      });
  }

  initForm(): void {
    this.formlyFields = topbarTimesheetEditorFormlyConfig(this);
    this.setFormData();
  }

  setFormData() {
    if (this._dynamicDialogConfig?.data?.formValue) {
      this.formlyModel = { ...this._dynamicDialogConfig.data.formValue };
      if (this.formlyModel.matterId) {
        this.getMatterData(this.formlyModel.matterId);
      }
    }
  }

  getMatterData(matterId: number) {
    if (!matterId) return;

    const selectedMatter = this.lookupsData?.matters?.find(
      (m: any) => m.id === matterId,
    );

    const userId = this.formlyModel?.law_LawerId;

    // 1. تحديث اسم العميل والـ mtrNo فوراً
    this.formlyModel = {
      ...this.formlyModel,
      mtrNo: selectedMatter?.mtrNo || '',
      clientName: selectedMatter?.clientName || '',
    };

    if (!userId) return;

    // 2. جلب الـ Rate الجديد من الـ API
    const params = {
      matterId: matterId,
      userId: userId,
    };

    this._apiService
      .get('/MatterTimesheet/rate-suggestion', params)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          if (res?.isSuccess && res.result) {
            this.formlyModel = {
              ...this.formlyModel,
              rate: +res.result.amount || 0,
              rateId: res.result.rateId, // ✅ ضيف السطر ده
              law_TaskCodeId: res.result.taskCodeId || null,
            };
            this.setAmountValue();
          }
        },
      });
  }

  override _dynamicDialogConfig = inject(DynamicDialogConfig);
  override _dynamicDialogRef = inject(DynamicDialogRef);

  get isEdit(): boolean {
    return !!this._dynamicDialogConfig.data?.isEdit;
  }

  setAmountValue() {
    const hours = +this.formlyModel.hours || 0;
    const rate = +this.formlyModel.rate || 0;
    const taskCodeId = +this.formlyModel.law_TaskCodeId;

    const amount = taskCodeId === 2 || taskCodeId === 3 ? 0 : hours * rate;

    this.formlyModel = {
      ...this.formlyModel,
      amount: amount.toFixed(2),
    };
  }

  onStartTimer() {
    this.formlyModel.isTimerRunning = true;
  }

  onStopTimer(value: any) {
    this.formlyModel = {
      ...this.formlyModel,
      tsTimmer: value?.tsTimmer,
      hours: value?.hours,
      isTimerRunning: false,
    };
    this.setAmountValue();
  }

  filterOptions: any = { orderByDirection: 'ASC' };

   onSubmit(): void {
    if (this.formly.invalid) {
      this.formly.markAllAsTouched();
      return;
    }

    this.isSubmitted = true;
    let formattedDate = '';
    if (this.formlyModel.tmDate) {
      const d = new Date(this.formlyModel.tmDate);
      formattedDate = d.toISOString().split('T')[0];
    }

    let timerSeconds = null;
    if (this.formlyModel.tsTimmer) {
      timerSeconds = timeStringToSeconds(this.formlyModel.tsTimmer);
    }

    const item = {
      matterId: this.formlyModel.matterId,
      clientName: this.formlyModel.clientName || "",
      userId: this.formlyModel.law_LawerId, 
      taskCodeId: this.formlyModel.law_TaskCodeId,
      date: formattedDate,
      hours: +this.formlyModel.hours || 0,
      description: this.formlyModel.explanationExplanation || "",
      notes: this.formlyModel.notes || "",
      hold: this.formlyModel.holdId || 1,
      
      // ✅ الحقول دي هي اللي كانت ناقصة
      rateId: this.formlyModel.rateId || null, 
      rateAmount: +this.formlyModel.rate || 0, // بنبعت الريت الجديد
      amount: +this.formlyModel.amount || 0,   // بنبعت الامونت الجديد
      timerSeconds: timerSeconds,
    };

    const payload = {
      items: [item],
      submit: true
    };

    this._apiService
      .post(API_Config.timesheet.batch, payload) 
      .pipe(
        finalize(() => (this.isSubmitted = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: ApiRes) => {
          if (res.isSuccess) {
            this._toastrNotifiService.displaySuccess(res.message);
            this._dynamicDialogRef.close(true);
          }
        },
        error: (err) => {
          this._toastrNotifiService.displayError(err?.error?.message || 'Error');
          this.isSubmitted = false;
        }
      });
  }
}
