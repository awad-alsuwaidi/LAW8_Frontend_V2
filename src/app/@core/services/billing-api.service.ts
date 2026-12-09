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

  /** Shows a PDF blob in a window opened beforehand (opening it after the request would be popup-blocked). */
  showPdf(blob: Blob, targetWindow: Window | null) {
    const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
    if (targetWindow) targetWindow.location.href = url;
    else window.open(url, '_blank');
  }

  /** Invoice id from the POST MatterInvoices/build result (ApiService puts `data` in `result`). */
  builtInvoiceId(res: any): number | null {
    const data = res?.result ?? res?.data;
    if (typeof data === 'number') return data;
    const id = data?.id ?? data?.invoiceId ?? data?.matterInvoiceId;
    return id ? Number(id) : null;
  }

  /** Error text from an HttpErrorResponse, also when the body is a Blob (PDF requests). */
  async errorMessage(err: any, fallback = 'Something went wrong'): Promise<string> {
    let body = err?.error;
    if (body instanceof Blob) {
      try {
        body = JSON.parse(await body.text());
      } catch {
        body = null;
      }
    }
    if (body?.errors && typeof body.errors === 'object') {
      return Object.values(body.errors).flat().join('\n');
    }
    const inner = typeof body?.error === 'string' ? body.error : body?.error?.message;
    return body?.message || inner || body?.title || fallback;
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