export type UserRole = 'USER' | 'SELLER' | 'ADMIN';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  emailVerified?: boolean;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
}
