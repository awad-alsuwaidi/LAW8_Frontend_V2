import { UserProfileDto } from './user-profile.interface';

export function extractPayload(res: any): any {
  return res?.data ?? res?.result ?? res ?? null;
}

export function isApiSuccess(res: any): boolean {
  if (!res) return false;
  if (typeof res.success === 'boolean') return res.success;
  if (typeof res.isSuccess === 'boolean') return res.isSuccess;
  return true;
}

function fileNameFromUrl(url?: string | null): string {
  if (!url) return '';
  const clean = url.split('?')[0];
  return clean.split('/').pop() ?? '';
}

export function mapProfile(raw: any, lang = 'en'): UserProfileDto {
  if (!raw) return {} as UserProfileDto;

  const addr =
    raw.addresses?.find((a: any) => a.isPrimary) ?? raw.addresses?.[0] ?? {};

  const name = lang.startsWith('ar')
    ? raw.nameAr || raw.name || raw.nameEn
    : raw.nameEn || raw.name || raw.nameAr;

  let dashboardMode = 1;
  const dash = raw.defaultDashboard ?? raw.dashBoardTempletId;
  if (typeof dash === 'number') {
    dashboardMode = dash;
  } else if (typeof dash === 'string') {
    const d = dash.toLowerCase();
    if (d === 'litigation' || d === '1') dashboardMode = 1;
    else if (d === 'corporate' || d === '2') dashboardMode = 2;
    else if (d === 'manager' || d === '3') dashboardMode = 3;
  }

  return {
    dashboardMode,
    id: raw.id ?? raw.userId,
    nameEn: raw.nameEn ?? raw.name ?? '',
    nameAr: raw.nameAr ?? '',
    initial: raw.initial ?? '',
    empNo: raw.empNo ?? raw.code ?? '',
    telNo: raw.telNo ?? raw.phone ?? '',
    mobileNo: raw.mobileNo ?? raw.phoneNumber ?? raw.phone ?? '',
    email: raw.email ?? '',
    fileName:
      raw.fileName ?? fileNameFromUrl(raw.profileImageUrl ?? raw.filePath),
    filePath: raw.filePath ?? raw.profileImageUrl ?? '',
    logoFile: raw.logoFile ?? '',
    department: raw.department ?? raw.departmentName ?? '',
    title: raw.title ?? raw.titleName ?? '',
    userName: raw.userName ?? raw.name ?? '',
    defUsrId: raw.defUsrId ?? '',
    defUsr: raw.defUsr ?? null,
    name: name ?? '',
    role: raw.role ?? raw.titleName ?? raw.title ?? '',
    address: raw.address ?? addr.line1 ?? addr.address ?? '',
    zipCode: raw.zipCode ?? addr.zipCode ?? '',
    city: raw.city ?? addr.city ?? '',
    state: raw.state ?? addr.state ?? '',
    Law_CountryId:
      raw.Law_CountryId ?? raw.law_CountryId ?? addr.countryId ?? null,
  } as UserProfileDto;
}
