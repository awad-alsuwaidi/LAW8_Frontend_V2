export const Clients_API = {
  client: {
    get: 'Clients',
    getById: 'Clients',
    create: 'Clients',
    update: 'Clients',
    delete: 'Clients',
    nextCode: 'Clients/next-code',
    activationClient: 'Clients',
  },

  clientInActiveList: {
    get: 'Clients',
  },

  clientGroups: {
    get: 'lookups/client-groups',
    getById: 'lookups/client-groups',
    create: 'lookups/client-groups',
    update: 'lookups/client-groups',
    delete: 'lookups/client-groups',
  },

  countries: {
    get: 'lookups/countries',
    getById: 'lookups/countries',
    create: 'lookups/countries',
    update: 'lookups/countries',
    delete: 'lookups/countries',
  },

  usersLookup: {
    get: 'users/lookup',
  },
};
