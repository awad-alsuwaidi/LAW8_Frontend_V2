export const Notifications_Columns = [
  { header: 'Type', field: 'category', isCustom: true, isSort: true },
  { header: 'Activity', field: 'body', isLargeText: true, isSort: true },
  { header: 'By', field: 'actorName', isSort: true },
  {
    header: 'Date & Time',
    field: 'createdAtUtc',
    isDate: true,
    format: 'd MMM y - h:mm a',
    isSort: true,
  },
];