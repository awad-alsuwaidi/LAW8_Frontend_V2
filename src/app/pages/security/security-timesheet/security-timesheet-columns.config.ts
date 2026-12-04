export const SECURITY_TIMESHEET = [
  { header: 'common.initial', field: 'initial', sortable: true },
  { header: 'common.name', field: 'name', sortable: true },
  { header: 'users.titleuser', field: 'titleName', sortable: true },
  {
    header: 'matters.view',
    field: 'canView',
    isCheck: true,
    style: { 'min-width': '100px' },
  },
  {
    header: 'common.add',
    field: 'canAdd',
    isCheck: true,
    style: { 'min-width': '100px' },
  },
];
