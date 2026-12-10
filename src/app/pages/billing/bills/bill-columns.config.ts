export const Bill_Columns = [
  //   {
  //     header: 'Date',
  //     field: 'date',
  //     isDate: true,
  //   },
  {
    header: 'Matter',
    field: 'matter',
  },
  {
    header: 'Client',
    field: 'client',
  },
  {
    header: 'Invoice',
    field: 'invoice',
  },

  {
    header: 'Billed',
    field: 'billied',
    isNumber: true
  },
  {
    header: 'Paid',
    field: 'paid',
    isNumber: true
  },
  {
    header: 'Balance',
    field: 'balance',
    isNumber: true
  },
];

export const Bill_List_Columns = [
  {
    header: 'AR Date',
    field: 'date',
    isSort: true,
    isDate: true,
    style: { width: '130px' },
  },
  {
    header: 'Invoice',
    field: 'invoice',
    isSort: true,
    style: { width: '140px' },
  },
  {
    header: 'Matter',
    field: 'matter',
    isSort: true,
    style: { width: '160px' },
  },
  {
    header: 'Client',
    field: 'client',
    style: { width: '300px' },
  },
  {
    header: 'Resp Lawyer',
    field: 'lawyer',
    style: { width: '200px' },
  },
  {
    header: 'Fees',
    field: 'fees',
    isMoney1: true,
    isNumber: true,
    style: { width: '120px' },
  },
  {
    header: 'Fees Tax',
    field: 'taxes',
    isMoney1: true,
    isNumber: true,
    style: { width: '120px' },
  },
  {
    header: 'Disbs',
    field: 'disbs',
    isMoney1: true,
    style: { width: '120px' },
  },
  {
    header: 'Disbs Tax',
    field: 'tax',
    isMoney1: true,
    style: { width: '120px' },
  },
  {
    header: 'Billed',
    field: 'billied',
    isMoney1: true,
    style: { width: '120px' },
  },
  {
    header: 'Paid',
    field: 'paid',
    isMoney1: true,
    style: { width: '120px' },
  },
  {
    header: 'Balance',
    field: 'balance',
    isMoney1: true,
    style: { width: '130px' },
  },
];
