import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { environment } from 'src/environments/environment';

@Injectable({ providedIn: 'root' })
export class BillingApiService {
  private _api = inject(ApiService);
  private _http = inject(HttpClient);
  private base = environment.apiUrl; 

  unbilled(matterId: number, params: Record<string, any>): Observable<any> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v != null),
    );
    return this._api.get(`${API_Config.matterInvoices.unbilled}/${matterId}`, clean);
  }

  invoicePdf(id: number, billingTemplateId?: number): Observable<Blob> {
    let params = new HttpParams();
    if (billingTemplateId) params = params.set('billingTemplateId', billingTemplateId);
    return this._http.get(`${this.base}/${API_Config.matterInvoices.pdf(id)}`, {
      params,
      responseType: 'blob',
    });
  }

  preBillPdf(body: any, lang: 'en' | 'ar' = 'en'): Observable<Blob> {
    return this._http.post(`${this.base}/${API_Config.matterInvoices.preBill}`, body, {
      params: { lang },
      responseType: 'blob',
    });
  }

  openPdf(request$: Observable<Blob>) {
    const w = window.open('', '_blank');
    request$.subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        if (w) w.location.href = url;
        else window.open(url, '_blank');
      },
      error: () => w?.close(),
    });
  }
}