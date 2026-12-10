export const Quick_Bill_Time_Fees_Columns = [
  {
    field: 'date',
    header: 'Date',
    isSort: true,
    isDate: true,
  },
  {
    field: 'userInitial',
    header: 'Initial',
    isSort: true,
    tooltipField: 'userName',
  },
  {
    field: 'expenseTypeName',
    header: 'Type',
    isSort: true,
  },
  {
    field: 'description',
    header: 'Description',
  },
  {
    field: 'amountInBase',
    isNumber: true,
    header: 'Amount',
    isSort: true,
    format: 'number',
    class: 'amount-col',
  },
  {
    field: 'currency',
    header: 'Currency',
  },
  {
    field: 'holdName',
    header: 'Hold',
  },
];
