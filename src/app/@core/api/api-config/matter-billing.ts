export const Matters_Billing_API = {
  matterBilling: {
    getById: 'MatterBilling',
    update: 'MatterBilling',
    claim: (matterId: number | string) => `Matters/${matterId}/claim`,
    rateExceptions: (matterId: number | string) =>
      `MatterBilling/${matterId}/rate-exceptions`,
    rateException: (matterId: number | string, id: number | string) =>
      `MatterBilling/${matterId}/rate-exceptions/${id}`,
      base: 'MatterBilling',               
  },
};