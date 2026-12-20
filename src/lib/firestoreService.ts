import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  BRAND_INFO,
  DEFAULT_CATEGORIES,
  DEFAULT_HOMEPAGE_CONTENT,
  DEFAULT_SETTINGS,
  GENERATED_IMAGES,
  LEGACY_HERO_IMAGE,
} from './brandTruth';
import { auth, db, handleFirestoreError, OperationType, storage } from './firebase';
import {
  AdminUserRecord,
  AvailabilityStatus,
  Category,
  Coupon,
  CustomerNotification,
  Enquiry,
  EnquiryItem,
  EnquiryStatus,
  HomepageContent,
  InventoryRecord,
  NotificationType,
  Offer,
  OrderItem,
  OrderStatus,
  Product,
  StockMovement,
  Testimonial,
  UserProfile,
  WebsiteSettings,
  WholesaleOrder,
  WishlistItem,
} from '../types';

export function sanitizeId(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

export function slugify(raw: string): string {
  return (
    raw
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 160) || 'item'
  );
}

export function computeAvailability(stock: number, threshold: number): AvailabilityStatus {
  if (stock <= 0) return 'out_of_stock';
  if (stock <= threshold) return 'low_stock';
  return 'in_stock';
}

export function generateCode(prefix: string): string {
  const now = new Date();
  const yymm = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `${prefix}-${yymm}-${rand}`;
}

export async function uploadCatalogImage(
  file: File,
  folder: 'products' | 'categories' | 'cms',
): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image file.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image size must be 5 MB or smaller.');
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in with an authorized admin account to upload images.');
  }

  try {
    const token = await currentUser.getIdToken();
    const res = await fetch(`/api/upload?folder=${encodeURIComponent(folder)}`, {
      method: 'POST',
      headers: {
        'Content-Type': file.type,
        Authorization: `Bearer ${token}`,
      },
      body: file,
    });

    if (res.ok) {
      const data = (await res.json()) as { url?: string };
      if (data.url) return data.url;
    } else if (res.status !== 404 && res.status !== 405) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || 'Image upload failed on server.');
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  // Fallback to Firebase Storage if server upload endpoint is unavailable
  try {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const storageRef = ref(storage, `${folder}/${safeName}`);
    await uploadBytes(storageRef, file, { contentType: file.type });
    return await getDownloadURL(storageRef);
  } catch {
    throw new Error(
      'Unable to upload image file right now. You can paste a direct image URL (https://...) instead.',
    );
  }
}

// ---------------------------------------------------------------------------
// Storefront Public Reads
// ---------------------------------------------------------------------------

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  try {
    const colRef = collection(db, 'categories');
    const q = includeInactive
      ? query(colRef, orderBy('displayOrder', 'asc'), limit(50))
      : query(colRef, where('isActive', '==', true), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as Category);
    return items.sort((a, b) => a.displayOrder - b.displayOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function fetchProducts(includeUnpublished = false): Promise<Product[]> {
  try {
    const colRef = collection(db, 'products');
    const q = includeUnpublished
      ? query(colRef, limit(200))
      : query(colRef, where('published', '==', true), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Product);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  try {
    const q = query(
      collection(db, 'products'),
      where('published', '==', true),
      where('slug', '==', slug),
      limit(1),
    );
    const snap = await getDocs(q);
    if (!snap.empty) return snap.docs[0].data() as Product;
    const directRef = doc(db, 'products', sanitizeId(slug));
    const directSnap = await getDoc(directRef);
    if (directSnap.exists()) {
      const p = directSnap.data() as Product;
      if (p.published) return p;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `products/${slug}`);
  }
}

export async function fetchHomepageContent(): Promise<HomepageContent | null> {
  try {
    const snap = await getDoc(doc(db, 'homepageContent', 'main'));
    if (!snap.exists()) return null;
    const data = snap.data() as HomepageContent;
    if (!data.heroImageUrl || data.heroImageUrl === LEGACY_HERO_IMAGE) {
      return {
        ...data,
        heroImageUrl: GENERATED_IMAGES.hero,
      };
    }
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'homepageContent/main');
  }
}

export async function fetchWebsiteSettings(): Promise<WebsiteSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'general'));
    return snap.exists() ? (snap.data() as WebsiteSettings) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/general');
  }
}

export async function fetchTestimonials(includeUnapproved = false): Promise<Testimonial[]> {
  try {
    const colRef = collection(db, 'testimonials');
    const q = includeUnapproved
      ? query(colRef, limit(50))
      : query(colRef, where('isApproved', '==', true), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Testimonial);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'testimonials');
  }
}

export async function fetchCoupons(includeInactive = false): Promise<Coupon[]> {
  try {
    const colRef = collection(db, 'coupons');
    const q = includeInactive
      ? query(colRef, limit(50))
      : query(colRef, where('isActive', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Coupon);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'coupons');
  }
}

export async function fetchOffers(includeInactive = false): Promise<Offer[]> {
  try {
    const colRef = collection(db, 'offers');
    const q = includeInactive
      ? query(colRef, limit(50))
      : query(colRef, where('isActive', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Offer);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'offers');
  }
}

export async function fetchUserNotifications(uid: string): Promise<CustomerNotification[]> {
  try {
    const colRef = collection(db, 'notifications');
    const [personalSnap, broadcastSnap] = await Promise.all([
      getDocs(query(colRef, where('userId', '==', uid), limit(50))),
      getDocs(query(colRef, where('userId', '==', 'all'), limit(30))),
    ]);
    const merged = [
      ...personalSnap.docs.map((d) => d.data() as CustomerNotification),
      ...broadcastSnap.docs.map((d) => d.data() as CustomerNotification),
    ];
    return merged.sort((a, b) => {
      const ta =
        a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
          ? a.createdAt.toMillis()
          : 0;
      const tb =
        b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
          ? b.createdAt.toMillis()
          : 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

// ---------------------------------------------------------------------------
// Customer User Profile, Wishlist, Enquiries, Orders
// ---------------------------------------------------------------------------

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function checkAdminStatus(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (!emailVerified) return false;
  if (email === BRAND_INFO.primaryAdminEmail) return true;
  try {
    const snap = await getDoc(doc(db, 'adminUsers', uid));
    if (!snap.exists()) return false;
    const data = snap.data() as AdminUserRecord;
    return data.active === true;
  } catch {
    return false;
  }
}

export async function upsertOwnUserProfile(
  uid: string,
  payload: {
    displayName: string;
    email: string;
    phone: string;
    businessName: string;
    city: string;
    address: string;
    gstNumber: string;
    businessType: string;
    requestWholesale?: boolean;
  },
  existingProfile: UserProfile | null,
): Promise<UserProfile> {
  try {
    const userRef = doc(db, 'users', uid);
    if (!existingProfile) {
      const nextProfile = {
        uid,
        displayName: payload.displayName.trim().slice(0, 120) || 'Buyer',
        email: payload.email.trim().slice(0, 160),
        phone: payload.phone.trim().slice(0, 24),
        businessName: payload.businessName.trim().slice(0, 160),
        city: payload.city.trim().slice(0, 80),
        address: payload.address.trim().slice(0, 300),
        gstNumber: payload.gstNumber.trim().slice(0, 32),
        businessType: payload.businessType.trim().slice(0, 64),
        role: 'customer' as const,
        wholesaleStatus: (payload.requestWholesale ? 'pending' : 'none') as 'pending' | 'none',
        accountStatus: 'active' as const,
        customerGroup: 'standard',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, nextProfile);
      const saved = await getDoc(userRef);
      return saved.data() as UserProfile;
    }

    const nextWholesaleStatus =
      payload.requestWholesale && existingProfile.wholesaleStatus === 'none'
        ? 'pending'
        : existingProfile.wholesaleStatus;

    await updateDoc(userRef, {
      displayName: payload.displayName.trim().slice(0, 120) || existingProfile.displayName,
      phone: payload.phone.trim().slice(0, 24),
      businessName: payload.businessName.trim().slice(0, 160),
      city: payload.city.trim().slice(0, 80),
      address: payload.address.trim().slice(0, 300),
      gstNumber: payload.gstNumber.trim().slice(0, 32),
      businessType: payload.businessType.trim().slice(0, 64),
      wholesaleStatus: nextWholesaleStatus,
      updatedAt: serverTimestamp(),
    });
    const saved = await getDoc(userRef);
    return saved.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function fetchUserWishlist(uid: string): Promise<WishlistItem[]> {
  try {
    const q = query(collection(db, 'wishlists'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WishlistItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wishlists');
  }
}

export async function addToWishlist(uid: string, productId: string): Promise<WishlistItem> {
  const id = `${uid}_${productId}`;
  try {
    const item = {
      id,
      userId: uid,
      productId,
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'wishlists', id), item);
    const snap = await getDoc(doc(db, 'wishlists', id));
    return snap.data() as WishlistItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `wishlists/${id}`);
  }
}

export async function removeFromWishlist(uid: string, productId: string): Promise<void> {
  const id = `${uid}_${productId}`;
  try {
    await deleteDoc(doc(db, 'wishlists', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `wishlists/${id}`);
  }
}

export async function createWholesaleEnquiry(input: {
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
}): Promise<Enquiry> {
  const id = `enq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const enquiryNumber = generateCode('KE-ENQ');
  try {
    const docPayload = {
      id,
      enquiryNumber,
      userId: input.userId,
      source: input.source,
      fullName: input.fullName.trim().slice(0, 120),
      mobileNumber: input.mobileNumber.trim().slice(0, 24),
      businessName: input.businessName.trim().slice(0, 160),
      city: input.city.trim().slice(0, 80),
      category: input.category.trim().slice(0, 80),
      approximateQuantity: input.approximateQuantity.trim().slice(0, 80),
      preferredContact: input.preferredContact,
      message: input.message.trim().slice(0, 2000),
      items: input.items.slice(0, 50),
      quotedTotal: 0,
      status: 'New' as const,
      internalNotes: '',
      convertedOrderId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'enquiries', id), docPayload);
    return {
      ...docPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `enquiries/${id}`);
  }
}

export async function createWholesaleOrderRequest(input: {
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
  customerNotes: string;
}): Promise<WholesaleOrder> {
  const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const orderNumber = generateCode('KE-ORD');
  try {
    const docPayload = {
      id,
      orderNumber,
      userId: input.userId,
      customerName: input.customerName.trim().slice(0, 120),
      businessName: input.businessName.trim().slice(0, 160),
      mobileNumber: input.mobileNumber.trim().slice(0, 24),
      city: input.city.trim().slice(0, 80),
      shippingAddress: input.shippingAddress.trim().slice(0, 400),
      items: input.items.slice(0, 50),
      couponCode: input.couponCode.trim().slice(0, 40),
      discountAmount: Math.max(0, input.discountAmount),
      estimatedTotal: Math.max(0, input.estimatedTotal),
      confirmedTotal: 0,
      status: 'New Request' as const,
      stockDeducted: false,
      trackingNumber: '',
      courierName: '',
      customerNotes: input.customerNotes.trim().slice(0, 1000),
      internalNotes: '',
      sourceEnquiryId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'orders', id), docPayload);
    return {
      ...docPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${id}`);
  }
}

export async function fetchUserEnquiries(uid: string): Promise<Enquiry[]> {
  try {
    const q = query(collection(db, 'enquiries'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Enquiry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'enquiries');
  }
}

export async function fetchUserOrders(uid: string): Promise<WholesaleOrder[]> {
  try {
    const q = query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WholesaleOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

// ---------------------------------------------------------------------------
// Admin Operations
// ---------------------------------------------------------------------------

export async function adminFetchAllEnquiries(): Promise<Enquiry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'enquiries'), limit(200)));
    return snap.docs.map((d) => d.data() as Enquiry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'enquiries');
  }
}

export async function adminFetchAllOrders(): Promise<WholesaleOrder[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(200)));
    return snap.docs.map((d) => d.data() as WholesaleOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function adminFetchAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminFetchInventory(): Promise<InventoryRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'inventory'), limit(200)));
    return snap.docs.map((d) => d.data() as InventoryRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inventory');
  }
}

export async function adminFetchStockMovements(): Promise<StockMovement[]> {
  try {
    const snap = await getDocs(query(collection(db, 'stockMovements'), limit(200)));
    return snap.docs.map((d) => d.data() as StockMovement);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'stockMovements');
  }
}

export async function adminFetchAdminUsers(): Promise<AdminUserRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'adminUsers'), limit(50)));
    return snap.docs.map((d) => d.data() as AdminUserRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'adminUsers');
  }
}

export async function adminSaveCategory(
  cat: Omit<Category, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const id = sanitizeId(cat.id || cat.slug || cat.name);
  if (!id || cat.name.trim().length < 2) {
    throw new Error('Category name must be at least 2 characters.');
  }
  const refDoc = doc(db, 'categories', id);
  if (isNew) {
    const existingSnap = await getDoc(refDoc);
    if (existingSnap.exists()) {
      throw new Error(`Category "${cat.name.trim()}" already exists. Please edit it or use a unique name.`);
    }
  }

  const boundedOrder = Math.min(1000, Math.max(0, Math.round(Number(cat.displayOrder) || 0)));
  try {
    if (isNew) {
      await setDoc(refDoc, {
        ...cat,
        id,
        slug: slugify(cat.slug || cat.name),
        name: cat.name.trim().slice(0, 80),
        description: cat.description.trim().slice(0, 300),
        imageUrl: cat.imageUrl.slice(0, 1000),
        subcategories: cat.subcategories.slice(0, 15),
        displayOrder: boundedOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(refDoc, {
        name: cat.name.trim().slice(0, 80),
        slug: slugify(cat.slug || cat.name),
        description: cat.description.trim().slice(0, 300),
        imageUrl: cat.imageUrl.slice(0, 1000),
        subcategories: cat.subcategories.slice(0, 15),
        displayOrder: boundedOrder,
        isActive: cat.isActive,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${id}`);
  }
}

export async function adminDeleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function adminSaveProduct(
  prod: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const id = sanitizeId(prod.id || prod.sku || prod.name);
  if (!id || prod.name.trim().length < 2 || prod.sku.trim().length < 2) {
    throw new Error('Product name and SKU must each be at least 2 characters.');
  }
  if (!prod.categoryId) {
    throw new Error('Please select or create a category before saving a product.');
  }

  const prodRef = doc(db, 'products', id);
  const invRef = doc(db, 'inventory', id);

  if (isNew) {
    const existingSnap = await getDoc(prodRef);
    if (existingSnap.exists()) {
      throw new Error(`A product with SKU/ID "${id}" already exists. Please use a unique SKU or edit the existing item.`);
    }
  }

  const stockQty = Math.min(10000000, Math.max(0, Math.round(Number(prod.stockQuantity) || 0)));
  const lowThreshold = Math.min(100000, Math.max(0, Math.round(Number(prod.lowStockThreshold) || 10)));
  const avail =
    prod.availabilityStatus === 'made_to_order'
      ? 'made_to_order'
      : computeAvailability(stockQty, lowThreshold);

  try {
    let existingBin = 'Gaffar-Main';
    if (!isNew) {
      const invSnap = await getDoc(invRef);
      if (invSnap.exists()) {
        existingBin = (invSnap.data() as InventoryRecord).warehouseBin || 'Gaffar-Main';
      }
    }

    const batch = writeBatch(db);
    const cleanProd = {
      id,
      name: prod.name.trim().slice(0, 160),
      slug: slugify(prod.slug || `${prod.name}-${prod.sku}`),
      sku: prod.sku.trim().slice(0, 64),
      categoryId: prod.categoryId,
      categoryName: (prod.categoryName || 'Mobile Accessories').trim().slice(0, 80) || 'Mobile Accessories',
      subcategory: prod.subcategory.trim().slice(0, 80),
      description: prod.description.trim().slice(0, 4000),
      mainImage: prod.mainImage.slice(0, 1000),
      images: prod.images.slice(0, 10),
      availableColors: prod.availableColors.slice(0, 20),
      compatibleModels: prod.compatibleModels.slice(0, 40),
      specifications: prod.specifications || {},
      wholesalePrice: Math.min(10000000, Math.max(0, Number(prod.wholesalePrice) || 0)),
      groupPrices: prod.groupPrices || {},
      priceVisibility: prod.priceVisibility,
      moq: Math.min(100000, Math.max(1, Math.round(Number(prod.moq) || 1))),
      stockQuantity: stockQty,
      lowStockThreshold: lowThreshold,
      availabilityStatus: avail,
      isFeatured: Boolean(prod.isFeatured),
      isTrending: Boolean(prod.isTrending),
      isNewArrival: Boolean(prod.isNewArrival),
      published: Boolean(prod.published),
      enquiryCount: Math.max(0, Number(prod.enquiryCount) || 0),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      batch.set(prodRef, { ...cleanProd, createdAt: serverTimestamp() });
      batch.set(invRef, {
        productId: id,
        sku: cleanProd.sku,
        productName: cleanProd.name,
        currentStock: cleanProd.stockQuantity,
        lowStockThreshold: cleanProd.lowStockThreshold,
        warehouseBin: 'Gaffar-Main',
        updatedAt: serverTimestamp(),
      });
      const movId = `mov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'stockMovements', movId), {
        id: movId,
        productId: id,
        sku: cleanProd.sku,
        productName: cleanProd.name,
        changeType: 'initial',
        quantityDelta: cleanProd.stockQuantity,
        previousStock: 0,
        newStock: cleanProd.stockQuantity,
        reason: 'Initial SKU stock setup',
        referenceId: id,
        performedBy: auth.currentUser?.email || 'admin',
        createdAt: serverTimestamp(),
      });
    } else {
      const { id: _ignoreId, ...updateFields } = cleanProd;
      batch.update(prodRef, updateFields);
      batch.set(invRef, {
        productId: id,
        sku: cleanProd.sku,
        productName: cleanProd.name,
        currentStock: cleanProd.stockQuantity,
        lowStockThreshold: cleanProd.lowStockThreshold,
        warehouseBin: existingBin,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${id}`);
  }
}

export async function adminDeleteProduct(productId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'products', productId));
    batch.delete(doc(db, 'inventory', productId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function adminAdjustStock(params: {
  product: Product;
  newStock: number;
  lowStockThreshold: number;
  warehouseBin: string;
  changeType: 'restock' | 'adjustment';
  reason: string;
}): Promise<void> {
  const prevStock = params.product.stockQuantity;
  const nextStock = Math.max(0, Math.round(params.newStock));
  const delta = nextStock - prevStock;
  const avail =
    params.product.availabilityStatus === 'made_to_order'
      ? 'made_to_order'
      : computeAvailability(nextStock, params.lowStockThreshold);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'products', params.product.id), {
      stockQuantity: nextStock,
      lowStockThreshold: params.lowStockThreshold,
      availabilityStatus: avail,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'inventory', params.product.id), {
      productId: params.product.id,
      sku: params.product.sku,
      productName: params.product.name,
      currentStock: nextStock,
      lowStockThreshold: params.lowStockThreshold,
      warehouseBin: params.warehouseBin.trim().slice(0, 64) || 'Gaffar-Main',
      updatedAt: serverTimestamp(),
    });
    const movId = `mov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    batch.set(doc(db, 'stockMovements', movId), {
      id: movId,
      productId: params.product.id,
      sku: params.product.sku,
      productName: params.product.name,
      changeType: params.changeType,
      quantityDelta: delta,
      previousStock: prevStock,
      newStock: nextStock,
      reason: params.reason.trim().slice(0, 300) || 'Admin stock adjustment',
      referenceId: params.product.id,
      performedBy: auth.currentUser?.email || 'admin',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `inventory/${params.product.id}`);
  }
}

export async function adminUpdateEnquiry(
  enquiryId: string,
  updates: { status: EnquiryStatus; quotedTotal: number; internalNotes: string },
  notifyUserId?: string | null,
  enquiryNumber?: string,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'enquiries', enquiryId), {
      status: updates.status,
      quotedTotal: Math.max(0, Number(updates.quotedTotal) || 0),
      internalNotes: updates.internalNotes.trim().slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
    if (notifyUserId) {
      const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: notifyUserId,
        title: `Enquiry ${enquiryNumber || enquiryId} Updated`,
        message: `Your wholesale enquiry status is now "${updates.status}"${updates.quotedTotal > 0 ? ` with quoted total ₹${updates.quotedTotal.toLocaleString('en-IN')}` : ''}.`,
        type: 'enquiry',
        referenceId: enquiryId,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enquiries/${enquiryId}`);
  }
}

export async function adminConvertEnquiryToOrder(enquiry: Enquiry): Promise<string> {
  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const orderNumber = generateCode('KE-ORD');
  const orderItems: OrderItem[] =
    enquiry.items.length > 0
      ? enquiry.items.map((item) => {
          const price = item.quotedPrice ?? item.unitPrice ?? 0;
          return {
            productId: item.productId,
            productName: item.productName,
            sku: item.sku,
            imageUrl: item.imageUrl || '',
            quantity: Math.max(1, item.quantity),
            unitPrice: price,
            lineTotal: price * Math.max(1, item.quantity),
            selectedColor: item.selectedColor || '',
          };
        })
      : [
          {
            productId: 'custom-enquiry',
            productName: `${enquiry.category || 'Wholesale Assortment'} (${enquiry.approximateQuantity || 'Bulk'})`,
            sku: 'CUSTOM-ENQ',
            imageUrl: '',
            quantity: 1,
            unitPrice: enquiry.quotedTotal || 0,
            lineTotal: enquiry.quotedTotal || 0,
            selectedColor: '',
          },
        ];

  const estTotal = orderItems.reduce((sum, i) => sum + i.lineTotal, 0) || enquiry.quotedTotal || 0;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), {
      id: orderId,
      orderNumber,
      userId: enquiry.userId || auth.currentUser?.uid || 'admin-converted',
      customerName: enquiry.fullName,
      businessName: enquiry.businessName || enquiry.fullName,
      mobileNumber: enquiry.mobileNumber,
      city: enquiry.city || '',
      shippingAddress: enquiry.city || '',
      items: orderItems,
      couponCode: '',
      discountAmount: 0,
      estimatedTotal: estTotal,
      confirmedTotal: enquiry.quotedTotal || estTotal,
      status: 'Pending Confirmation',
      stockDeducted: false,
      trackingNumber: '',
      courierName: '',
      customerNotes: enquiry.message || '',
      internalNotes: `Converted from ${enquiry.enquiryNumber}. ${enquiry.internalNotes || ''}`.trim().slice(0, 2000),
      sourceEnquiryId: enquiry.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'enquiries', enquiry.id), {
      status: 'Converted',
      convertedOrderId: orderId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function adminUpdateOrder(
  order: WholesaleOrder,
  updates: {
    status: OrderStatus;
    confirmedTotal: number;
    trackingNumber: string;
    courierName: string;
    internalNotes: string;
  },
  allProducts: Product[],
): Promise<void> {
  const confirmedStatuses: OrderStatus[] = ['Confirmed', 'Processing', 'Dispatched', 'Delivered'];
  const shouldDeductStock = !order.stockDeducted && confirmedStatuses.includes(updates.status);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: updates.status,
      confirmedTotal: Math.max(0, Number(updates.confirmedTotal) || 0),
      trackingNumber: updates.trackingNumber.trim().slice(0, 120),
      courierName: updates.courierName.trim().slice(0, 120),
      internalNotes: updates.internalNotes.trim().slice(0, 2000),
      stockDeducted: shouldDeductStock ? true : order.stockDeducted,
      updatedAt: serverTimestamp(),
    });

    if (shouldDeductStock) {
      for (const item of order.items) {
        const prod = allProducts.find((p) => p.id === item.productId);
        if (!prod) continue;
        const nextStock = Math.max(0, prod.stockQuantity - item.quantity);
        const avail =
          prod.availabilityStatus === 'made_to_order'
            ? 'made_to_order'
            : computeAvailability(nextStock, prod.lowStockThreshold);

        batch.update(doc(db, 'products', prod.id), {
          stockQuantity: nextStock,
          availabilityStatus: avail,
          enquiryCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'inventory', prod.id), {
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          currentStock: nextStock,
          lowStockThreshold: prod.lowStockThreshold,
          warehouseBin: 'Gaffar-Main',
          updatedAt: serverTimestamp(),
        });
        const movId = `mov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        batch.set(doc(db, 'stockMovements', movId), {
          id: movId,
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          changeType: 'order_confirmed',
          quantityDelta: -item.quantity,
          previousStock: prod.stockQuantity,
          newStock: nextStock,
          reason: `Order confirmed: ${order.orderNumber}`,
          referenceId: order.id,
          performedBy: auth.currentUser?.email || 'admin',
          createdAt: serverTimestamp(),
        });
      }
    }

    if (order.userId && order.userId !== 'admin-converted') {
      const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const trackingInfo = updates.trackingNumber.trim()
        ? ` Tracking: ${updates.courierName.trim() || 'Courier'} (${updates.trackingNumber.trim()}).`
        : '';
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: order.userId,
        title: `Order ${order.orderNumber}: ${updates.status}`,
        message: `Your wholesale order ${order.orderNumber} has been updated to "${updates.status}".${trackingInfo}`.slice(0, 600),
        type: 'order',
        referenceId: order.id,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function adminUpdateCustomerAccount(
  uid: string,
  updates: {
    role: 'customer' | 'wholesale';
    wholesaleStatus: 'none' | 'pending' | 'approved' | 'rejected';
    accountStatus: 'active' | 'suspended';
    customerGroup: string;
  },
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      role: updates.role,
      wholesaleStatus: updates.wholesaleStatus,
      accountStatus: updates.accountStatus,
      customerGroup: updates.customerGroup.trim().slice(0, 40) || 'standard',
      updatedAt: serverTimestamp(),
    });
    if (updates.wholesaleStatus === 'approved' || updates.wholesaleStatus === 'rejected') {
      const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: uid,
        title:
          updates.wholesaleStatus === 'approved'
            ? 'Wholesale Buyer Account Approved'
            : 'Wholesale Account Verification Update',
        message:
          updates.wholesaleStatus === 'approved'
            ? `Your Kavya Enterprises wholesale trade account (${updates.customerGroup || 'standard'} tier) is now approved.`
            : 'Your wholesale verification status was updated. Contact our Gaffar Market desk for assistance.',
        type: 'account',
        referenceId: uid,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminSaveCoupon(coupon: Omit<Coupon, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const id = sanitizeId(coupon.id || coupon.code);
  if (!id || coupon.code.trim().length < 2 || coupon.title.trim().length < 2) {
    throw new Error('Coupon code and offer title must each be at least 2 characters.');
  }
  const refDoc = doc(db, 'coupons', id);
  if (isNew) {
    const existingSnap = await getDoc(refDoc);
    if (existingSnap.exists()) {
      throw new Error(`Coupon code "${coupon.code.trim().toUpperCase()}" already exists.`);
    }
  }
  try {
    const payload = {
      id,
      code: coupon.code.trim().toUpperCase().slice(0, 40),
      title: coupon.title.trim().slice(0, 120),
      description: coupon.description.trim().slice(0, 300),
      discountType: coupon.discountType,
      discountValue: Math.max(0, Number(coupon.discountValue) || 0),
      minOrderAmount: Math.max(0, Number(coupon.minOrderAmount) || 0),
      minQuantity: Math.max(0, Number(coupon.minQuantity) || 0),
      categoryId: coupon.categoryId || '',
      wholesaleOnly: Boolean(coupon.wholesaleOnly),
      expiresAt: coupon.expiresAt || '',
      isActive: Boolean(coupon.isActive),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(refDoc, { ...payload, createdAt: serverTimestamp() });
    } else {
      const { id: _ignore, ...rest } = payload;
      await updateDoc(refDoc, rest);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `coupons/${id}`);
  }
}

export async function adminDeleteCoupon(couponId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'coupons', couponId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `coupons/${couponId}`);
  }
}

export async function adminSaveOffer(
  offer: Omit<Offer, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const id = sanitizeId(offer.id || offer.title || `offer_${Date.now()}`);
  if (!id || offer.title.trim().length < 2) {
    throw new Error('Offer title must be at least 2 characters.');
  }
  const refDoc = doc(db, 'offers', id);
  if (isNew) {
    const existingSnap = await getDoc(refDoc);
    if (existingSnap.exists()) {
      throw new Error(`Offer "${offer.title.trim()}" already exists.`);
    }
  }
  try {
    const payload = {
      id,
      title: offer.title.trim().slice(0, 120),
      description: offer.description.trim().slice(0, 500),
      badgeText: offer.badgeText.trim().slice(0, 40) || 'Trade Offer',
      discountLabel: offer.discountLabel.trim().slice(0, 60),
      couponCode: offer.couponCode.trim().toUpperCase().slice(0, 40),
      minQuantity: Math.max(0, Number(offer.minQuantity) || 0),
      validUntil: offer.validUntil.trim().slice(0, 40),
      wholesaleOnly: Boolean(offer.wholesaleOnly),
      isActive: Boolean(offer.isActive),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(refDoc, { ...payload, createdAt: serverTimestamp() });
    } else {
      const { id: _ignore, ...rest } = payload;
      await updateDoc(refDoc, rest);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `offers/${id}`);
  }
}

export async function adminDeleteOffer(offerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'offers', offerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `offers/${offerId}`);
  }
}

export async function adminFetchNotifications(): Promise<CustomerNotification[]> {
  try {
    const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CustomerNotification);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function adminCreateNotification(params: {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  referenceId?: string;
}): Promise<void> {
  if (params.title.trim().length < 2 || params.message.trim().length < 2) {
    throw new Error('Notification title and message must each be at least 2 characters.');
  }
  const targetUser = sanitizeId(params.userId || 'all') || 'all';
  const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      userId: targetUser,
      title: params.title.trim().slice(0, 120),
      message: params.message.trim().slice(0, 600),
      type: params.type,
      referenceId: (params.referenceId || '').trim().slice(0, 128),
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function adminDeleteNotification(notificationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${notificationId}`);
  }
}

export async function adminSaveTestimonial(
  t: Omit<Testimonial, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const id = sanitizeId(t.id || `rev_${Date.now()}`);
  try {
    const refDoc = doc(db, 'testimonials', id);
    const payload = {
      id,
      authorName: t.authorName.trim().slice(0, 100),
      role: t.role.trim().slice(0, 80),
      businessName: t.businessName.trim().slice(0, 140),
      city: t.city.trim().slice(0, 80),
      quote: t.quote.trim().slice(0, 800),
      isApproved: Boolean(t.isApproved),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(refDoc, { ...payload, createdAt: serverTimestamp() });
    } else {
      const { id: _ignore, ...rest } = payload;
      await updateDoc(refDoc, rest);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `testimonials/${id}`);
  }
}

export async function adminDeleteTestimonial(testimonialId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'testimonials', testimonialId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `testimonials/${testimonialId}`);
  }
}

export async function adminSaveHomepageContent(content: Omit<HomepageContent, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'homepageContent', 'main'), {
      ...content,
      id: 'main',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'homepageContent/main');
  }
}

export async function adminSaveSettings(settings: Omit<WebsiteSettings, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'general'), {
      ...settings,
      id: 'general',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/general');
  }
}

export async function adminSaveAdminUser(record: Omit<AdminUserRecord, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const uid = sanitizeId(record.uid);
  if (!uid || record.email.trim().length < 3 || record.name.trim().length < 1) {
    throw new Error('Valid Firebase Auth UID, email, and name are required.');
  }
  const refDoc = doc(db, 'adminUsers', uid);
  if (isNew) {
    const existingSnap = await getDoc(refDoc);
    if (existingSnap.exists()) {
      throw new Error(`Admin entry for UID "${uid}" already exists.`);
    }
  }
  try {
    if (isNew) {
      await setDoc(refDoc, {
        ...record,
        uid,
        email: record.email.trim().slice(0, 160),
        name: record.name.trim().slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(refDoc, {
        email: record.email.trim().slice(0, 160),
        name: record.name.trim().slice(0, 120),
        adminRole: record.adminRole,
        active: Boolean(record.active),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adminUsers/${uid}`);
  }
}

export async function adminSeedStorefrontAndStarterCatalog(): Promise<{ categoriesCount: number; productsCount: number }> {
  try {
    const batch = writeBatch(db);

    for (const cat of DEFAULT_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'homepageContent', 'main'), {
      ...DEFAULT_HOMEPAGE_CONTENT,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'settings', 'general'), {
      ...DEFAULT_SETTINGS,
      updatedAt: serverTimestamp(),
    });

    const starterProducts: Omit<Product, 'createdAt' | 'updatedAt'>[] = [
      {
        id: 'ke-cov-silicone-01',
        name: 'Soft-Touch Liquid Silicone Protective Cover',
        slug: 'soft-touch-liquid-silicone-protective-cover',
        sku: 'KE-SIL-101',
        categoryId: 'mobile-covers',
        categoryName: 'Mobile Covers & Cases',
        subcategory: 'Silicone Cases',
        description:
          'Microfiber-lined matte silicone case with raised camera lip and tactile side buttons, packed for retail shelf display.',
        mainImage: GENERATED_IMAGES.mobileCovers,
        images: [GENERATED_IMAGES.mobileCovers],
        availableColors: ['Obsidian Black', 'Crimson Red', 'Midnight Navy', 'Forest Green'],
        compatibleModels: ['iPhone 15', 'iPhone 15 Pro', 'iPhone 16', 'iPhone 16 Pro', 'Galaxy S24'],
        specifications: {
          Material: 'Liquid Silicone + Microfiber Lining',
          Finish: 'Matte Soft-Touch',
          Packaging: 'Individual Retail Box',
        },
        wholesalePrice: 85,
        groupPrices: { vip: 75 },
        priceVisibility: 'inherit',
        moq: 20,
        stockQuantity: 450,
        lowStockThreshold: 50,
        availabilityStatus: 'in_stock',
        isFeatured: true,
        isTrending: true,
        isNewArrival: false,
        published: true,
        enquiryCount: 0,
      },
      {
        id: 'ke-mag-matte-02',
        name: 'MagSafe Matte Translucent Ring Case',
        slug: 'magsafe-matte-translucent-ring-case',
        sku: 'KE-MAG-204',
        categoryId: 'magnetic-cases',
        categoryName: 'Magnetic Cases',
        subcategory: 'Matte MagSafe',
        description:
          'High-alignment magnetic array case with frosted anti-fingerprint back plate and reinforced corner bumper.',
        mainImage: GENERATED_IMAGES.magneticCases,
        images: [GENERATED_IMAGES.magneticCases],
        availableColors: ['Matte Charcoal', 'Smoked Translucent', 'Frost White'],
        compatibleModels: ['iPhone 14', 'iPhone 15', 'iPhone 15 Pro Max', 'iPhone 16 Pro'],
        specifications: {
          Material: 'TPU Frame + Matte Polycarbonate Back',
          Magnet: 'Integrated 38-Magnet Ring',
          Finish: 'Anti-Fingerprint Frosted',
        },
        wholesalePrice: 135,
        groupPrices: { vip: 120 },
        priceVisibility: 'inherit',
        moq: 15,
        stockQuantity: 320,
        lowStockThreshold: 40,
        availabilityStatus: 'in_stock',
        isFeatured: true,
        isTrending: true,
        isNewArrival: true,
        published: true,
        enquiryCount: 0,
      },
      {
        id: 'ke-lth-exec-03',
        name: 'Executive Stitched Textured Leather Case',
        slug: 'executive-stitched-textured-leather-case',
        sku: 'KE-LTH-308',
        categoryId: 'leather-cases',
        categoryName: 'Leather Mobile Cases',
        subcategory: 'Executive Back Cover',
        description:
          'Pebbled vegan leather back case with metallic camera bezel and precision-stitched perimeter.',
        mainImage: GENERATED_IMAGES.leatherCases,
        images: [GENERATED_IMAGES.leatherCases],
        availableColors: ['Saddle Tan', 'Classic Black', 'Burgundy Wine'],
        compatibleModels: ['iPhone 15 Pro', 'iPhone 16 Pro', 'iPhone 16 Pro Max', 'Galaxy S24 Ultra'],
        specifications: {
          Material: 'Pebbled PU Leather + Polycarbonate Core',
          Buttons: 'Anodized Alloy Tactile Keys',
          Packaging: 'Boxed Retail Unit',
        },
        wholesalePrice: 165,
        groupPrices: { vip: 148 },
        priceVisibility: 'inherit',
        moq: 10,
        stockQuantity: 210,
        lowStockThreshold: 30,
        availabilityStatus: 'in_stock',
        isFeatured: true,
        isTrending: true,
        isNewArrival: true,
        published: true,
        enquiryCount: 0,
      },
      {
        id: 'ke-std-alloy-04',
        name: 'Foldable Brushed Alloy Desktop Mobile Stand',
        slug: 'foldable-brushed-alloy-desktop-mobile-stand',
        sku: 'KE-STD-402',
        categoryId: 'mobile-stands',
        categoryName: 'Mobile Stands',
        subcategory: 'Foldable Metal Stands',
        description:
          'Dual-hinge anodized aluminum mobile desk stand with anti-slip silicone pads and open charging port cutout.',
        mainImage: GENERATED_IMAGES.mobileStands,
        images: [GENERATED_IMAGES.mobileStands],
        availableColors: ['Space Grey', 'Silver', 'Matte Black'],
        compatibleModels: ['Universal 4.7" to 7.2" Smartphones'],
        specifications: {
          Material: 'Anodized Aluminum Alloy + Silicone',
          Design: 'Pocket-Foldable Dual Hinge',
          Base: 'Weighted Anti-Slip Pad',
        },
        wholesalePrice: 145,
        groupPrices: {},
        priceVisibility: 'inherit',
        moq: 10,
        stockQuantity: 180,
        lowStockThreshold: 25,
        availabilityStatus: 'in_stock',
        isFeatured: true,
        isTrending: true,
        isNewArrival: false,
        published: true,
        enquiryCount: 0,
      },
      {
        id: 'ke-tab-riser-05',
        name: 'Articulated Countertop Tablet & iPad Stand',
        slug: 'articulated-countertop-tablet-stand',
        sku: 'KE-TAB-501',
        categoryId: 'tablet-stands',
        categoryName: 'Tablet Stands',
        subcategory: 'Desktop Tablet Riser',
        description:
          'Heavy-base multi-angle tablet stand suited for retail counters, video calls, and study desks.',
        mainImage: 'svg:tablet-stand',
        images: ['svg:tablet-stand'],
        availableColors: ['Slate Grey', 'Matte Black'],
        compatibleModels: ['iPad 10.9"', 'iPad Pro 11"/12.9"', 'Galaxy Tab Series'],
        specifications: {
          Material: 'Carbon Steel Base + Alloy Arm',
          Rotation: '360° Swivel Base',
          Tilt: 'Dual-Axis Tension Hinge',
        },
        wholesalePrice: 290,
        groupPrices: {},
        priceVisibility: 'inherit',
        moq: 10,
        stockQuantity: 95,
        lowStockThreshold: 20,
        availabilityStatus: 'in_stock',
        isFeatured: false,
        isTrending: true,
        isNewArrival: true,
        published: true,
        enquiryCount: 0,
      },
      {
        id: 'ke-wall-dock-06',
        name: 'Adhesive Bedside Wall Mobile Charging Holder',
        slug: 'adhesive-bedside-wall-mobile-charging-holder',
        sku: 'KE-WAL-601',
        categoryId: 'wall-mobile-holders',
        categoryName: 'Wall Mobile Holders',
        subcategory: 'Charging Wall Docks',
        description:
          'Wall-mounted ABS phone cradle with integrated cable pass-through slot for bedside and office charging.',
        mainImage: 'svg:wall-holder',
        images: ['svg:wall-holder'],
        availableColors: ['White', 'Charcoal Grey', 'Navy'],
        compatibleModels: ['Universal Smartphones'],
        specifications: {
          Material: 'High-Density ABS',
          Mount: 'Heavy-Duty Adhesive Backing',
          Feature: 'Bottom Charging Port Cutout',
        },
        wholesalePrice: 38,
        groupPrices: {},
        priceVisibility: 'inherit',
        moq: 50,
        stockQuantity: 600,
        lowStockThreshold: 80,
        availabilityStatus: 'in_stock',
        isFeatured: false,
        isTrending: true,
        isNewArrival: false,
        published: true,
        enquiryCount: 0,
      },
      {
        id: 'ke-chg-gan-07',
        name: 'Compact USB-C Fast Adapter & Magnetic Wireless Pad Set',
        slug: 'compact-usbc-fast-adapter-wireless-pad',
        sku: 'KE-CHG-705',
        categoryId: 'charging-accessories',
        categoryName: 'Charging Accessories',
        subcategory: 'Fast Wall Adapters',
        description:
          'Fast-charging USB-C wall adapter and slim magnetic wireless charging pad built for fast-moving accessory retail.',
        mainImage: GENERATED_IMAGES.chargingAccessories,
        images: [GENERATED_IMAGES.chargingAccessories],
        availableColors: ['Charcoal Grey', 'Arctic White'],
        compatibleModels: ['USB-C Smartphones', 'MagSafe Devices', 'Wireless Earbuds'],
        specifications: {
          Connector: 'USB-C Power Delivery + Braided Cable',
          FormFactor: 'Compact Travel Plug',
          BoxContents: 'Adapter / Cable / Pad Variants',
        },
        wholesalePrice: 240,
        groupPrices: {},
        priceVisibility: 'inherit',
        moq: 10,
        stockQuantity: 240,
        lowStockThreshold: 30,
        availabilityStatus: 'in_stock',
        isFeatured: true,
        isTrending: true,
        isNewArrival: true,
        published: true,
        enquiryCount: 0,
      },
      {
        id: 'ke-oth-grip-08',
        name: 'Magnetic Finger Ring Grip & Camera Lens Guard Kit',
        slug: 'magnetic-finger-ring-grip-lens-guard-kit',
        sku: 'KE-OTH-802',
        categoryId: 'other-accessories',
        categoryName: 'Other Mobile Accessories',
        subcategory: 'Phone Grips & Rings',
        description:
          'Snap-on magnetic ring kickstand paired with individual alloy camera lens protector rings for high-margin counter sales.',
        mainImage: 'svg:other-accessories',
        images: ['svg:other-accessories'],
        availableColors: ['Titanium Grey', 'Obsidian Black', 'Crimson Accent'],
        compatibleModels: ['MagSafe Cases', 'iPhone 14/15/16 Series'],
        specifications: {
          Material: 'Zinc Alloy Ring + Tempered Lens Ring',
          Attachment: 'Magnetic Snap-On',
          Display: 'Pegboard-Ready Retail Blister',
        },
        wholesalePrice: 72,
        groupPrices: {},
        priceVisibility: 'inherit',
        moq: 25,
        stockQuantity: 380,
        lowStockThreshold: 50,
        availabilityStatus: 'in_stock',
        isFeatured: false,
        isTrending: false,
        isNewArrival: true,
        published: true,
        enquiryCount: 0,
      },
    ];

    for (const prod of starterProducts) {
      batch.set(doc(db, 'products', prod.id), {
        ...prod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'inventory', prod.id), {
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        currentStock: prod.stockQuantity,
        lowStockThreshold: prod.lowStockThreshold,
        warehouseBin: 'Gaffar-Main',
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return {
      categoriesCount: DEFAULT_CATEGORIES.length,
      productsCount: starterProducts.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedStarterCatalog');
  }
}
