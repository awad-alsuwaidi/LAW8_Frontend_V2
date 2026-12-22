import { Routes } from '@angular/router';
import { permissionGuard } from '@core/guards/permission.guard';

export const TIMESHEET_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./timesheet.component').then((c) => c.TimesheetComponent),
    canActivate: [permissionGuard],
    data: { permission: 'View_Timesheet' },
  },{
    path: 'add',
    loadComponent: () =>
      import(
        './timesheet-editor/components/timesheet-editor/timesheet-editor.component'
      ).then((c) => c.TimesheetEditorComponent),
    canActivate: [permissionGuard],
    data: { permission: 'Add_Timesheet' },
  },
];
