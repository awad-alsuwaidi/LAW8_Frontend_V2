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
  groupMenus: {
    menus: (roleId?: string) =>
      roleId ? `tenant/groups/menus?roleId=${roleId}` : 'tenant/groups/menus',
    items: (menuId: string | number, roleId?: string) =>
      roleId
        ? `tenant/groups/menus/${menuId}/items?roleId=${roleId}`
        : `tenant/groups/menus/${menuId}/items`,
    save: 'tenant/groups',
    /** The whole tree in one call: role info, every menu, screen and action, ticked for the role. */
    tree: (roleId?: string) =>
      roleId
        ? `tenant/groups/tree?roleId=${encodeURIComponent(roleId)}`
        : 'tenant/groups/tree',
  },
  permissions: {
    tree: (roleId?: string) =>
      roleId
        ? `tenant/permissions/tree?roleId=${roleId}`
        : 'tenant/permissions/tree',
  },
};
