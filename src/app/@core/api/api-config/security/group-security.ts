export const Group_Secuirty_API = {
  groups: {
    list: 'tenant/roles',
    byId: (id: string) => `tenant/roles/${id}`,
    create: 'tenant/roles',
    update: (id: string) => `tenant/roles/${id}`,
    delete: (id: string) => `tenant/roles/${id}`,

    assignedUsers: (roleId: string) => `tenant/roles/${roleId}/users`,
    unassignedUsers: (roleId: string) =>
      `tenant/roles/${roleId}/unassigned-users`,
    assignUser: (roleId: string) => `tenant/roles/${roleId}/users`,

    removeUserRole: (userId: string, roleName: string) =>
      `tenant/users/${userId}/roles/${encodeURIComponent(roleName)}`,
  },
  permissions: {
    tree: (roleId?: string) =>
      roleId
        ? `tenant/permissions/tree?roleId=${roleId}`
        : 'tenant/permissions/tree',
  },
};
