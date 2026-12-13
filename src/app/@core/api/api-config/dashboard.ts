export const Dashboard_API = {
  dashboard: {
    get: 'Dashboards/counts',
  },
  dashboardList: {
    get: (kind: string) => `Dashboards/lists/${kind}`,
  },
  financialDashboard: {
    get: 'Dashboards/financial',
  },
  activityDashboard: {
    get: 'MatterActivities',
  },
  hearingSessionDashboard: {
    get: 'MatterActivities',
  },
  taskDashboard: {
    get: 'MatterTasks',
  },
  timeSheetDashBoard: {
    get: 'MatterTimesheet/summary/by-user',
  },
  expiringDocuments: {
    get: 'MatterDocuments/expiring',
  },
  taskPrioritiesLookup: {
    get: 'lookups',
  },
  importantMatter: {
    patch: (id: number | string) => `Matters/${id}/important`,
  },
};
