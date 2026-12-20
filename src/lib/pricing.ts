import { Coupon, Product, PricingMode, UserProfile } from '../types';

export interface PriceVisibilityResult {
  canViewPrice: boolean;
  resolvedPrice: number | null;
  reasonLabel: string;
}

export function resolveProductPrice(
  product: Product,
  globalMode: PricingMode,
  userProfile: UserProfile | null,
  isSignedIn: boolean,
  isAdmin: boolean,
): PriceVisibilityResult {
  if (product.priceVisibility === 'request_only') {
    if (isAdmin) {
      return {
        canViewPrice: true,
        resolvedPrice: product.wholesalePrice,
        reasonLabel: 'Admin view (Request Only for buyers)',
      };
    }
    return {
      canViewPrice: false,
      resolvedPrice: null,
      reasonLabel: 'Request Wholesale Price',
    };
  }

  const effectiveMode: PricingMode =
    product.priceVisibility === 'inherit' ? globalMode : product.priceVisibility;

  let allowed = false;
  let reasonLabel = 'Wholesale Price';

  if (isAdmin) {
    allowed = true;
  } else if (effectiveMode === 'public') {
    allowed = true;
  } else if (effectiveMode === 'login_required') {
    allowed = isSignedIn;
    if (!allowed) reasonLabel = 'Login to View Trade Price';
  } else if (effectiveMode === 'approved_wholesale') {
    allowed = Boolean(
      isSignedIn &&
        userProfile &&
        userProfile.role === 'wholesale' &&
        userProfile.wholesaleStatus === 'approved' &&
        userProfile.accountStatus === 'active',
    );
    if (!allowed) {
      reasonLabel = isSignedIn ? 'Approved Wholesale Accounts Only' : 'Wholesale Login Required';
    }
  }

  if (!allowed) {
    return {
      canViewPrice: false,
      resolvedPrice: null,
      reasonLabel,
    };
  }

  const groupKey = userProfile?.customerGroup;
  const groupOverride =
    groupKey && product.groupPrices && typeof product.groupPrices[groupKey] === 'number'
      ? product.groupPrices[groupKey]
      : null;

  return {
    canViewPrice: true,
    resolvedPrice: groupOverride !== null ? groupOverride : product.wholesalePrice,
    reasonLabel: groupOverride !== null ? `${groupKey} Trade Price` : 'Wholesale Price',
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function evaluateCoupon(
  coupon: Coupon,
  subtotal: number,
  totalQuantity: number,
  categoryIds: string[],
  isApprovedWholesale: boolean,
): { valid: boolean; discount: number; message: string } {
  if (!coupon.isActive) {
    return { valid: false, discount: 0, message: 'This coupon is currently inactive.' };
  }
  if (coupon.expiresAt) {
    const exp = new Date(coupon.expiresAt);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
      return { valid: false, discount: 0, message: 'This offer has expired.' };
    }
  }
  if (coupon.wholesaleOnly && !isApprovedWholesale) {
    return {
      valid: false,
      discount: 0,
      message: 'This offer is valid only for admin-approved wholesale accounts.',
    };
  }
  if (coupon.categoryId && !categoryIds.includes(coupon.categoryId)) {
    return {
      valid: false,
      discount: 0,
      message: 'No eligible items from the required category are in your cart.',
    };
  }
  if (coupon.minOrderAmount > 0 && subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      discount: 0,
      message: `Minimum order value of ${formatINR(coupon.minOrderAmount)} required.`,
    };
  }
  if (coupon.minQuantity > 0 && totalQuantity < coupon.minQuantity) {
    return {
      valid: false,
      discount: 0,
      message: `Minimum total quantity of ${coupon.minQuantity} units required.`,
    };
  }

  const discount =
    coupon.discountType === 'percentage'
      ? Math.round((subtotal * Math.min(coupon.discountValue, 90)) / 100)
      : Math.min(coupon.discountValue, subtotal);

  return {
    valid: true,
    discount,
    message: `Applied ${coupon.code}: ${coupon.title}`,
  };
}
