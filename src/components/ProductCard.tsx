import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Heart, Lock, Plus, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { formatINR, resolveProductPrice } from '../lib/pricing';
import { Product } from '../types';
import { ProductMedia } from './CategoryVisual';

interface ProductCardProps {
  product: Product;
}

const AVAILABILITY_META: Record<
  Product['availabilityStatus'],
  { label: string; colorClass: string; icon: React.ReactNode }
> = {
  in_stock: {
    label: 'In Stock',
    colorClass: 'text-emerald-700',
    icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
  },
  low_stock: {
    label: 'Low Stock',
    colorClass: 'text-amber-700',
    icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
  },
  out_of_stock: {
    label: 'Out of Stock',
    colorClass: 'text-red-700',
    icon: <XCircle className="w-3.5 h-3.5 shrink-0" />,
  },
  made_to_order: {
    label: 'Bulk Order',
    colorClass: 'text-[#171717]',
    icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
  },
};

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { settings, addToCart, toggleWishlist, isWishlisted } = useStore();
  const { user, userProfile, isAdminSession } = useAuth();

  const priceInfo = resolveProductPrice(
    product,
    settings.pricingMode,
    userProfile,
    Boolean(user),
    isAdminSession,
  );
  const avail = AVAILABILITY_META[product.availabilityStatus] || AVAILABILITY_META.in_stock;
  const saved = isWishlisted(product.id);

  return (
    <article className="group card-elevated bg-white border border-[#EAEAEA] rounded-2xl overflow-hidden flex flex-col h-full">
      {/* Uniform Studio Media Container */}
      <div className="relative aspect-[4/3] bg-[#F5F5F5] border-b border-[#EAEAEA]/70 overflow-hidden">
        <Link to={`/products/${product.slug}`} className="block w-full h-full">
          <ProductMedia
            src={product.mainImage || product.images?.[0]}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
          />
        </Link>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
          className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center border shadow-xs transition-all cursor-pointer ${
            saved
              ? 'bg-[#C81020] border-[#C81020] text-white scale-105'
              : 'bg-white/95 border-[#EAEAEA] text-[#171717] hover:border-[#C81020] hover:text-[#C81020]'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
        </button>

        {product.isNewArrival ? (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#171717] text-white text-[10px] font-semibold uppercase tracking-wider">
            New Arrival
          </span>
        ) : product.isTrending ? (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#C81020] text-white text-[10px] font-semibold uppercase tracking-wider">
            Popular
          </span>
        ) : null}
      </div>

      {/* Structured Card Content */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-1.5 text-[11px] text-[#777777] truncate mb-1.5">
          <span className="truncate font-medium">{product.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums shrink-0">{product.sku}</span>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="font-display font-semibold text-[15px] leading-[1.35] text-[#171717] hover:text-[#C81020] transition-colors line-clamp-2 min-h-[2.55rem]"
        >
          {product.name}
        </Link>

        <div className="flex items-center justify-between gap-2 text-xs pt-2.5 pb-3">
          <span className={`inline-flex items-center gap-1 font-medium ${avail.colorClass}`}>
            {avail.icon}
            {avail.label}
          </span>
          <span className="text-[#777777] font-medium tabular-nums shrink-0">
            MOQ: <strong className="text-[#171717] font-semibold">{product.moq}</strong> pcs
          </span>
        </div>

        <div className="pt-3 mt-auto border-t border-[#F0F0F0] space-y-3">
          <div className="min-h-[34px] flex items-center justify-between gap-2">
            {priceInfo.canViewPrice && priceInfo.resolvedPrice !== null ? (
              <div className="flex items-baseline gap-1 tabular-nums flex-wrap">
                <span className="text-[11px] font-semibold text-[#777777]">Starting</span>
                <span className="font-display text-lg font-extrabold text-[#171717] tracking-tight">
                  {formatINR(priceInfo.resolvedPrice)}
                </span>
                <span className="text-xs font-medium text-[#777777]">/ pc</span>
              </div>
            ) : (
              <Link
                to={`/products/${product.slug}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C81020] hover:underline"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                {priceInfo.reasonLabel}
              </Link>
            )}
          </div>

          <button
            type="button"
            disabled={product.availabilityStatus === 'out_of_stock'}
            onClick={() => addToCart(product, product.moq)}
            className="w-full h-10 rounded-xl bg-[#171717] text-white text-xs font-semibold tracking-wide inline-flex items-center justify-center gap-1.5 hover:bg-[#C81020] disabled:bg-[#F0F0F0] disabled:text-[#999999] transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            Add to Enquiry Cart
          </button>
        </div>
      </div>
    </article>
  );
};
