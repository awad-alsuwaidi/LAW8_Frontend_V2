import { environment } from 'src/environments/environment';
import { MenuItem } from './menu.model';
const isInhouse = environment.brand === 'inhouse';
export class Menu {
  public static pages: MenuItem[] = [
    {
      items: [
        {
          icon: 'icon-home',
          image: 'dashboard',
          label: 'menu.dashboard',
          module: 'dashboard',
          route: '/dashboard',
        },

        {
          icon: 'icon-clients',
          image: 'clients',
          label: isInhouse ? 'menu.entities' : 'menu.clients',
          module: 'clients',
          route: '/clients',
          children: [
            {
              label: isInhouse ? 'menu.newEntity' : 'menu.newclients',
              permission: 'Add_Client',
              route: '/clients/add',
            },
            {
              label: isInhouse ? 'menu.entityList' : 'menu.clientsList',
              permission: 'View_Client',
              route: '/clients',
              activeMatchers: [
                /^\/clients\/view\/[^/]+$/,
                /^\/clients\/edit\/[^/]+$/,
                /^\/clients\/view\/[^/]+\/related-matters$/,
                /^\/clients\/view\/[^/]+\/contacts$/,
              ],
            },
            {
              label: isInhouse
                ? 'menu.inactiveEntities'
                : 'menu.inactiveClients',
              route: '/clients/inactive',
              permission: 'View_InactiveClient',
              activeMatchers: [
                /^\/clients\/inactive\/view\/[^/]+$/,
                /^\/clients\/inactive\/edit\/[^/]+$/,
                /^\/clients\/inactive\/view\/[^/]+\/related-matters$/,
                /^\/clients\/inactive\/view\/[^/]+\/contacts$/,
              ],
            },
          ],
        },

        {
          icon: 'icon-matters',
          image: 'matters',
          label: 'menu.matters',
          module: 'matters',
          route: '/matters',

          children: [
            {
              label: 'menu.newMatter',
              permission: 'Add_Matter',
              route: '/matters/add',
              activeMatchers: [
                /^\/matters\/add$/,
                /^\/matters\/add\/applicant$/,
                /^\/matters\/add\/billing$/,
                /^\/matters\/add\/parties$/,
                /^\/matters\/add\/class$/,
              ],
            },
            {
              label: 'menu.menu',
              permission: 'View_Matter',
              route: '/matters',
              activeMatchers: [
                /^\/matters\/\d+$/,
                /^\/matters\/favourite$/,
                /^\/matters\/\d+\/details$/,
                /^\/matters\/\d+\/invoice$/,
                /^\/matters\/\d+\/parties$/,
                /^\/matters\/\d+\/timesheet$/,
                /^\/matters\/\d+\/class$/,
                /^\/matters\/\d+\/applicant$/,
                /^\/matters\/\d+\/billing$/,
                /^\/matters\/\d+\/related-matters$/,
                /^\/matters\/\d+\/contacts$/,
                /^\/matters\/\d+\/attachments$/,
                /^\/matters\/\d+\/tasks$/,
                /^\/matters\/\d+\/activities$/,
                /^\/matters\/edit\/\d+$/,
              ],
            },
            {
              label: 'menu.inactiveMatters',
              permission: 'View_InactiveMatters',
              route: '/matters/inactive',
              activeMatchers: [
                /^\/matters\/inactive\/\d+$/,
                /^\/matters\/inactive\/\d+\/details$/,
                /^\/matters\/inactive\/\d+\/invoice$/,
                /^\/matters\/inactive\/\d+\/parties$/,
                /^\/matters\/inactive\/\d+\/timesheet$/,
                /^\/matters\/inactive\/\d+\/billing$/,
                /^\/matters\/inactive\/\d+\/related-matters$/,
                /^\/matters\/inactive\/\d+\/contacts$/,
                /^\/matters\/inactive\/\d+\/attachments$/,
                /^\/matters\/inactive\/\d+\/tasks$/,
                /^\/matters\/inactive\/\d+\/activities$/,
              ],
            },
          ],
        },

        {
          icon: 'icon-contacts',
          image: 'contacts',
          label: 'common.contacts',
          module: 'contacts',
          route: '/contacts',
        },

        {
          icon: 'icon-task',
          image: 'task-management',
          label: 'menu.taskManagement',
          module: 'taskManagement',
          route: '/task-management',

          children: [
            {
              label: 'menu.tasks',
              permission: 'View_TaskManagement',
              route: '/task-management/task/my-tasks',
              activeMatchers: [
                /^\/task-management\/task\/my-tasks$/,
                /^\/task-management\/task\/assignee-tasks$/,
              ],
            },

            {
              label: 'menu.hearingSession',
              permission: 'View_TaskManagement',
              route: '/task-management/hearing-session',
            },
            {
              label: 'menu.activity',
              permission: 'View_TaskManagement',
              route: '/task-management/activity',
            },
            {
              label: 'menu.calendar',
              permission: 'Calender',
              route: '/task-management/calendar',
            },
          ],
        },

        {
          icon: 'icon-timesheet',
          image: 'timesheet',
          label: 'menu.timesheet',
          module: 'timesheet',
          route: '/timesheet',
          children: [
            {
              label: 'menu.addTimesheet',
              permission: 'Add_Timesheet',
              route: '/timesheet/add',
            },
            {
              label: 'menu.timesheetlist',
              permission: 'View_Timesheet',
              route: '/timesheet',
            },
          ],
        },

        {
          icon: 'icon-users',
          image: 'users',
          label: 'menu.users',
          module: 'users',
          route: '/users',
          activeMatchers: [
            /^\/users\/.*/,
            /^\/users\/view\/[^/]+$/,
            /^\/users\/edit\/[^/]+$/,
          ],
        },

        {
          icon: 'icon-wallet-money',
          image: 'billing',
          label: 'menu.billing',
          module: 'billing',
          route: '/billing',
          children: [
            {
              label: 'menu.preBill',
              permission: 'PreBill_BillCreation',
              route: '/billing/pre-bill/add',
            },
            {
              label: 'menu.createBills',
              permission: 'Bill_BillCreation',
              route: '/billing/bills/add',
            },
            {
              label: 'menu.quickBill',
              permission: 'QuickBill_BillCreation',
              route: '/billing/quick-bill/add',
            },
            {
              label: 'menu.billList',
              permission: 'View_BillList',
              route: '/billing/bills',
            },
          ],
        },

        {
          icon: 'icon-book',
          image: 'accounts',
          label: 'menu.accounts',
          module: 'accounts',
          route: '/accounts',
          children: [
            {
              label: 'menu.addExpenses',
              permission: 'Add_Expenses',
              route: '/accounts/expenses/add',
            },
            {
              label: 'menu.expensesList',
              permission: 'View_Expenses',
              route: '/accounts/expenses',
            },
            {
              label: 'menu.receivePayment',
              permission: 'Add_ReceivePayment',
              route: '/accounts/recieve-payment',
            },
            {
              label: 'menu.paymentlist',
              permission: 'View_Payment',
              route: '/accounts/payments-list',
            },
            {
              label: 'menu.addfees',
              permission: 'Add_Fees',
              route: '/accounts/fees/add',
            },
            {
              label: 'menu.fees',
              permission: 'View_Fees',
              route: '/accounts/fees',
            },
          ],
        },

        {
          icon: 'icon-lookups',
          image: 'lookups',
          label: 'menu.lookups',
          module: 'lookups',
          route: '/lookups',
          activeMatchers: [/^\/lookups\/.*/],
        },
        {
          icon: 'icon-report',
          image: 'reports',
          label: 'menu.reports',
          module: 'reports',
          route: '/reports',

          children: [
            {
              label: 'menu.activityreport',
              permission: 'Activity_ViewReports',
              route: '/reports/activity',
            },
            {
              label: 'menu.activityreport2',
              permission: 'Activity_ViewReports',
              route: '/reports/activity2',
            },
            {
              label: 'menu.matterReport',
              permission: 'Matter_ViewReports',
              route: '/reports/matter',
            },
            {
              label: isInhouse ? 'menu.entityReport' : 'menu.clientReport',
              permission: 'Clients_ViewReport',
              route: '/reports/client',
            },
            {
              label: 'menu.timeSheetReport',
              permission: 'TimeSheet_ViewReports',
              route: '/reports/timesheet',
            },
            {
              label: 'menu.productivityReport',
              permission: 'Productivity_ViewReports',
              route: '/reports/productivity',
            },
            {
              label: 'menu.utilizationReport',
              permission: 'Utilization_ViewReports',
              route: '/reports/utilization',
            },
            {
              label: 'menu.documentExpiryTracker',
              permission: 'DocumentExpiry_ViewReports',
              route: '/reports/document-expiry-tracker',
            },
          ],
        },
        {
          icon: 'icon-omega-circle',
          image: 'client-portal',
          label: 'menu.clientportal',
          module: 'clientPortal',
          route: '/portal',
          activeMatchers: [
            /^\/portal\/.*/,
            /^\/portal\/view\/[^/]+$/,
            /^\/portal\/edit\/[^/]+$/,
          ],
        },
        {
          icon: 'icon-security',
          image: 'security',
          label: 'menu.security',
          module: 'security',
          route: '/security',
          activeMatchers: [/^\/security\/.*/],
        },
      ],
    },
    {
      items: [
        {
          icon: '',
          label: 'menu.doc8',
          action: 'open-doc8',
        },
        {
          icon: '',
          label: 'menu.link8',
          action: 'open-link8',
        },
      ],
    },
    {
      items: [
        {
          icon: 'icon-setting',
          image: 'settings-manage',
          label: 'menu.settingsAndManage',
          module: 'settings',
          route: '/settings',
        },
        {
          icon: 'icon-help',
          image: 'get-help',
          label: 'menu.getHelp',
        },
      ],
    },
  ];
}
