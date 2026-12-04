import {
  Component,
  inject,
  input,
  InputSignal,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { SecurityGroupEditorPermissionsComponent } from './components/security-group-editor-permissions/security-group-editor-permissions.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { SharedModule } from 'src/app/@shared/shared.module';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { finalize } from 'rxjs';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { MenuItem } from 'primeng/api';

@Component({
  selector: 'app-security-groups-editor',
  standalone: true,
  imports: [
    SecurityGroupEditorPermissionsComponent,
    SharedModule,
    FormlyConfigModule,
    SharedButtonComponent,
    BreadcrumbModule,
  ],
  templateUrl: './security-groups-editor.component.html',
  styleUrl: './security-groups-editor.component.scss',
})
export class SecurityGroupsEditorComponent
  extends FormBaseClass
  implements OnInit, OnDestroy
{
  groupIdentifier: InputSignal<string | undefined> = input<
    string | undefined
  >();

  permissionsTree: any[] = [];
  isSystemRole = false;
  items: MenuItem[] | undefined;

  ngOnInit(): void {
    this.items = [
      {
        label: this._languageService.getTransValue('Groups'),
        routerLink: '/security/groups',
      },
      {
        label: this._languageService.getTransValue(
          this.groupIdentifier() ? 'Update' : 'Add'
        ),
      },
    ];

    this.initForm();
    this.loadTree();
    if (this.groupIdentifier()) this.loadRole();
  }

  override initForm(): void {
    this.formlyFields = [
      {
        fieldGroupClassName: 'grid md:grid-cols-3 gap-4',
        fieldGroup: [
          {
            key: 'name',
            type: 'input',
            props: {
              label: this._languageService.getTransValue('lookups.groupName'),
              required: true,
              disabled: this.isSystemRole,
            },
          },
          {
            key: 'nameAr',
            type: 'input',
            props: {
              label: this._languageService.getTransValue('clients.foreignName'),
              disabled: this.isSystemRole,
            },
          },
        ],
      },
    ];
  }

  private loadTree() {
    const roleId = this.groupIdentifier();
    const url = roleId
      ? `tenant/permissions/tree?roleId=${roleId}`
      : `tenant/permissions/tree`;

    this._apiService
      .get(url)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          const tree = res?.data ?? res?.result ?? [];
          this.permissionsTree = Array.isArray(tree)
            ? tree
            : tree?.dataList ?? [];
        },
        error: (err) => console.error('[Editor] tree error', err),
      });
  }

  private loadRole() {
    this._apiService
      .get(`tenant/roles/${this.groupIdentifier()}`)
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          const role = res?.data ?? res?.result;
          if (!role) return;

          this.formlyModel = { name: role.name, nameAr: role.nameAr };
          this.isSystemRole = !!role.isSystemRole;
          this.initForm();
        },
        error: (err) => console.error('[Editor] role error', err),
      });
  }

  private buildPermissionsPayload() {
    const out: any[] = [];
    for (const section of this.permissionsTree || []) {
      for (const perm of section.permissions || []) {
        const anyOn =
          perm.canRead ||
          perm.canUpdate ||
          perm.canDelete ||
          perm.canSearch ||
          perm.canPrint ||
          perm.canExport;
        if (!anyOn) continue;

        out.push({
          permissionId: perm.permissionId,
          canRead: !!perm.canRead,
          canUpdate: !!perm.canUpdate,
          canDelete: !!perm.canDelete,
          canSearch: !!perm.canSearch,
          canPrint: !!perm.canPrint,
          canExport: !!perm.canExport,
        });
      }
    }
    return out;
  }

  override onSubmit(): void {
    if (this.formly.invalid) {
      this.formly.markAllAsTouched();
      return;
    }
    if (this.isSystemRole) {
      this._toastrNotifiService.displayError(
        'Admin is a system role; it cannot be edited.'
      );
      return;
    }

    this.isSubmitted = true;

    const payload: any = {
      name: this.formlyModel.name,
      nameAr: this.formlyModel.nameAr || null,
      permissions: this.buildPermissionsPayload(),
    };

    const roleId = this.groupIdentifier();
    const request$ = roleId
      ? this._apiService.put(`tenant/roles/${roleId}`, payload)
      : this._apiService.post('tenant/roles', payload);

    request$
      .pipe(
        finalize(() => (this.isSubmitted = false)),
        this._unsubscribe.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          this._toastrNotifiService.displaySuccess(res?.message || 'Saved.');
          this._router.navigate(['/security/groups']);
        },
        error: (err) => {
          const msg = err?.error?.message || 'Save failed';
          this._toastrNotifiService.displayError(msg);
        },
      });
  }

  cancel() { this._router.navigate(['/security/groups']); }
  goBack()  { this._router.navigate(['/security/groups']); }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}