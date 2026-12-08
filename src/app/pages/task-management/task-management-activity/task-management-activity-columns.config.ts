export const Activity_Columns = [
  {
    header: 'matters.code',
    field: 'id',
  },
  {
    header: 'search.matterNumber',
    field: 'matterCode',
    isSort: true,
  },
  {
    header: 'matters.activityType',
    field: 'activityTypeName',
    isSort: true,
  },
  {
    header: 'matters.description',
    field: 'description',
    isLargeText: true,
    isSort: true,
    class: 'w-56',
  },
  {
    header: 'matters.user',
    field: 'createdByName',
    isSort: true,
  },
  {
    header: 'matters.date',
    field: 'startDate',
    format: 'yyyy-MM-dd - h:mm a',
    isDate: true,
    isSort: true,
  },
  {
    header: 'matters.status',
    field: 'activityStatusId',
    statusLabel: 'activityStatusName',
    isStatus: true,
  },
];
