import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { SecurityUsersFilterComponent } from './components/security-users-filter/security-users-filter.component';
import { SharedTableComponent } from 'src/app/@shared/components/shared-table/shared-table.component';
import { ActivatedRoute, Router } from '@angular/router';
import { DialogService } from 'primeng/dynamicdialog';
import { UnsubscribeService } from 'src/app/@shared/services/unsubscribe/unsubscribe.service';
import { User_Columns } from './security-users-columns.config';
import { SecurityUsersEditorComponent } from './components/security-users-editor/security-users-editor.component';
import { Users_Security_API } from 'src/app/@core/api/api-config/security/users-security';
import { ApiService } from 'src/app/@core/api/api.service';
import { finalize, Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { SecurityUserDto } from './interface/security-user.interface';
import { PermissionService } from 'src/app/@core/services/permission.service';
import { LanguageService } from 'src/app/@core/services';

@Component({
  selector: 'app-security-users',
  standalone: true,
  imports: [
    TranslateModule,
    SecurityUsersFilterComponent,
    SharedTableComponent,
  ],
  templateUrl: './security-users.component.html',
  styleUrl: './security-users.component.scss',
})
export class SecurityUsersComponent implements OnInit, OnDestroy {
  private _apiService          = inject(ApiService);
  private _unsubscribe         = inject(UnsubscribeService);
  private _dialogService       = inject(DialogService);
  protected _router            = inject(Router);
  protected _route             = inject(ActivatedRoute);
  protected _languageService   = inject(LanguageService);
  _permissionService           = inject(PermissionService);

  protected data: SecurityUserDto[] = [];
  protected columns: any[] = User_Columns;
  protected isLoading = false;
  protected first!: number;

  protected pagination: any = {
    pageNum: 1,
    pagSize: 10,
    sortBy: 'nameEn',
    isDescending: false,
    search: '',
    totalElements: 0,
  };

  private searchSubject = new Subject<string>();

  hasPermission(p: string) { return this._permissionService.hasPermission(p); }

  ngOnInit(): void {
    this.searchSubject
      .pipe(debounceTime(400), distinctUntilChanged())
      .subscribe((term) => {
        this.pagination.search = term;
        this.pagination.pageNum = 1;
        this.getData();
      });

    this.getData();
  }

  getData() {
    const params: any = {
      pageNumber: this.pagination.pageNum,
      pageSize:   this.pagination.pagSize,
      sortBy:     this.pagination.sortBy || 'nameEn',
      isDescending: !!this.pagination.isDescending,
    };
    if (this.pagination.search) params.searchTerm = this.pagination.search;

    this.isLoading = true;
    this._apiService
      .get(Users_Security_API.userssecurity.get, params)
      .pipe(
        finalize(() => (this.isLoading = false)),
        this._unsubscribe.takeUntilDestroy()
      )
      .subscribe({
        next: (res: any) => {
          const ok = res?.success ?? res?.isSuccess;
          if (!ok) return;

          const raw = res?.data ?? res?.result;
          const items: SecurityUserDto[] = Array.isArray(raw)
            ? raw
            : raw?.items ?? [];
          const total = Array.isArray(raw)
            ? raw.length
            : raw?.totalCount ?? 0;

          this.data = items;
          this.pagination.totalElements = total;
          this.pagination = { ...this.pagination };
        },
        error: (err) => console.error('[Users] GET error', err),
      });
  }

  onFilter(e: any) {
    const term = (e?.search ?? '').toString().trim();
    this.searchSubject.next(term);
  }

  onSort(e: any) {
    const field = e?.field ?? e?.sortField;
    if (!field) return;

    const order =
      typeof e?.order === 'number'
        ? e.order
        : typeof e?.sortOrder === 'number'
          ? e.sortOrder
          : 1;

    this.pagination.sortBy       = field;
    this.pagination.isDescending = order === -1;
    this.pagination.pageNum      = 1;
    this.first = 0;

    this.getData();
  }

  onPageChange(e: any) {
    this.pagination.pagSize = Number(e.rows) || 10;
    this.pagination.pageNum =
      Math.floor((e.first || 0) / (Number(e.rows) || 10)) + 1;
    this.first = e?.first;
    this.getData();
  }

  openSecurityUserEditor(rowData: SecurityUserDto) {
    const ref = this._dialogService.open(SecurityUsersEditorComponent, {
      width: '50vw',
      header: this._languageService.getTransValue('security.addGroup'),
      data: { userId: rowData.id },
    });

    ref.onClose.subscribe((result) => {
      if (result) this.getData();
    });
  }

  ngOnDestroy(): void {
    this._unsubscribe.destroy();
    this.searchSubject.complete();
  }
}