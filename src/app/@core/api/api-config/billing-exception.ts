export const Matters_BillingException_API = {
  matterBillingException: {
    get: (matterId: number | string) =>
      `MatterBilling/${matterId}/rate-exceptions`,
    update: 'Law_MatterV2/Law_Matter_BillingExceptionUpdate',
    create: 'Law_MatterV2/Law_Matter_BillingExceptionCreate',
    getById: 'Law_MatterV2/Law_MatterAddress/GetById',
    delete: 'Law_MatterV2/Law_Matter_BillingExceptionDeleteById',
  },
};
