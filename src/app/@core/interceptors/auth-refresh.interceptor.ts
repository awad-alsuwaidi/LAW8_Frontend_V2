
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import {
  BehaviorSubject,
  catchError,
  filter,
  switchMap,
  take,
  throwError,
} from 'rxjs';
import { AuthService } from '../services/auth.service';
import { Auth_API } from '../api/api-config/auth';

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

export const AuthRefreshInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);

  const isAuthEndpoint = req.url.includes('/auth/');
  const isRefreshEndpoint = req.url.includes(
    Auth_API.auth.refreshToken
  );

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || isAuthEndpoint || isRefreshEndpoint) {
        return throwError(() => err);
      }

      const refreshToken = auth.getRefreshToken();

      if (!auth.hasToken() || !refreshToken) {
        return throwError(() => err);
      }

      if (!isRefreshing) {
        isRefreshing = true;
        refreshTokenSubject.next(null);

        return auth.refreshToken().pipe(
          switchMap((res: any) => {
            const body = res?.data ?? res?.result ?? res;

            const newToken =
              body?.accessToken ?? body?.token ?? body?.access_token;

            const newRefresh =
              body?.refreshToken ?? body?.refresh_token;

            if (!newToken) {
              throw new Error('Refresh response does not contain access token');
            }

            auth.setTokens(newToken, newRefresh);

            isRefreshing = false;
            refreshTokenSubject.next(newToken);

            return next(
              req.clone({
                setHeaders: {
                  Authorization: `Bearer ${newToken}`,
                },
              })
            );
          }),
          catchError((refreshErr) => {
            isRefreshing = false;
            refreshTokenSubject.next(null);
            auth.logout();

            return throwError(() => refreshErr);
          })
        );
      }

      return refreshTokenSubject.pipe(
        filter((token): token is string => token !== null),
        take(1),
        switchMap((token) =>
          next(
            req.clone({
              setHeaders: {
                Authorization: `Bearer ${token}`,
              },
            })
          )
        )
      );
    })
  );
};
