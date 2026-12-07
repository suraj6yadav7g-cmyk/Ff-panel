export type AvailabilityStatus = 'in_stock' | 'limited' | 'out_of_stock';
export type OrderStatus = 'pending' | 'approved' | 'rejected';

export interface StoreSettings {
  id: number;
  storeName: string;
  sellerName: string;
  sellerTitle: string;
  sellerBio: string;
  sellerAvatarUrl: string;
  whatsappNumber: string;
  supportEmail: string;
  upiId: string;
  upiMerchantName: string;
  customQrUrl: string | null;
  accessPassword?: string;
  updatedAt: string;
}

export interface PublicProduct {
  id: number;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  fullDescription: string;
  priceInr: number;
  availability: AvailabilityStatus;
  isFeatured: boolean;
  isLatest: boolean;
  thumbnailUrl: string;
  screenshots: string[];
  features: string[];
  supportedPlatforms: string[];
  hasApk: boolean;
  apkFileName: string | null;
  apkFileSize: number | null;
  createdAt: string;
}

export interface AdminProduct extends PublicProduct {
  accessInstructions: string;
  accessUrl: string;
  privatePackageFile: string | null;
  apkFile: string | null;
}

export interface StoredFileItem {
  filename: string;
  type: 'apk' | 'public';
  sizeBytes: number;
  updatedAt: string;
  url?: string;
  linkedProducts: { id: number; name: string }[];
}

export interface CustomerOrder {
  id: number;
  orderCode: string;
  productId: number;
  productName: string;
  productThumbnail: string | null;
  productCategory: string | null;
  amountInr: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  upiReference: string | null;
  hasScreenshot: boolean;
  whatsappSent: boolean;
  status: OrderStatus;
  adminNote: string | null;
  licenseKey: string | null;
  accessPassword: string | null;
  accessUrl: string | null;
  accessInstructions: string | null;
  hasPrivatePackage: boolean;
  hasApk: boolean;
  apkFileName: string | null;
  apkFileSize: number | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AdminOrder {
  id: number;
  orderCode: string;
  userId: number;
  productId: number;
  productNameSnapshot: string;
  productThumbnail: string | null;
  amountInr: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  upiReference: string | null;
  hasScreenshot: boolean;
  whatsappSent: boolean;
  status: OrderStatus;
  adminNote: string | null;
  licenseKey: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AppNotification {
  id: number;
  userId: number | null;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  phone: string | null;
  ign: string | null;
  role: 'customer' | 'admin';
}

export interface AdminCustomer {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  phone: string | null;
  ign: string | null;
  role: 'customer' | 'admin';
  createdAt: string;
  orderCount: number;
  approvedSpentInr: number;
}

export interface AdminStats {
  totalRevenueInr: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalOrders: number;
  totalCustomers: number;
  totalProducts: number;
}

export type AppView =
  | 'home'
  | 'store'
  | 'product'
  | 'dashboard'
  | 'admin'
  | 'info';

export type InfoTab = 'about' | 'contact' | 'privacy' | 'terms' | 'refund';
