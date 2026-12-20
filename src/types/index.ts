import { Timestamp } from 'firebase/firestore';

export type UserRole = 'customer' | 'wholesale';
export type WholesaleStatus = 'none' | 'pending' | 'approved' | 'rejected';
export type AccountStatus = 'active' | 'suspended';
export type PricingMode = 'public' | 'login_required' | 'approved_wholesale';
export type ProductPriceVisibility =
  | 'inherit'
  | 'public'
  | 'login_required'
  | 'approved_wholesale'
  | 'request_only';
export type AvailabilityStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'made_to_order';
export type EnquiryStatus = 'New' | 'Contacted' | 'Quotation Sent' | 'Negotiation' | 'Converted' | 'Closed';
export type OrderStatus =
  | 'New Request'
  | 'Pending Confirmation'
  | 'Quotation Sent'
  | 'Confirmed'
  | 'Processing'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  businessName: string;
  city: string;
  address: string;
  gstNumber: string;
  businessType: string;
  role: UserRole;
  wholesaleStatus: WholesaleStatus;
  accountStatus: AccountStatus;
  customerGroup: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  subcategories: string[];
  displayOrder: number;
  isActive: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  subcategory: string;
  description: string;
  mainImage: string;
  images: string[];
  availableColors: string[];
  compatibleModels: string[];
  specifications: Record<string, string>;
  wholesalePrice: number;
  groupPrices: Record<string, number>;
  priceVisibility: ProductPriceVisibility;
  moq: number;
  stockQuantity: number;
  lowStockThreshold: number;
  availabilityStatus: AvailabilityStatus;
  isFeatured: boolean;
  isTrending: boolean;
  isNewArrival: boolean;
  published: boolean;
  enquiryCount: number;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface EnquiryItem {
  productId: string;
  productName: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number | null;
  quotedPrice?: number;
  selectedColor?: string;
  notes?: string;
}

export interface Enquiry {
  id: string;
  enquiryNumber: string;
  userId: string | null;
  source: 'homepage_form' | 'enquiry_cart' | 'product_page';
  fullName: string;
  mobileNumber: string;
  businessName: string;
  city: string;
  category: string;
  approximateQuantity: string;
  preferredContact: 'WhatsApp' | 'Phone Call' | 'Email';
  message: string;
  items: EnquiryItem[];
  quotedTotal: number;
  status: EnquiryStatus;
  internalNotes: string;
  convertedOrderId: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface OrderItem {
  productId: string;
  productName: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  selectedColor?: string;
}

export interface WholesaleOrder {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  businessName: string;
  mobileNumber: string;
  city: string;
  shippingAddress: string;
  items: OrderItem[];
  couponCode: string;
  discountAmount: number;
  estimatedTotal: number;
  confirmedTotal: number;
  status: OrderStatus;
  stockDeducted: boolean;
  trackingNumber: string;
  courierName: string;
  customerNotes: string;
  internalNotes: string;
  sourceEnquiryId: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface InventoryRecord {
  productId: string;
  sku: string;
  productName: string;
  currentStock: number;
  lowStockThreshold: number;
  warehouseBin: string;
  updatedAt?: Timestamp | Date | null;
}

export interface StockMovement {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  changeType: 'restock' | 'adjustment' | 'order_confirmed' | 'order_cancelled' | 'initial';
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  referenceId: string;
  performedBy: string;
  createdAt?: Timestamp | Date | null;
}

export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  createdAt?: Timestamp | Date | null;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  minQuantity: number;
  categoryId: string;
  wholesaleOnly: boolean;
  expiresAt: string;
  isActive: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface Testimonial {
  id: string;
  authorName: string;
  role: string;
  businessName: string;
  city: string;
  quote: string;
  isApproved: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface HomepageContent {
  id: string;
  announcementEnabled: boolean;
  announcementText: string;
  heroEyebrow: string;
  heroHeading: string;
  heroDescription: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  heroImageUrl: string;
  promoBannerHeading: string;
  promoBannerText: string;
  promoBannerCta: string;
  aboutHeading: string;
  aboutBody: string;
  updatedAt?: Timestamp | Date | null;
}

export interface WebsiteSettings {
  id: string;
  pricingMode: PricingMode;
  brandName: string;
  tagline: string;
  whatsappNumber: string;
  phoneNumber: string;
  address: string;
  businessHours: string;
  instagramUrl: string;
  facebookUrl: string;
  footerDescription: string;
  privacyPolicy: string;
  termsConditions: string;
  returnPolicy: string;
  shippingPolicy: string;
  updatedAt?: Timestamp | Date | null;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  name: string;
  adminRole: 'super_admin' | 'catalog_manager' | 'order_manager';
  active: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedColor?: string;
  notes?: string;
}

export interface Offer {
  id: string;
  title: string;
  description: string;
  badgeText: string;
  discountLabel: string;
  couponCode: string;
  minQuantity: number;
  validUntil: string;
  wholesaleOnly: boolean;
  isActive: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export type NotificationType = 'order' | 'enquiry' | 'offer' | 'account' | 'general';

export interface CustomerNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  referenceId: string;
  isRead: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}
