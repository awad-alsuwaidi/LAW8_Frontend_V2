export interface UserProfileDto {
  dashboardMode: number;
  id: string;
  nameEn: string;
  nameAr: string;
  initial: string;
  empNo: string;
  telNo: string;
  mobileNo: string;
  email: string;
  fileName: string;
  filePath: string;
  logoFile: string;
  department: string;
  title?: string;
  userName: string;
  defUsrId: string;
  defUsr: null;
  name: string;
  role: string;
  address: string;
  zipCode: string;
  phone?: string;
  departmentName?: string;
  city?: string;
  state?: string;
  Law_CountryId?: number | null;
}
