export interface MenuItem {
  separator?: boolean;
  selected?: boolean;
  active?: boolean;
  items: Array<SubMenuItem>;
  permission?: string;
  permissions?: string[];
}
export interface SubMenuItem {
  label: string;
  route?: string;
  icon?: string;
  image?: string;
  module?: string;
  permission?: string;
  expanded?: boolean;
  children?: SubMenuItem[];
  activeMatchers?: RegExp[];
  active?: boolean;
  action?: 'open-doc8' | 'open-link8';
}
