import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from "@angular/common/http";
import { Injector, inject } from "@angular/core";
import { EMPTY, Observable, catchError, finalize, tap, throwError } from "rxjs";
import { HandleErrorService } from "../services/handle-error-service";
import { LoadingService } from "../services/loading.service";
import { PermissionService } from "../services/permission.service";
import { Auth_API } from "../api/api-config/auth";

const ME_REFRESH_COOLDOWN_MS = 10_000;
let lastMeRefreshOn403 = 0;

function refreshPermissionsOn403(injector: Injector, req: HttpRequest<any>): void {
  if (req.url.endsWith(`/${Auth_API.auth.me}`) || req.url === Auth_API.auth.me) return;
  const now = Date.now();
  if (now - lastMeRefreshOn403 < ME_REFRESH_COOLDOWN_MS) return;
  lastMeRefreshOn403 = now;
  injector.get(PermissionService).refreshMe();
}

export const HttpErrorInterceptor: HttpInterceptorFn = (
  req: HttpRequest<any>,
  next: HttpHandlerFn
): Observable<HttpEvent<any>> => {
  const _handleErrorService = inject(HandleErrorService);
  const _loading = inject(LoadingService);
  const _injector = inject(Injector);


 _loading.show();

  return next(req).pipe(
    tap({
      next: (event: HttpEvent<any>) => {
        if (event instanceof HttpResponse) {
          _handleErrorService.handleError(event); 
        }
      },
      error: (error: HttpErrorResponse) => {
      },
    }),
    catchError((error: HttpErrorResponse) => {
      if (error?.status === 403) refreshPermissionsOn403(_injector, req);
      _handleErrorService.handleError(error);
    return throwError(() => error);
   }),
    finalize(() => {
       _loading.hide();
    })
  );
};