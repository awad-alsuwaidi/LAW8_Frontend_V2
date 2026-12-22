import {
  Component,
  DestroyRef,
  EventEmitter,
  inject,
  input,
  InputSignal,
  OnInit,
  Output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { debounceTime, Subject } from 'rxjs';
import { FormlyConfigModule } from '../../modules/formly-config/formly-config.module';
import { sharedSearchFormlyConfig } from './shared-search-formly.config';
import { sharedSearchWithBtnFormlyConfig } from './shared-search-withBtn-formly.config';

export const SEARCH_DEBOUNCE_MS = 400;

@Component({
  selector: 'app-shared-search',
  standalone: true,
  imports: [FormlyConfigModule],
  templateUrl: './shared-search.component.html',
  styleUrl: './shared-search.component.scss',
})
export class SharedSearchComponent implements OnInit {
  formlyModel: any;
  formlyFields: any[] = [];
  formly: FormGroup = new FormGroup({});
  searchValue: string = '';
  withBtn: InputSignal<boolean> = input(false);
  debounce: InputSignal<number> = input(SEARCH_DEBOUNCE_MS);
  @Output() searchValueChange: EventEmitter<string> =
    new EventEmitter<string>();

  private _destroyRef = inject(DestroyRef);
  private typed$ = new Subject<string>();
  private lastEmitted: string | null = null;

  ngOnInit(): void {
    this.typed$
      .pipe(debounceTime(this.debounce()), takeUntilDestroyed(this._destroyRef))
      .subscribe((value) => this.emit(value));

    this.initForm();
  }

  onTyped(value: string): void {
    const v = value ?? '';
    this.typed$.next(v);
    if (v === '') this.emit('');
  }

  emitNow(value: string): void {
    this.typed$.next(value ?? '');
    this.lastEmitted = null;
    this.emit(value ?? '');
  }

  private emit(value: string): void {
    if (value === this.lastEmitted) return;
    this.lastEmitted = value;
    this.searchValueChange.emit(value);
  }

  initForm(): void {
    this.formlyFields = this.withBtn()
      ? sharedSearchWithBtnFormlyConfig(this)
      : sharedSearchFormlyConfig(this);
    setTimeout(() => {
      this.formly
        .get('search')
        ?.valueChanges.pipe(takeUntilDestroyed(this._destroyRef))
        .subscribe((value: string) => {
          if (!value) this.onTyped('');
        });
    });
  }
}
