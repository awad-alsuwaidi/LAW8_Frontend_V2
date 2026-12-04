export interface NotificationDto {
  id: number;
  recipientUserId: string;
  kind: string;      
  category: string;  
  action: string;    
  title: string;
  body: string;
  titleEn?: string;
  titleAr?: string;
  actorName?: string;
  linkEntityType?: string;
  linkEntityId?: number;
  matterId?: number | null;
  isRead: boolean;
  createdAtUtc: string;
}

export interface ApiEnvelope<T> {
  data: T;
  success: boolean;
  message?: string;
  error?: any;
}