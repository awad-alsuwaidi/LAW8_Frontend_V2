const T = 'common.receivePaymentTable';

export const recievePaymentInvoicesColumns = [
  { key: 'date', header: `${T}.date` },
  { key: 'invoiceNumber', header: `${T}.invoice` },
  { key: 'matter', header: `${T}.matter` },
  { key: 'totalFees', header: `${T}.fees` },
  { key: 'taxes', header: `${T}.feesTax` },
  { key: 'disb', header: `${T}.disb` },
  { key: 'taxe', header: `${T}.disbTax` },
  { key: 'grandTotal', header: `${T}.total` },
  { key: 'paid', header: `${T}.paid` },
  { key: 'remain', header: `${T}.remaining` },
  { key: 'payment', header: `${T}.payment` },
];
