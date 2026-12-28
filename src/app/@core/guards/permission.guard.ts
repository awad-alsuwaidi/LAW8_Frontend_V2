import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { LanguageService, ToastrNotifiService } from '@core/services';
import { PermissionService } from '@core/services/permission.service';
import { PermissionAction } from '@core/models/permission.interface';


export type PermissionData =
  | string
  | {
      routeName?: string;
      action?: PermissionAction;
      anyOf?: Array<{ routeName: string; action?: PermissionAction }>;
      allOf?: Array<{ routeName: string; action?: PermissionAction }>;
    };

function getRequiredPermission(
  route: ActivatedRouteSnapshot
): PermissionData | null {
  let r: ActivatedRouteSnapshot | null = route;
  while (r) {
    const p = r.data?.['permission'];
    if (p) return p as PermissionData;
    r = r.parent;
  }
  return null;
}

function checkPermission(
  perm: PermissionData | null,
  permissionService: PermissionService
): boolean {
  if (!perm) return true; 

  if (typeof perm === 'string') {
    return permissionService.hasPermission(perm);
  }

  if (perm.anyOf?.length) {
    return perm.anyOf.some((c) =>
      permissionService.hasPermission(c.routeName, c.action ?? 'canRead')
    );
  }
  if (perm.allOf?.length) {
    return perm.allOf.every((c) =>
      permissionService.hasPermission(c.routeName, c.action ?? 'canRead')
    );
  }

  if (perm.routeName) {
    return permissionService.hasPermission(
      perm.routeName,
      perm.action ?? 'canRead'
    );
  }

  return true;
}

export const permissionGuard: CanActivateFn = (
  next: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
) => {
  const _router = inject(Router);
  const _permissionService = inject(PermissionService);
  const _toastrNotifiService = inject(ToastrNotifiService);
  const _languageService = inject(LanguageService);

  const requiredPermission = getRequiredPermission(next);

  const allowed = checkPermission(requiredPermission, _permissionService);

  if (!allowed) {
    _toastrNotifiService.displayError(
      _languageService.getTransValue('matters.dontHavePermission')
    );

    return _router.parseUrl('/dashboard');
  }

  return true;
};