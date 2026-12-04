import { Component, input, InputSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { TriStateCheckboxModule } from 'primeng/tristatecheckbox';
import { SharedSearchComponent } from 'src/app/@shared/components/shared-search/shared-search.component';
import { ScrollPanelModule } from 'primeng/scrollpanel';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-security-group-editor-permissions',
  standalone: true,
  imports: [
    CheckboxModule,
    FormsModule,
    TriStateCheckboxModule,
    SharedSearchComponent,
    ScrollPanelModule,
    TranslateModule,
  ],
  templateUrl: './security-group-editor-permissions.component.html',
  styleUrl: './security-group-editor-permissions.component.scss',
})
export class SecurityGroupEditorPermissionsComponent {
  permissionSections: InputSignal<any[]> = input<any[]>([]);
  isReadonly = input<boolean>(false);

  searchText = '';
  selectedKey: string | null = null;

  get filteredSections(): any[] {
    const q = (this.searchText || '').toLowerCase().trim();
    const list = this.permissionSections() || [];
    if (!q) return list;
    return list.filter(
      (s) =>
        (s.nameEn || '').toLowerCase().includes(q) ||
        (s.nameAr || '').toLowerCase().includes(q)
    );
  }

  get currentSection(): any {
    const list = this.filteredSections;
    if (!list.length) return null;
    if (this.selectedKey) {
      const found = list.find((s) => s.key === this.selectedKey);
      if (found) return found;
    }
    return list[0];
  }

  get sectionState(): boolean | null {
    const perms = this.currentSection?.permissions || [];
    if (!perms.length) return null;
    const allTrue = perms.every((p: any) => this.rowAllTrue(p));
    const allFalse = perms.every((p: any) => this.rowAllFalse(p));
    return allTrue ? true : allFalse ? false : null;
  }

  selectSection(key: string) {
    this.selectedKey = key;
  }

  onSearchChange(term: string) {
    this.searchText = term;
  }

  private get lang(): string {
    return document.documentElement.dir === 'rtl' ? 'ar' : 'en';
  }

  displayName(obj: any): string {
    if (!obj) return '';
    return this.lang === 'ar'
      ? obj.nameAr || obj.nameEn || ''
      : obj.nameEn || obj.nameAr || '';
  }

  toggleSectionAll(value: boolean) {
    if (this.isReadonly()) return;
    const section = this.currentSection;
    if (!section) return;

    for (const p of section.permissions || []) {
      p.canRead = value;
      p.canUpdate = value;
      p.canDelete = value;
      p.canSearch = value;
      p.canPrint = value;
      p.canExport = value;
    }
  }

  private rowAllTrue(p: any): boolean {
    return !!(
      p.canRead &&
      p.canUpdate &&
      p.canDelete &&
      p.canSearch &&
      p.canPrint &&
      p.canExport
    );
  }

  private rowAllFalse(p: any): boolean {
    return !(
      p.canRead ||
      p.canUpdate ||
      p.canDelete ||
      p.canSearch ||
      p.canPrint ||
      p.canExport
    );
  }
}