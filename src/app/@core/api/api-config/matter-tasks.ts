export const Matters_Task_API = {
  matterTask: {
    get: 'MatterTasks',
    update: 'MatterTasks/{id}',
    create: 'MatterTasks',
    getById: 'MatterTasks/{id}',
    delete: 'MatterTasks/{id}',
    createList: 'MatterTasks/CreateList',
    downloadAttachment:
      'MatterTasks/{taskId}/attachments/{attachmentId}/download',
    changeStatus: 'MatterTasks',
    lookups: 'lookups',
    usersLookup: 'users/lookup',
    mattersLookup: 'Matters',
  },
};
