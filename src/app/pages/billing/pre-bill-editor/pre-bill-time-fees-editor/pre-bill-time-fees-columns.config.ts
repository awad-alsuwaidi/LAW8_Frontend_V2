export const Bill_Time_Fees_Columns = [
  { field: 'date', header: 'Date', isSort: true, isDate: true },
  { field: 'userInitial', header: 'Initial', isSort: true, tooltipField: 'userName' },
  { field: 'kindLabel', header: 'Type', isSort: true },
  { field: 'taskCodeName', header: 'Task', isSort: true, isCustom: true },
  {
    field: 'hours',
    header: 'Hours',
    isSort: true,
    isHour: true,
    isNumber: true,
    class: 'text-left-important',
  },
  { field: 'rateAmount', header: 'Rate', isSort: true, isNumber: true },
  { field: 'amount', header: 'Amount', isSort: true, class: 'amount-col' },
  { field: 'description', header: 'Explanation' },
  { field: 'holdName', header: 'Hold' },
];
