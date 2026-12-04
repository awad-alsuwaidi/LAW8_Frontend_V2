export const Users_Security_API = {
  userssecurity: {
    get: 'tenant/users',
    getById: (id: string) => `tenant/users/${id}`,
    create: 'tenant/users',
    update: (id: string) => `tenant/users/${id}`,
    editTimeSheetDate: 'tenant/users/timesheet-date',
    toggleActive: (id: string) => `tenant/users/${id}/toggle-active`,
    toggleLock: (id: string) => `tenant/users/${id}/toggle-lock`,
    resetPassword: (id: string) => `tenant/users/${id}/reset-password`,
    userRoles: (userId: string) => `tenant/users/${userId}/roles`,
    removeUserRole: (userId: string, roleName: string) =>
      `tenant/users/${userId}/roles/${encodeURIComponent(roleName)}`,
  },
};
