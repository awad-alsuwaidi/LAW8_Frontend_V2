import { GlobalSearch } from '../enum/global-search.enum';
import { Activity_Columns } from './columns-config/activity-columns.config';
import { Applicant_Columns } from './columns-config/applicants-columns.config';
import { Clients_Columns } from './columns-config/client-columns.config';
import { Client_Contacts_Columns } from './columns-config/client-contacts-columns.config';
import { Matters_Columns } from './columns-config/matter-columns.config';
import { Parties_Columns } from './columns-config/parties-columns.config';
import { Search_Result_Columns } from './columns-config/search_result_columns.config';

export const AdvancedSearch: Record<string, any> = {
  [GlobalSearch.Client]: {
    columns: Search_Result_Columns,
    routeParts: {
      firstSegment: '/clients/view/',
      lastSegment: '',
    },
    idkey: 'id',
  },

  [GlobalSearch.Matter]: {
    columns: Search_Result_Columns,
    routeParts: {
      firstSegment: '/matters/',
      lastSegment: '',
    },
    idkey: 'id',
  },

  [GlobalSearch.Applicant]: {
    columns: Search_Result_Columns,
    routeParts: {
      firstSegment: '/matters/',
      lastSegment: '/applicant',
    },
    idkey: 'id',
  },

  [GlobalSearch.Contact]: {
    columns: Search_Result_Columns,
    routeParts: {
      firstSegment: '/clients/view/',
      lastSegment: '/contacts',
    },
    idkey: 'clientId',
  },

  [GlobalSearch.Party]: {
    columns: Search_Result_Columns,
    routeParts: {
      firstSegment: '/matters/',
      lastSegment: '/parties',
    },
    idkey: 'matterId',
  },

  [GlobalSearch.Hearing]: {
    columns: Search_Result_Columns,
    routeParts: {
      firstSegment: '/matters/',
      lastSegment: '/activities',
    },
    idkey: 'matterId',
  },

  [GlobalSearch.Activity]: {
    columns: Search_Result_Columns,
    routeParts: {
      firstSegment: '/matters/',
      lastSegment: '/activities',
    },
    idkey: 'matterId',
  },

  [GlobalSearch.Timesheet]: {
    columns: Search_Result_Columns,
    routeParts: {
      firstSegment: '/matters/',
      lastSegment: '/timesheet',
    },
    idkey: 'matterId',
  },

  [GlobalSearch.Note]: {
    columns: Search_Result_Columns,
    routeParts: {
      firstSegment: '/matters/',
      lastSegment: '/activities',
    },
    idkey: 'matterId',
  },
};
