import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { FieldType, FieldTypeConfig } from '@ngx-formly/core';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-formly-inline-upload-field',
  templateUrl: './formly-inline-upload-field.component.html',
  styleUrl: './formly-inline-upload-field.component.scss',
})
export class FormlyInlineUploadFieldComponent
  extends FieldType<FieldTypeConfig>
  implements OnInit, OnDestroy
{
  _cdRef = inject(ChangeDetectorRef);
  fileUrl: string | null = null;
  isDeleted = false; 
  @ViewChild('uploadFile') uploadFile!: ElementRef;

  ngOnInit(): void {
    this.syncPreview();
  }

  ngDoCheck(): void {
    this.syncPreview();
  }

  private syncPreview(): void {
    const val = this.formControl.value;

    if (this.isDeleted) {
      if (this.fileUrl) {
        if (this.fileUrl.startsWith('blob:')) URL.revokeObjectURL(this.fileUrl);
        this.fileUrl = null;
        this._cdRef.detectChanges();
      }
      return;
    }

    if (val instanceof File || val instanceof Blob) {
      if (!this.fileUrl || !this.fileUrl.startsWith('blob:')) {
        if (this.fileUrl?.startsWith('blob:')) URL.revokeObjectURL(this.fileUrl);
        this.fileUrl = URL.createObjectURL(val);
        this._cdRef.detectChanges();
      }
      return;
    }

    if (typeof val === 'string' && val) {
      const resolved = this.resolveUrl(val);
      if (this.fileUrl !== resolved) {
        this.fileUrl = resolved;
        this._cdRef.detectChanges();
      }
      return;
    }

    const previewUrl = this.props['previewUrl'];
    if (!val && previewUrl) {
      const resolved = this.resolveUrl(previewUrl);
      if (this.fileUrl !== resolved) {
        this.fileUrl = resolved;
        this._cdRef.detectChanges();
      }
    } else if (!val && !previewUrl) {
      if (this.fileUrl) {
        if (this.fileUrl.startsWith('blob:')) URL.revokeObjectURL(this.fileUrl);
        this.fileUrl = null;
        this._cdRef.detectChanges();
      }
    }
  }

  private resolveUrl(path: string): string {
    if (!path) return '';
    if (
      path.startsWith('http://') ||
      path.startsWith('https://') ||
      path.startsWith('data:') ||
      path.startsWith('blob:')
    ) {
      return path;
    }
    const base = environment.baseUrl.replace(/\/$/, '');
    return `${base}${path.startsWith('/') ? '' : '/'}${path}`;
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.isDeleted = false;

    if (this.fileUrl?.startsWith('blob:')) URL.revokeObjectURL(this.fileUrl);
    this.fileUrl = URL.createObjectURL(file);

    if (this.props['returnType'] === 'file') {
      this.formControl.setValue(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        this.formControl.setValue(reader.result);
        this._cdRef.detectChanges();
      };
      reader.readAsDataURL(file);
    }

    this.props['onChange']?.(file);
    this.formControl.markAsDirty();
    this.formControl.markAsTouched();
    this._cdRef.detectChanges();
  }

  reset(): void {
    this.isDeleted = true;

    if (this.fileUrl?.startsWith('blob:')) URL.revokeObjectURL(this.fileUrl);
    this.fileUrl = null;

    if (this.uploadFile?.nativeElement) {
      this.uploadFile.nativeElement.value = null;
    }
    
    this.formControl.setValue(null);
    
    if (this.field?.model) {
      this.field.model['logoFilePath'] = null;
    }
    
    this.props['onChange']?.(null);
    this.formControl.markAsDirty();
    this.formControl.markAsTouched();
    this._cdRef.detectChanges();
  }

  ngOnDestroy(): void {
    if (this.fileUrl?.startsWith('blob:')) URL.revokeObjectURL(this.fileUrl);
  }
}