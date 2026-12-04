export const SECURITY_CALENDAR = [
  {
    header: 'common.initial',
    field: 'initial',
    sortable: true,            
  },
  {
    header: 'common.name',
    field: 'name',
    sortable: true,
  },
  {
    header: 'users.titleuser',
    field: 'titleName',
    sortable: true,           
  },
  {
    header: 'matters.view',
    field: 'canView',
    isCheck: true,
    style: { 'min-width': '100px' },
  },
  {
    header: 'matters.update',
    field: 'canEdit',
    isCheck: true,
    style: { 'min-width': '100px' },
  },
  {
    header: 'matters.isPrivate',
    field: 'canSeePrivate',
    isCheck: true,
    style: { 'min-width': '100px' },
  },
];