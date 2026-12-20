import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  Heart,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Send,
  X,
} from 'lucide-react';
import { ProductMedia } from '../components/CategoryVisual';
import { SEOHead } from '../components/SEOHead';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { buildProductWhatsAppMessage, buildWhatsAppUrl } from '../lib/brandTruth';
import { formatUserFriendlyError } from '../lib/firebase';
import { createWholesaleEnquiry, fetchProductBySlug } from '../lib/firestoreService';
import { formatINR, resolveProductPrice } from '../lib/pricing';
import { Product } from '../types';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { products, settings, addToCart, toggleWishlist, isWishlisted, showToast } = useStore();
  const { user, userProfile, isAdminSession } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(10);

  // Quick price request modal
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [reqName, setReqName] = useState(userProfile?.displayName || '');
  const [reqPhone, setReqPhone] = useState(userProfile?.phone || '');
  const [reqBusiness, setReqBusiness] = useState(userProfile?.businessName || '');
  const [reqCity, setReqCity] = useState(userProfile?.city || '');
  const [reqSubmitting, setReqSubmitting] = useState(false);

  useEffect(() => {
    if (!userProfile) return;
    setReqName((prev) => prev || userProfile.displayName || '');
    setReqPhone((prev) => prev || userProfile.phone || '');
    setReqBusiness((prev) => prev || userProfile.businessName || '');
    setReqCity((prev) => prev || userProfile.city || '');
  }, [userProfile]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const cached = products.find((p) => p.slug === slug || p.id === slug);
    if (cached) {
      setProduct(cached);
      setActiveImage(cached.mainImage || cached.images?.[0] || '');
      setSelectedColor(cached.availableColors?.[0] || '');
      setQuantity(cached.moq || 1);
      setLoading(false);
      return;
    }

    if (!slug) {
      setLoading(false);
      return;
    }

    fetchProductBySlug(slug)
      .then((found) => {
        if (!active) return;
        setProduct(found);
        if (found) {
          setActiveImage(found.mainImage || found.images?.[0] || '');
          setSelectedColor(found.availableColors?.[0] || '');
          setQuantity(found.moq || 1);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, products]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-6 aspect-[4/3] rounded-3xl bg-[#F5F5F5] animate-pulse" />
        <div className="lg:col-span-6 space-y-4">
          <div className="h-8 w-2/3 bg-[#F5F5F5] rounded-xl animate-pulse" />
          <div className="h-40 bg-[#F5F5F5] rounded-2xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#171717]">Product Not Found</h1>
        <p className="text-sm text-[#777777] mt-2">
          This wholesale item may have been unpublished or moved.
        </p>
        <Link
          to="/products"
          className="inline-block mt-6 px-6 py-3 rounded-xl bg-[#C81020] text-white text-sm font-semibold"
        >
          Back to Catalogue
        </Link>
      </div>
    );
  }

  const gallery = Array.from(
    new Set([product.mainImage, ...(product.images || [])].filter(Boolean)),
  );
  const priceInfo = resolveProductPrice(
    product,
    settings.pricingMode,
    userProfile,
    Boolean(user),
    isAdminSession,
  );

  const whatsappUrl = buildWhatsAppUrl(
    buildProductWhatsAppMessage({
      name: product.name,
      sku: product.sku,
      quantity,
      url: window.location.href,
    }),
    settings.whatsappNumber,
  );

  const handleRequestPriceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reqName.trim().length < 2) {
      showToast('Please enter your full name (at least 2 characters).');
      return;
    }
    if (reqPhone.replace(/\s+/g, '').length < 7) {
      showToast('Please enter a valid mobile number (at least 7 digits).');
      return;
    }
    setReqSubmitting(true);
    try {
      const enq = await createWholesaleEnquiry({
        userId: user?.emailVerified ? user.uid : null,
        source: 'product_page',
        fullName: reqName,
        mobileNumber: reqPhone,
        businessName: reqBusiness,
        city: reqCity,
        category: product.categoryName,
        approximateQuantity: `${quantity} pcs`,
        preferredContact: 'WhatsApp',
        message: `Price request for ${product.name} (SKU: ${product.sku}), Color: ${selectedColor || 'Any'}, Qty: ${quantity}`,
        items: [
          {
            productId: product.id,
            productName: product.name,
            sku: product.sku,
            imageUrl: product.mainImage,
            quantity,
            unitPrice: priceInfo.resolvedPrice,
            selectedColor,
          },
        ],
      });
      setQuoteModalOpen(false);
      showToast(`Price request ${enq.enquiryNumber} sent to Kavya Enterprises.`);
    } catch (err) {
      showToast(formatUserFriendlyError(err, 'Unable to send request.'));
    } finally {
      setReqSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
      <SEOHead
        title={`${product.name} (${product.sku}) – Wholesale | Kavya Enterprises`}
        description={
          product.description ||
          `Wholesale ${product.name} from Kavya Enterprises, Gaffar Market, Karol Bagh.`
        }
        product={product}
      />

      {/* Breadcrumbs */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#777777] mb-7">
        <Link to="/" className="hover:text-[#171717] transition-colors">
          Home
        </Link>
        <span>/</span>
        <Link to="/products" className="hover:text-[#171717] transition-colors">
          Products
        </Link>
        <span>/</span>
        <span>{product.categoryName}</span>
        <span>/</span>
        <span className="text-[#171717] font-semibold truncate">{product.name}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Gallery Left */}
        <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-36">
          <div className="aspect-[4/3] bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl overflow-hidden shadow-xs">
            <ProductMedia
              src={activeImage || gallery[0]}
              alt={product.name}
              fallbackLabel={product.name}
              className="w-full h-full object-cover"
            />
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {gallery.map((imgUrl, i) => (
                <button
                  key={`${imgUrl}-${i}`}
                  type="button"
                  onClick={() => setActiveImage(imgUrl)}
                  className={`w-20 h-20 rounded-2xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                    activeImage === imgUrl
                      ? 'border-[#C81020] shadow-xs'
                      : 'border-[#EAEAEA] hover:border-[#BDBDBD]'
                  }`}
                >
                  <ProductMedia src={imgUrl} alt={`${product.name} view ${i + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module Right */}
        <div className="lg:col-span-6 space-y-6">
          <div className="border-b border-[#EAEAEA] pb-6 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#777777]">
              <span className="font-bold uppercase tracking-wider text-[#C81020]">
                {product.categoryName}
              </span>
              {product.subcategory && (
                <>
                  <span>·</span>
                  <span>{product.subcategory}</span>
                </>
              )}
              <span>·</span>
              <span className="font-mono tabular-nums">SKU: {product.sku}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl lg:text-[2rem] font-extrabold text-[#171717] tracking-tight leading-tight">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                {product.availabilityStatus === 'out_of_stock'
                  ? 'Currently Out of Stock'
                  : product.availabilityStatus === 'low_stock'
                    ? 'Low Stock Available'
                    : 'Available for Wholesale'}
              </span>
              <span className="text-[#777777] tabular-nums">
                Minimum Order Quantity (MOQ):{' '}
                <strong className="text-[#171717] font-semibold">{product.moq} pcs</strong>
              </span>
            </div>
          </div>

          {/* Pricing Box */}
          <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-2xl p-5 sm:p-6">
            {priceInfo.canViewPrice && priceInfo.resolvedPrice !== null ? (
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <span className="text-xs font-medium text-[#777777] block mb-1">
                    {priceInfo.reasonLabel}
                  </span>
                  <span className="text-sm font-semibold text-[#777777] mr-1.5">Starting</span>
                  <span className="font-display text-3xl font-extrabold text-[#171717] tabular-nums tracking-tight">
                    {formatINR(priceInfo.resolvedPrice)}
                  </span>
                  <span className="text-sm text-[#777777]"> / piece</span>
                </div>
                <div className="text-right text-xs text-[#777777] tabular-nums">
                  <div>Est. for {quantity} pcs</div>
                  <div className="font-display text-lg font-bold text-[#171717] mt-0.5">
                    {formatINR(priceInfo.resolvedPrice * quantity)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#171717]">
                  <Lock className="w-4 h-4 text-[#C81020] shrink-0" />
                  <span>{priceInfo.reasonLabel}</span>
                </div>
                <div className="flex items-center gap-2">
                  {!user && (
                    <Link
                      to="/account"
                      className="px-4 py-2.5 rounded-xl bg-white border border-[#EAEAEA] text-xs font-semibold text-[#171717] hover:border-[#171717] transition-colors"
                    >
                      Trade Login
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setQuoteModalOpen(true)}
                    className="px-4 py-2.5 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A] transition-colors cursor-pointer"
                  >
                    Request Wholesale Price
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Color Selector */}
          {product.availableColors && product.availableColors.length > 0 && (
            <div>
              <span className="block text-xs font-semibold text-[#171717] mb-2.5">
                Available Colors:{' '}
                <span className="font-normal text-[#777777]">{selectedColor}</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {product.availableColors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      selectedColor === color
                        ? 'bg-[#171717] border-[#171717] text-white'
                        : 'bg-white border-[#EAEAEA] text-[#171717] hover:border-[#171717]'
                    }`}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="space-y-3.5">
            <div className="flex items-center gap-4">
              <span className="text-xs font-semibold text-[#171717]">Order Quantity:</span>
              <div className="inline-flex items-center border border-[#EAEAEA] rounded-xl bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) =>
                      Math.max(product.moq || 1, q - (product.moq >= 10 ? 5 : 1)),
                    )
                  }
                  aria-label="Decrease quantity"
                  className="w-10 h-10 flex items-center justify-center hover:bg-[#F5F5F5] cursor-pointer transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={product.moq || 1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="w-20 h-10 text-center text-sm font-bold tabular-nums focus:outline-none border-x border-[#EAEAEA]"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + (product.moq >= 10 ? 5 : 1))}
                  aria-label="Increase quantity"
                  className="w-10 h-10 flex items-center justify-center hover:bg-[#F5F5F5] cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={product.availabilityStatus === 'out_of_stock'}
                onClick={() => addToCart(product, quantity, selectedColor)}
                className="h-12 rounded-xl bg-[#C81020] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#A50D1A] disabled:bg-[#EAEAEA] disabled:text-[#777777] transition-colors cursor-pointer shadow-xs"
              >
                <ClipboardList className="w-4 h-4" />
                Add to Enquiry Cart
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-12 rounded-xl bg-[#171717] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-black transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Enquiry
              </a>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQuoteModalOpen(true)}
                className="flex-1 h-11 rounded-xl border border-[#EAEAEA] bg-white text-xs font-semibold text-[#171717] hover:border-[#171717] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Request Wholesale Price
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className="h-11 px-5 rounded-xl border border-[#EAEAEA] bg-white text-xs font-semibold text-[#171717] hover:border-[#C81020] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Heart
                  className={`w-3.5 h-3.5 ${isWishlisted(product.id) ? 'fill-[#C81020] text-[#C81020]' : ''}`}
                />
                {isWishlisted(product.id) ? 'Saved' : 'Wishlist'}
              </button>
            </div>
          </div>

          {/* Description */}
          {product.description && (
            <div className="pt-5 border-t border-[#EAEAEA]">
              <h2 className="font-display font-bold text-base text-[#171717] mb-2">
                Product Overview
              </h2>
              <p className="text-sm text-[#555555] leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>
          )}

          {/* Compatible Models */}
          {product.compatibleModels && product.compatibleModels.length > 0 && (
            <div className="pt-5 border-t border-[#EAEAEA]">
              <h2 className="font-display font-bold text-base text-[#171717] mb-2">
                Compatible Models
              </h2>
              <p className="text-sm text-[#555555] leading-relaxed">
                {product.compatibleModels.join(' · ')}
              </p>
            </div>
          )}

          {/* Specifications */}
          {product.specifications && Object.keys(product.specifications).length > 0 && (
            <div className="pt-5 border-t border-[#EAEAEA]">
              <h2 className="font-display font-bold text-base text-[#171717] mb-3">
                Specifications
              </h2>
              <div className="border border-[#EAEAEA] rounded-2xl overflow-hidden divide-y divide-[#EAEAEA]">
                {Object.entries(product.specifications).map(([key, val]) => (
                  <div key={key} className="grid grid-cols-3 text-sm">
                    <div className="bg-[#F5F5F5] px-4 py-3 font-medium text-[#666666]">{key}</div>
                    <div className="col-span-2 px-4 py-3 text-[#171717]">{val}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Request Wholesale Price Modal */}
      {quoteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#EAEAEA] rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#171717]">
                Request Wholesale Price
              </h3>
              <button
                type="button"
                onClick={() => setQuoteModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full hover:bg-[#F5F5F5] flex items-center justify-center text-[#777777] hover:text-[#171717] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#777777]">
              SKU: <span className="font-mono font-semibold text-[#171717]">{product.sku}</span> ·
              Qty: {quantity} pcs
            </p>
            <form onSubmit={handleRequestPriceSubmit} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={reqName}
                onChange={(e) => setReqName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
              <input
                type="tel"
                required
                placeholder="Mobile / WhatsApp Number *"
                value={reqPhone}
                onChange={(e) => setReqPhone(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
              <input
                type="text"
                placeholder="Business / Shop Name"
                value={reqBusiness}
                onChange={(e) => setReqBusiness(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
              <input
                type="text"
                placeholder="City"
                value={reqCity}
                onChange={(e) => setReqCity(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
              <button
                type="submit"
                disabled={reqSubmitting}
                className="w-full h-11 rounded-xl bg-[#C81020] text-white text-sm font-semibold hover:bg-[#A50D1A] transition-colors cursor-pointer"
              >
                {reqSubmitting ? 'Sending...' : 'Send Price Request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
