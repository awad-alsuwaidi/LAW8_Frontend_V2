import { PermissionService } from 'src/app/@core/services/permission.service';
import {
  Component,
  inject,
  input,
  InputSignal,
  OnDestroy,
  OnInit,
} from '@angular/core';
import {
  GroupMenu,
  SecurityGroupEditorPermissionsComponent,
} from './components/security-group-editor-permissions/security-group-editor-permissions.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { FormBaseClass } from 'src/app/@core/classes/form-base.class';
import { SharedModule } from 'src/app/@shared/shared.module';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { finalize } from 'rxjs';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { MenuItem } from 'primeng/api';
import { API_Config } from 'src/app/@core/api/api-config/api.config';

const ADMIN_ROLE_NAME = 'admin';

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

  permissionsTree: GroupMenu[] = [];
  private _permissionService = inject(PermissionService);
  isSystemRole = false;
  isAdmin = false;
  items: MenuItem[] | undefined;

  treeLoaded = false;

  private originalName: { name: string; nameAr: string | null } | null = null;

  ngOnInit(): void {
    this.items = [
      {
        label: this._languageService.getTransValue('newTranslations.groups'),
        routerLink: '/security/groups',
      },
      {
        label: this._languageService.getTransValue(
          this.groupIdentifier()
            ? 'newTranslations.update'
            : 'newTranslations.add',
        ),
      },
    ];

    this.initForm();
    this.loadTree();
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
    this.treeLoaded = false;
    this._apiService
      .get(API_Config.groupMenus.tree(this.groupIdentifier()))
      .pipe(this._unsubscribe.takeUntilDestroy())
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          const data = res?.data ?? res?.result;
          if (ok === false || !data) {
            this._toastrNotifiService.displayError(this.errorMessage(res));
            return;
          }

          const menus: any[] = Array.isArray(data) ? data : (data.menus ?? []);
          this.permissionsTree = menus.map((m: any) => ({
            id: String(m.id),
            name: m.name,
            selectedCount: m.count,
            modules: (m.modules ?? []).map((mod: any) => ({
              id: String(mod.id),
              name: mod.name,
              roleModulesItems: (mod.roleModulesItems ?? []).map((i: any) => ({
                id: String(i.id),
                name: i.name,
                isSelected: !!i.isSelected,
              })),
            })),
          }));

          if (this.groupIdentifier() && !Array.isArray(data)) {
            this.applyRole({
              name: data.name,
              nameAr: data.foreignName ?? null,
              isSystemRole: data.isSystemRole,
            });
          }
          this.treeLoaded = true;
        },
        error: (err) =>
          this._toastrNotifiService.displayError(this.errorMessage(err?.error)),
      });
  }

  private applyRole(role: {
    name: string;
    nameAr: string | null;
    isSystemRole?: boolean;
  }) {
    this.formlyModel = { name: role.name, nameAr: role.nameAr };
    this.originalName = { name: role.name, nameAr: role.nameAr ?? null };
    this.isAdmin = (role.name ?? '').trim().toLowerCase() === ADMIN_ROLE_NAME;
    this.isSystemRole = !!role.isSystemRole || this.isAdmin;
    this.initForm();
  }

  private selectedItemIds(): string[] {
    return this.permissionsTree.flatMap((menu) =>
      (menu.modules ?? []).flatMap((module) =>
        (module.roleModulesItems ?? [])
          .filter((item) => item.isSelected)
          .map((item) => String(item.id)),
      ),
    );
  }

  override onSubmit(): void {
    if (this.isSubmitted) return;
    if (this.isAdmin) {
      this._toastrNotifiService.displayError(
        this._languageService.getTransValue('newTranslations.adminCannotBeEdited'),
      );
      return;
    }
    if (!this.treeLoaded) {
      this._toastrNotifiService.displayError(
        this._languageService.getTransValue('newTranslations.saveFailed'),
      );
      return;
    }
    if (this.formly.invalid) {
      this.formly.markAllAsTouched();
      return;
    }

    this.isSubmitted = true;

    const names =
      this.isSystemRole && this.originalName
        ? this.originalName
        : {
            name: this.formlyModel.name,
            nameAr: this.formlyModel.nameAr || null,
          };

    const roleId = this.groupIdentifier();
    this._apiService
      .post(API_Config.groupMenus.save, {
        ...(roleId ? { id: roleId } : {}),
        name: names.name,
        foreignName: names.nameAr || null,
        rolesItms: this.selectedItemIds(),
      })
      .pipe(
        finalize(() => (this.isSubmitted = false)),
        this._unsubscribe.takeUntilDestroy(),
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) {
            this._toastrNotifiService.displayError(this.errorMessage(res));
            return;
          }

          this._toastrNotifiService.displaySuccess(
            res?.message ||
              this._languageService.getTransValue('newTranslations.saved'),
          );

          this._permissionService.refreshMe();

          if (roleId) {
            this.loadTree();
            return;
          }

          const created = res?.data ?? res?.result;
          const newId = typeof created === 'string' ? created : created?.id;
          if (newId) {
            this._router.navigate(['/security/groups/update', newId], {
              replaceUrl: true,
            });
          } else {
            this._router.navigate(['/security/groups']);
          }
        },
        error: (err) => {
          this._toastrNotifiService.displayError(this.errorMessage(err?.error));
        },
      });
  }

  private errorMessage(body: any): string {
    const fallback = this._languageService.getTransValue(
      'newTranslations.saveFailed',
    );
    if (!body) return fallback;
    if (typeof body === 'string') return body;

    if (body.message) return body.message;

    const error = body.error;
    if (typeof error === 'string' && error) return error;
    if (error?.message) return error.message;

    const errors = body.errors ?? error?.errors ?? error?.details;
    if (Array.isArray(errors) && errors.length) {
      return errors
        .map((e: any) => (typeof e === 'string' ? e : e?.message))
        .filter(Boolean)
        .join('\n');
    }
    if (errors && typeof errors === 'object') {
      const lines = Object.values(errors).flat().filter(Boolean) as string[];
      if (lines.length) return lines.join('\n');
    }

    return body.title || fallback;
  }

  cancel() {
    this._router.navigate(['/security/groups']);
  }
  goBack() {
    this._router.navigate(['/security/groups']);
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
  }
}
