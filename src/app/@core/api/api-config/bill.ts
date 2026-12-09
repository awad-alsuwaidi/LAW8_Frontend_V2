export const Bill_API = {
  bill: {
    get: 'MatterInvoices/summaries',
    create: 'MatterInvoices/build',
    update: 'Billing/Update',
    getById: 'MatterInvoices',
    cancel: (id: number) => `MatterInvoices/${id}/cancel`,
    pdf: (id: number, templateId: number) =>
      `MatterInvoices/${id}/pdf?billingTemplateId=${templateId}`,
    adjustments: (id: number) => `MatterInvoices/${id}/adjustments`,
    getMatterDetailsById: 'MatterInvoices/InvoiceNoAndClientName',
    printBill: 'Billing/GetBillingPrintReport',
    UnDoBill: 'Billing/UnDoBill',
    ReCreate: 'Billing/PrintInvoice',
  },
  billing: {
    create: 'MatterInvoices/pre-bill',
  },
  billFeesList: {
    get: 'fees',
  },
  billExpensesList: {
    get: 'MatterExpenses',
  },
  billInvoiceNumberCheck: {
    get: 'Billing/BillingInvoiceNumberCheck',
  },
  discount: {
    create: 'Billing/ApplyDiscount',
  },
  trustFunds: {
    getOrNewRandomReceipt: 'Payments/CreateRandomReceipt',
    getMatterTrustBalance: 'TrustRecepitEntry/GetMatterBalance',
    createReceipt: 'TrustRecepitEntry/Create',
    getAllocationCodes: 'trustfunds/receipt/create',
    trustToGeneralTransfer: 'GeneralTransfer/Create',
  },
  matterInvoices: {
    list: 'MatterInvoices',
    unbilled: 'MatterInvoices/unbilled',
    build: 'MatterInvoices/build',
    preBill: 'MatterInvoices/pre-bill',
    cancel: (id: number) => `MatterInvoices/${id}/cancel`,
    pdf: (id: number) => `MatterInvoices/${id}/pdf`,
    adjustments: (id: number) => `MatterInvoices/${id}/adjustments`,
  },
  billingLookups: { get: 'lookups' },

  fees: {
    getList: 'Fees',
    create: 'Fees',
    update: 'Fees',
    getById: 'Fees',
    delete: 'Fees',
  },
};
