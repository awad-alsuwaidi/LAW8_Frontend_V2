export const Bill_API = {
  bill: {
    get: 'MatterInvoices',
    create: 'Billing/Create',
    update: 'Billing/Update',
    getById: 'MatterInvoices',
    cancel: (id: number) => `MatterInvoices/${id}/cancel`, 
    pdf: (id: number, templateId: number) =>
      `MatterInvoices/${id}/pdf?billingTemplateId=${templateId}`, 
    adjustments: (id: number) => `MatterInvoices/${id}/adjustments`,
    getMatterDetailsById: 'MatterDetailsById',
    printBill: 'Billing/GetBillingPrintReport',
    UnDoBill: 'Billing/UnDoBill',
    ReCreate: 'Billing/PrintInvoice',
  },
  billing: {
    create: 'PreBilling/Create',
  },
  billFeesList: {
    get: 'Billing/GetMatterFeesList',
  },
  billExpensesList: {
    get: 'Billing/GetMatterExpensesList',
  },
  billInvoiceNumberCheck: {
    get: 'Billing/BillingInvoiceNumberCheck',
  },
  discount: {
    create: 'Billing/ApplyDiscount',
  },
  trustFunds: {
    // getOrNewRandomReceipt: '/trustfunds/receipt/getOrNewRandomReceipt',
    getOrNewRandomReceipt: 'Payments/CreateRandomReceipt',
    getMatterTrustBalance: 'TrustRecepitEntry/GetMatterBalance',
    createReceipt: 'TrustRecepitEntry/Create',
    getAllocationCodes: 'trustfunds/receipt/create',
    trustToGeneralTransfer: 'GeneralTransfer/Create',
  },
  ////////////////////v2//////////////////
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
