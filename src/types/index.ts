export interface User {
  id: number;
  name: string;
  email: string;
  password: string;
  role: 'user' | 'company' | 'company_agent' | 'admin' | 'agent' | 'furniture_vendor' | 'marketing';
  visaType?: string;
  phone?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Apartment {
  id: number;
  title: string;
  description: string;
  rent: number;
  deposit: number;
  keyMoney: number;
  maintenanceFee: number;
  size: number;
  layout: string;
  furnished: boolean;
  visaFriendly: boolean;
  petFriendly: boolean;
  noGuarantor: boolean;
  location: string;
  latitude?: number;
  longitude?: number;
  images: string[];
  companyId: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Inquiry {
  id: number;
  userId: number;
  apartmentId: number;
  message: string;
  status: 'pending' | 'replied' | 'closed';
  createdAt: Date;
  updatedAt: Date;
}

export interface Favorite {
  id: number;
  userId: number;
  apartmentId: number;
  createdAt: Date;
}

export interface Appointment {
  id: number;
  userId: number;
  apartmentId: number;
  date: Date;
  time: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Company {
  id: number;
  name: string;
  description?: string;
  phone?: string;
  address?: string;
  website?: string;
  logo?: string;
  userId: number;
  createdAt: Date;
  updatedAt: Date;
}

// Request/Response types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  role: 'user' | 'company';
  visaType?: string;
  phone?: string;
}

interface RentItem {
  information: string;
  price: number;
}

export interface CreateApartmentRequest {
  title: string;
  description: string;
  rent: number;
  deposit: number;
  keyMoney: number;
  maintenanceFee: number;
  size: number;
  layout: string;
  furnished: boolean;
  visaFriendly: boolean;
  petFriendly: boolean;
  noGuarantor: boolean;
  location: string;
  latitude?: number;
  longitude?: number;
  images?: any[];
  rentItems?: RentItem[];
  initialCostItems?: RentItem[];
}

export interface UpdateApartmentRequest extends Partial<CreateApartmentRequest> {
  id: number;
}

export interface ApartmentFilters {
  city?: string;
  minRent?: number;
  maxRent?: number;
  layout?: string;
  furnished?: boolean;
  visaFriendly?: boolean;
  petFriendly?: boolean;
  noGuarantor?: boolean;
  sortBy?: 'newest' | 'price_low' | 'price_high';
  page?: number;
  limit?: number;
}

export interface CreateInquiryRequest {
  apartmentId: number;
  message: string;
}

export interface CreateAppointmentRequest {
  apartmentId: number;
  date: string;
  time: string;
  notes?: string;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// JWT Payload
export interface JWTPayload {
  id: string;
  role: 'user' | 'company' | 'company_agent' | 'admin' | 'agent' | 'furniture_vendor' | 'marketing';
  effectiveCompanyId?: string;
  parentCompanyId?: string | null;
  agentPermissions?: {
    overview?: boolean;
    properties?: boolean;
    appliedProperties?: boolean;
    propertyRequests?: boolean;
    visitRequests?: boolean;
    settings?: boolean;
  };
  name?: string;
  email?: string;
  iat?: number;
  exp?: number;
}

// File upload
export interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  destination: string;
  filename: string;
  path: string;
} 