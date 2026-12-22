import {
  Component,
  effect,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccordionModule } from 'primeng/accordion';
import { CheckboxModule } from 'primeng/checkbox';
import { TriStateCheckboxModule } from 'primeng/tristatecheckbox';
import { SharedSearchComponent } from 'src/app/@shared/components/shared-search/shared-search.component';
import { ScrollPanelModule } from 'primeng/scrollpanel';
import { TranslateModule } from '@ngx-translate/core';

export interface GroupItem {
  id: string;
  name: string;
  isSelected: boolean;
}
export interface GroupModule {
  id: string;
  name: string;
  roleModulesItems: GroupItem[];
}
export interface GroupMenu {
  id: string;
  name: string;
  modules?: GroupModule[];
  selectedCount?: number;
}


@Component({
  selector: 'app-security-group-editor-permissions',
  standalone: true,
  imports: [
    AccordionModule,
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
  menus = input<GroupMenu[]>([]);
  isReadonly = input<boolean>(false);
  menuOpen = output<GroupMenu>();

  searchText = '';
  current = signal<GroupMenu | null>(null);
  openTabs = signal<number[]>([]);

  constructor() {
    effect(
      () => {
        const menus = this.menus();
        const currentId = untracked(() => this.current()?.id);
        const next = menus.find((m) => m.id === currentId) ?? menus[0];
        if (next) this.selectMenu(next);
        else this.current.set(null);
      },
      { allowSignalWrites: true },
    );
  }

  get filteredMenus(): GroupMenu[] {
    const q = this.searchText.toLowerCase().trim();
    return q
      ? this.menus().filter((m) => (m.name ?? '').toLowerCase().includes(q))
      : this.menus();
  }

  selectMenu(menu: GroupMenu) {
    this.current.set(menu);
    if (!menu.modules) {
      this.openTabs.set([]);
      this.menuOpen.emit(menu);
      return;
    }
    this.openTabs.set(
      menu.modules.flatMap((m, i) =>
        m.roleModulesItems.some((x) => x.isSelected) ? [i] : [],
      ),
    );
  }

  selectedCount(menu: GroupMenu): number | null {
    if (!menu.modules) {
      return typeof menu.selectedCount === 'number' ? menu.selectedCount : null;
    }
    return menu.modules.reduce(
      (sum, m) => sum + m.roleModulesItems.filter((x) => x.isSelected).length,
      0,
    );
  }

  moduleState(module: GroupModule): boolean | null {
    const on = module.roleModulesItems.filter((x) => x.isSelected).length;
    return on === 0 ? null : on === module.roleModulesItems.length;
  }

  toggleModule(module: GroupModule) {
    if (this.isReadonly()) return;
    const value = this.moduleState(module) !== true;
    module.roleModulesItems.forEach((x) => (x.isSelected = value));
  }
}
