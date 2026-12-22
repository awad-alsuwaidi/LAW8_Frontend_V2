import {
  trigger,
  state,
  style,
  transition,
  animate,
} from '@angular/animations';
import { LocationStrategy } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { FormlyFieldConfig } from '@ngx-formly/core';
import { catchError, debounceTime, of, Subject, switchMap } from 'rxjs';
import { SEARCH_DEBOUNCE_MS } from 'src/app/@shared/components/shared-search/shared-search.component';
import { API_Config } from 'src/app/@core/api/api-config/api.config';
import { ApiService } from 'src/app/@core/api/api.service';
import { SharedButtonComponent } from 'src/app/@shared/components/shared-button/shared-button.component';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { HighlightPipe } from 'src/app/@shared/pipes/highlight.pipe';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { SharedModule } from 'src/app/@shared/shared.module';

@Component({
  selector: 'app-advanced-search',
  standalone: true,
  imports: [
    FormlyConfigModule,
    SharedModule,
    HighlightPipe,
    SharedButtonComponent,
    RouterModule,
  ],
  providers: [HighlightPipe],
  templateUrl: './app-advanced-search.component.html',
  styleUrl: './app-advanced-search.component.scss',
  animations: [
    trigger('openClose', [
      state(
        'open',
        style({
          opacity: 1,
          transform: 'translateY(0)',
          visibility: 'visible',
        }),
      ),
      state(
        'closed',
        style({
          opacity: 0,
          transform: 'translateY(-20px)',
          visibility: 'hidden',
        }),
      ),
      transition('open => closed', [animate('0.2s')]),
      transition('closed => open', [animate('0.2s')]),
    ]),
  ],
})
export class AppAdvancedSearchComponent implements OnInit {
  _unsubscribe = inject(UnsubscribeService);
  _router = inject(Router);
  
  formly: FormGroup = new FormGroup({});
  formlyFields: FormlyFieldConfig[] = [];
  formlyModel: any = {};
  isOpen = false;
  loading = false;
  searchValue = '';
searchResult: {
  code: string;
  name: string;
  desc: string;
  category: string;
  id: number;
  matterId?: number;
  clientId?: number;
}[] = [];
  private locationStrategy = inject(LocationStrategy);
  private _apiService = inject(ApiService);
  private router = inject(Router);
  ngOnInit(): void {
    this.initForm();
    this.listenToSearch();
  }

  openInNewTab() {
    const url = `${window.location.origin}/#/advanced-search`;
    window.open(url, '_blank');
  }

  initForm(): void {
    this.formlyFields = [
      {
        type: 'input',
        key: 'search',
        className: 'relative text-grey400 border-grey200 search-input',
        props: {
          class: 'transition-all duration-200 ease-in-out z-20',
          placeholder: 'topBar.search',
          icon: 'icon-search',
          withClear: true,
          attributes: {
            autocomplete: 'off',
          },
          input: (e: any) => {
            this.searchValue = e.target.value;
            this.onSearch(e);
          },
          focus: () => {
            this.isOpen = true;
          },
          blur: () => {
            this.isOpen = false;
          },
        },
      },
    ];
  }


  private query$ = new Subject<string>();
  private _destroyRef = inject(DestroyRef);

  onSearch(event: any): void {
    const input = ((event.target as HTMLInputElement)?.value ?? '').trim();
    if (input.length < 2) {
      this.searchResult = [];
      this.isOpen = false;
      this.loading = false;
    } else {
      this.isOpen = true;
      this.loading = true;
    }
    this.query$.next(input);
  }

  private listenToSearch(): void {
    this.query$
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        switchMap((q) =>
          q.length < 2
            ? of(null)
            : this._apiService
                .get(API_Config.search.quickSearch, { q, lang: 'en' })
                .pipe(catchError(() => of({ __error: true }))),
        ),
        takeUntilDestroyed(this._destroyRef),
      )
      .subscribe((res: any) => {
        if (res === null) return;
        if (res?.__error) {
          this.searchResult = [];
          this.loading = false;
          return;
        }
        const responseData = res?.result ?? res?.data ?? res;
        const groups = responseData?.groups ?? [];
        this.searchResult = groups.flatMap((group: any) =>
          (group.items ?? []).map((item: any) => ({
            code: item.matterCode ?? String(item.id),
            name: item.title ?? '',
            desc: item.snippet ?? '',
            category: item.kind ?? group.kind,
            id: item.id,
            matterId: item.matterId,
            clientId: item.clientId,
          })),
        );
        this.loading = false;
      });
  }

selectItem(item: any): void {
  let targetRoute: any[] = [];

  switch (item.category) {
    case 'Matter':
      targetRoute = ['/matters', item.id];
      break;

    case 'Client':
      targetRoute = ['/clients/view', item.id];
      break;

    default:
      if (item.matterId) {
        targetRoute = ['/matters', item.matterId];
      } else if (item.clientId) {
        targetRoute = ['/clients/view', item.clientId];
      }
      break;
  }

  if (!targetRoute.length) return;

  this._router.navigate(targetRoute);
  this.isOpen = false;
}

}
