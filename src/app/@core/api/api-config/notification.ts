import { environment } from 'src/environments/environment';

export const Notification_API = {
  // notification: {
  //   get: 'Notification/GetNotification',
  //   changeStatus:'Notification/ChangeNotificationStatus',
  //   remarkAll:'Notification/RemarkAllNotificationStatus',
  //   getCount:'Notification/GetNotificationCount',
  //   signalhub: environment.baseUrl + '/signalhub',
  //   remarkNotifiNotificationStatus: 'Notification/RemarkNotifiNotificationStatus',
  //   getAllByFilter:'Notification/GetAllNotificationByFilliter'
  // },
  notification: {
    base: 'Notifications',
    unreadCount: 'Notifications/my/unread-count',
    bell: 'Notifications/my/bell',
    delete: 'Notifications',
    signalhub: 'hubs/notifications',
    my: 'Notifications/my',
    myUnreadCount: 'Notifications/my/unread-count',
    myBell: 'Notifications/my/bell',
    markRead: 'Notifications/{id}/mark-read',
    markUnread: 'Notifications/{id}/mark-unread',
    markAllRead: 'Notifications/mark-all-read',
    hubPath: '/hubs/notifications',
  },
};
