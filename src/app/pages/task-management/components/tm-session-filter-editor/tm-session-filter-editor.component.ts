import { Component, DestroyRef, inject, input, OnInit, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, Subject } from 'rxjs';
import { FormGroup } from '@angular/forms';
import { FormlyFieldConfig } from '@ngx-formly/core';
import { FormlyConfigModule } from 'src/app/@shared/modules/formly-config/formly-config.module';
import { TmSessionFilterAdditionalEditorComponent } from './components/tm-session-filter-additional-editor/tm-session-filter-additional-editor.component';
import { DialogService } from 'primeng/dynamicdialog';
import { LanguageService } from 'src/app/@core/services';

@Component({
  selector: 'app-tm-session-filter-editor',
  standalone: true,
  imports: [FormlyConfigModule],
  templateUrl: './tm-session-filter-editor.component.html',
  styleUrl: './tm-session-filter-editor.component.scss',
})
export class TmSessionFilterEditorComponent implements OnInit {
  _dialogService = inject(DialogService);
  _languageService = inject(LanguageService);

  onFilter = output();
  filter = input();
  formly: FormGroup = new FormGroup({});
  formlyModel: any;
  formlyFields: FormlyFieldConfig[] = [];
  additionalFilterValues: any;
  private _destroyRef = inject(DestroyRef);
  private typed$ = new Subject<string>();
  debounceMs = input(150);
  private lastSearch: string | null = null;

  ngOnInit(): void {
    this.typed$
      .pipe(debounceTime(this.debounceMs()), takeUntilDestroyed(this._destroyRef))
      .subscribe((value) => this.emitSearch(value));
    this.initForm();
  }

  initForm() {
    this.formlyFields = [
      {
        fieldGroupClassName: 'flex justify-between',
        fieldGroup: [
          {
            type: 'input',
            key: 'search',
            props: {
              placeholder: this._languageService.getTransValue('common.search'),
              icon: 'icon-search text-grey400',
              input: (e: any) => {
                const value = e?.target?.value ?? '';
                this.typed$.next(value);
                if (value === '') this.emitSearch('');
              },
            },
          },
          {
            type: 'button',
            props: {
              label: this._languageService.getTransValue('common.filter'),
              icon: 'icon-sort !text-xl !leading-4 mt-1',
              class:
                '!p-2 border border-grey200 !text-textSecondary !text-sm !font-medium flex',
              onClick: () => {
                const ref = this._dialogService.open(
                  TmSessionFilterAdditionalEditorComponent,
                  {
                    header: this._languageService.getTransValue(
                      'common.advancedFilter'
                    ),
                    width: '45vw',
                    data: { formlyModel: this.filter() },
                  }
                );
                ref.onClose.subscribe({
                  next: (res) => {
                    if (res) {
                      this.lastSearch = this.formly.value?.search ?? '';
                      this.formlyModel = { ...this.formly.value, ...res };
                      this.onFilter.emit(this.formlyModel);
                    }
                  },
                });
              },
            },
          },
        ],
      },
    ];
  }

  private emitSearch(value: string) {
    if (value === this.lastSearch) return;
    this.lastSearch = value;
    const applied = (this.filter() as any) ?? {};
    this.formlyModel = { ...applied, ...this.formly.value, search: value };
    this.onFilter.emit(this.formlyModel);
  }
}
