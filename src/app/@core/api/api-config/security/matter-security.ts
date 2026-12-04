export const Matter_Security_API = {
  userSecurity: (userId: string) => `MatterSecurity/users/${userId}`,

  saveClients: (userId: string) => `MatterSecurity/users/${userId}/clients`,
  saveLawyers: (userId: string) =>
    `MatterSecurity/users/${userId}/responsible-lawyers`,
  saveJurisdictions: (userId: string) =>
    `MatterSecurity/users/${userId}/jurisdictions`,
  saveInclude: (userId: string) => `MatterSecurity/users/${userId}/include`,
  saveExclude: (userId: string) => `MatterSecurity/users/${userId}/exclude`,
  saveSeeAll: (userId: string) => `MatterSecurity/users/${userId}/see-all`,

  clientsAndJurisdictions: 'lookups?types=clients,jurisdictions',
  mattersLookup: 'lookups/matters',
  excludeCandidates: (userId: string) =>
    `MatterSecurity/users/${userId}/exclude-candidates`,
  usersLookup: 'users/lookup',
};
