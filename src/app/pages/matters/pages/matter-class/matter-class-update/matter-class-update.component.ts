import { Component, OnInit } from '@angular/core';
import { finalize } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { ApiRes } from 'src/app/@core/models/apiRes-model';
import { matterClassFieldsConfig } from './matter-class-fomrly.config';
import { SharedModule } from 'src/app/@shared/shared.module';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';

@Component({
  selector: 'app-matter-class-update',
  standalone: true,
  imports: [SharedModule, FormlyConfigModule, SharedButtonComponent],
  templateUrl: './matter-class-update.component.html',
  styleUrl: './matter-class-update.component.scss'
})
export class MatterClassUpdateComponent extends FormBaseClass implements OnInit {
  matterIdentifier: any;
  rowData: any;

  ngOnInit(): void {
    this.initForm()
  }

  override initForm(): void {
    this.formlyFields = matterClassFieldsConfig(this)
    this.setFormData()
  }

  setFormData() {
    this.rowData = this._dynamicDialogConfig.data.rowData;
    this.formlyModel = { ...this.rowData }
    this.matterIdentifier = this._dynamicDialogConfig.data.matterIdentifier;
  }

  reset() {
    this.formlyModel = {};
  }

  override onSubmit(): void {
    if (this.formly.invalid) return;
    this.isLoading = true;

    if (this._router.url.includes('add')) {
      this._dynamicDialogRef.close(this.formlyModel);
      return;
    }

    const payload = {
      matterId: this.matterIdentifier,
      // The row's own id is the assignment; the class is matterClassCategoryId.
      matterClassCategoryId: this.rowData.matterClassCategoryId ?? this.rowData.id,
      description: this.formlyModel.description
    };
    const url = `${API_Config.matterClass.update}/${this.rowData.id}`;

    this._apiService
      .put(url, payload)
      .pipe(
        finalize(() => this.isLoading = false),
        this._unsubscribe.takeUntilDestroy()
      )
      .subscribe({
        next: (res: ApiRes) => {
          if (res && res.isSuccess) {
            this._toastrNotifiService.displaySuccess(res?.message);
            this._dynamicDialogRef.close(true);
          } else {
            this._toastrNotifiService.displayError(res?.message);
          }
        },
        error: (err: any) => {
          this._toastrNotifiService.displayError(err?.error?.message);
        },
      });
  }
}