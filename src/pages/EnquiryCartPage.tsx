import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
} from 'lucide-react';
import { ProductMedia } from '../components/CategoryVisual';
import { SEOHead } from '../components/SEOHead';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { buildBulkCartWhatsAppMessage, buildWhatsAppUrl } from '../lib/brandTruth';
import { formatUserFriendlyError } from '../lib/firebase';
import { createWholesaleEnquiry, createWholesaleOrderRequest } from '../lib/firestoreService';
import { evaluateCoupon, formatINR, resolveProductPrice } from '../lib/pricing';

export function EnquiryCartPage() {
  const {
    cart,
    coupons,
    settings,
    updateCartQuantity,
    updateCartNotes,
    removeFromCart,
    clearCart,
    showToast,
  } = useStore();
  const { user, userProfile, isAdminSession, isApprovedWholesale } = useAuth();

  const [fullName, setFullName] = useState(userProfile?.displayName || '');
  const [mobileNumber, setMobileNumber] = useState(userProfile?.phone || '');
  const [businessName, setBusinessName] = useState(userProfile?.businessName || '');
  const [city, setCity] = useState(userProfile?.city || '');
  const [shippingAddress, setShippingAddress] = useState(userProfile?.address || '');
  const [generalNotes, setGeneralNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [couponStatusMsg, setCouponStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{
    type: 'enquiry' | 'order';
    refNumber: string;
    whatsappHref: string;
  } | null>(null);

  useEffect(() => {
    if (!userProfile) return;
    setFullName((prev) => prev || userProfile.displayName || '');
    setMobileNumber((prev) => prev || userProfile.phone || '');
    setBusinessName((prev) => prev || userProfile.businessName || '');
    setCity((prev) => prev || userProfile.city || '');
    setShippingAddress((prev) => prev || userProfile.address || '');
  }, [userProfile]);

  const linePricing = useMemo(() => {
    return cart.map((item) => {
      const resolved = resolveProductPrice(
        item.product,
        settings.pricingMode,
        userProfile,
        Boolean(user),
        isAdminSession,
      );
      return {
        item,
        unitPrice: resolved.canViewPrice ? resolved.resolvedPrice : null,
        lineTotal:
          resolved.canViewPrice && resolved.resolvedPrice !== null
            ? resolved.resolvedPrice * item.quantity
            : null,
      };
    });
  }, [cart, settings.pricingMode, userProfile, user, isAdminSession]);

  const allPricesVisible =
    linePricing.length > 0 && linePricing.every((lp) => lp.unitPrice !== null);

  const subtotal = useMemo(
    () => linePricing.reduce((acc, lp) => acc + (lp.lineTotal || 0), 0),
    [linePricing],
  );

  const totalUnits = useMemo(() => cart.reduce((acc, c) => acc + c.quantity, 0), [cart]);

  const appliedCoupon = useMemo(
    () => coupons.find((c) => c.code.toUpperCase() === appliedCouponCode.toUpperCase()) || null,
    [coupons, appliedCouponCode],
  );

  const couponEval = useMemo(() => {
    if (!appliedCoupon) return { valid: false, discount: 0, message: '' };
    return evaluateCoupon(
      appliedCoupon,
      subtotal,
      totalUnits,
      cart.map((c) => c.product.categoryId),
      isApprovedWholesale,
    );
  }, [appliedCoupon, subtotal, totalUnits, cart, isApprovedWholesale]);

  const finalEstimatedTotal = Math.max(0, subtotal - (couponEval.valid ? couponEval.discount : 0));

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCouponCode('');
      setCouponStatusMsg(null);
      return;
    }
    const found = coupons.find((c) => c.code.toUpperCase() === code);
    if (!found) {
      setAppliedCouponCode('');
      setCouponStatusMsg('Invalid or expired coupon code.');
      return;
    }
    const check = evaluateCoupon(
      found,
      subtotal,
      totalUnits,
      cart.map((c) => c.product.categoryId),
      isApprovedWholesale,
    );
    if (check.valid) {
      setAppliedCouponCode(found.code);
      setCouponStatusMsg(check.message);
    } else {
      setAppliedCouponCode('');
      setCouponStatusMsg(check.message);
    }
  };

  const cartWhatsAppHref = buildWhatsAppUrl(
    buildBulkCartWhatsAppMessage(
      cart.map((c) => ({
        name: c.product.name,
        sku: c.product.sku,
        quantity: c.quantity,
        color: c.selectedColor,
      })),
      generalNotes,
    ),
    settings.whatsappNumber,
  );

  const handleSubmitQuotation = async (mode: 'enquiry' | 'order') => {
    if (cart.length === 0) return;
    if (fullName.trim().length < 2) {
      showToast('Please enter your contact name (at least 2 characters).');
      return;
    }
    if (mobileNumber.replace(/\s+/g, '').length < 7) {
      showToast('Please enter a valid mobile / WhatsApp number (at least 7 digits).');
      return;
    }
    if (mode === 'order' && (!user || !user.emailVerified)) {
      showToast('Please sign in with a verified account to submit a wholesale order request.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'enquiry') {
        const created = await createWholesaleEnquiry({
          userId: user?.emailVerified ? user.uid : null,
          source: 'enquiry_cart',
          fullName,
          mobileNumber,
          businessName,
          city,
          category: cart[0]?.product.categoryName || 'Mixed Wholesale',
          approximateQuantity: `${totalUnits} pcs across ${cart.length} SKUs`,
          preferredContact: 'WhatsApp',
          message: generalNotes || 'Bulk quotation requested from Enquiry Cart.',
          items: linePricing.map(({ item, unitPrice }) => ({
            productId: item.product.id,
            productName: item.product.name,
            sku: item.product.sku,
            imageUrl: item.product.mainImage,
            quantity: item.quantity,
            unitPrice,
            selectedColor: item.selectedColor || '',
            notes: item.notes || '',
          })),
        });
        const wa = cartWhatsAppHref;
        clearCart();
        setSubmittedResult({
          type: 'enquiry',
          refNumber: created.enquiryNumber,
          whatsappHref: wa,
        });
      } else if (user) {
        const created = await createWholesaleOrderRequest({
          userId: user.uid,
          customerName: fullName,
          businessName: businessName || fullName,
          mobileNumber,
          city,
          shippingAddress: shippingAddress || city,
          items: linePricing.map(({ item, unitPrice }) => ({
            productId: item.product.id,
            productName: item.product.name,
            sku: item.product.sku,
            imageUrl: item.product.mainImage,
            quantity: item.quantity,
            unitPrice: unitPrice || 0,
            lineTotal: (unitPrice || 0) * item.quantity,
            selectedColor: item.selectedColor || '',
          })),
          couponCode: couponEval.valid && appliedCoupon ? appliedCoupon.code : '',
          discountAmount: couponEval.valid ? couponEval.discount : 0,
          estimatedTotal: finalEstimatedTotal,
          customerNotes: generalNotes,
        });
        const wa = cartWhatsAppHref;
        clearCart();
        setSubmittedResult({
          type: 'order',
          refNumber: created.orderNumber,
          whatsappHref: wa,
        });
      }
    } catch (err) {
      showToast(formatUserFriendlyError(err, 'Unable to submit request.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedResult) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <SEOHead
          title="Quotation Submitted | Kavya Enterprises"
          description="Your wholesale quotation request has been submitted to Kavya Enterprises."
        />
        <div className="bg-white border border-[#EAEAEA] rounded-3xl p-8 sm:p-12 text-center space-y-4 shadow-xs">
          <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717]">
            {submittedResult.type === 'order'
              ? 'Wholesale Order Request Submitted'
              : 'Wholesale Quotation Requested'}
          </h1>
          <p className="text-sm text-[#555555]">
            Reference Number:{' '}
            <span className="font-mono font-bold text-[#171717]">{submittedResult.refNumber}</span>
          </p>
          <p className="text-xs text-[#777777] max-w-md mx-auto leading-relaxed">
            {submittedResult.type === 'order'
              ? 'Your order request is now Pending Admin Confirmation. Stock and final dispatch pricing will be confirmed by our Gaffar Market team.'
              : 'Our team has received your item list and will send your wholesale quotation shortly.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
            <a
              href={submittedResult.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C81020] text-white text-sm font-semibold hover:bg-[#A50D1A]"
            >
              <MessageCircle className="w-4 h-4" />
              Share Summary on WhatsApp
            </a>
            <Link
              to="/products"
              className="px-5 py-3 rounded-xl border border-[#EAEAEA] text-sm font-semibold text-[#171717] hover:border-[#171717] transition-colors"
            >
              Continue Browsing
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
      <SEOHead
        title="Wholesale Enquiry Cart | Kavya Enterprises"
        description="Review selected SKUs, adjust wholesale quantities, and submit a combined quotation or bulk order request to Kavya Enterprises."
      />

      <div className="mb-8 pb-6 border-b border-[#EAEAEA]">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#171717] tracking-tight">
          Wholesale Enquiry Cart
        </h1>
        <p className="text-sm text-[#666666] mt-1.5">
          Adjust quantities, add item notes, and submit one combined bulk quotation request.
        </p>
      </div>

      {cart.length === 0 ? (
        <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl p-12 sm:p-16 text-center space-y-4">
          <ClipboardList className="w-12 h-12 text-[#777777] mx-auto" />
          <h2 className="font-display text-xl font-bold text-[#171717]">
            Your Enquiry Cart Is Empty
          </h2>
          <p className="text-sm text-[#777777] max-w-md mx-auto">
            Browse mobile covers, magnetic cases, stands, and charging accessories to build your
            wholesale quotation list.
          </p>
          <Link
            to="/products"
            className="inline-block px-7 py-3.5 rounded-xl bg-[#C81020] text-white text-sm font-semibold hover:bg-[#A50D1A] transition-colors"
          >
            Explore Wholesale Catalogue
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-7 space-y-4">
            {linePricing.map(({ item, unitPrice, lineTotal }) => (
              <div
                key={`${item.product.id}-${item.selectedColor || ''}`}
                className="bg-white border border-[#EAEAEA] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-5"
              >
                <Link
                  to={`/products/${item.product.slug}`}
                  className="w-full sm:w-32 aspect-[4/3] sm:aspect-square rounded-xl bg-[#F5F5F5] border border-[#EAEAEA] overflow-hidden shrink-0"
                >
                  <ProductMedia
                    src={item.product.mainImage}
                    alt={item.product.name}
                    className="w-full h-full object-cover"
                  />
                </Link>

                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        to={`/products/${item.product.slug}`}
                        className="font-display font-bold text-base text-[#171717] hover:text-[#C81020] transition-colors"
                      >
                        {item.product.name}
                      </Link>
                      <div className="text-xs text-[#777777] flex flex-wrap gap-2 mt-1">
                        <span className="font-mono">SKU: {item.product.sku}</span>
                        {item.selectedColor && (
                          <>
                            <span>·</span>
                            <span>Color: {item.selectedColor}</span>
                          </>
                        )}
                        <span>·</span>
                        <span>MOQ: {item.product.moq} pcs</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product.id, item.selectedColor)}
                      aria-label="Remove item"
                      className="p-2 rounded-lg text-[#777777] hover:bg-[#F5F5F5] hover:text-[#C81020] cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center border border-[#EAEAEA] rounded-xl overflow-hidden bg-white">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQuantity(
                            item.product.id,
                            item.selectedColor,
                            Math.max(1, item.quantity - 5),
                          )
                        }
                        className="w-9 h-9 flex items-center justify-center hover:bg-[#F5F5F5] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) =>
                          updateCartQuantity(
                            item.product.id,
                            item.selectedColor,
                            Math.max(1, Number(e.target.value) || 1),
                          )
                        }
                        className="w-16 h-9 text-center text-sm font-bold tabular-nums focus:outline-none border-x border-[#EAEAEA]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQuantity(
                            item.product.id,
                            item.selectedColor,
                            item.quantity + 5,
                          )
                        }
                        className="w-9 h-9 flex items-center justify-center hover:bg-[#F5F5F5] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right tabular-nums">
                      {unitPrice !== null && lineTotal !== null ? (
                        <>
                          <div className="text-xs text-[#777777]">
                            Starting {formatINR(unitPrice)} / pc
                          </div>
                          <div className="font-display text-base font-extrabold text-[#171717]">
                            {formatINR(lineTotal)}
                          </div>
                        </>
                      ) : (
                        <span className="text-xs font-semibold text-[#C81020]">
                          Quotation on Request
                        </span>
                      )}
                    </div>
                  </div>

                  <input
                    type="text"
                    value={item.notes || ''}
                    onChange={(e) =>
                      updateCartNotes(item.product.id, item.selectedColor, e.target.value)
                    }
                    placeholder="Add model split or packaging notes for this SKU..."
                    className="w-full h-9 px-3 rounded-xl bg-[#F5F5F5] border border-[#EAEAEA] text-xs focus:outline-none focus:bg-white focus:border-[#171717]"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Summary & Submission Form */}
          <div className="lg:col-span-5 bg-white border border-[#EAEAEA] rounded-3xl p-6 sm:p-7 space-y-5 lg:sticky lg:top-36 shadow-xs">
            <h2 className="font-display text-xl font-extrabold text-[#171717]">
              Quotation Summary
            </h2>

            <div className="space-y-2.5 text-sm border-b border-[#EAEAEA] pb-4 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#777777]">Total SKUs</span>
                <span className="font-semibold text-[#171717]">{cart.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#777777]">Total Units</span>
                <span className="font-semibold text-[#171717]">{totalUnits} pcs</span>
              </div>
              {allPricesVisible && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#777777]">Estimated Subtotal</span>
                    <span className="font-semibold text-[#171717]">{formatINR(subtotal)}</span>
                  </div>
                  {couponEval.valid && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Offer Discount ({appliedCoupon?.code})</span>
                      <span>-{formatINR(couponEval.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-extrabold pt-2.5 border-t border-[#EAEAEA]">
                    <span>Estimated Total</span>
                    <span>{formatINR(finalEstimatedTotal)}</span>
                  </div>
                </>
              )}
            </div>

            {/* Coupon Input */}
            {allPricesVisible && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Wholesale offer code"
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#EAEAEA] text-xs uppercase focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 h-10 rounded-xl bg-[#171717] text-white text-xs font-semibold hover:bg-black cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {couponStatusMsg && (
                  <p
                    className={`text-xs ${couponEval.valid ? 'text-emerald-700' : 'text-[#C81020]'}`}
                  >
                    {couponStatusMsg}
                  </p>
                )}
              </div>
            )}

            {/* Buyer Contact Details */}
            <div className="space-y-3">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contact Person Name *"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
              <input
                type="tel"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="Mobile / WhatsApp Number *"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Shop / Business Name"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                />
              </div>
              <input
                type="text"
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Delivery / Dispatch Address (optional)"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
              <textarea
                rows={2}
                value={generalNotes}
                onChange={(e) => setGeneralNotes(e.target.value)}
                placeholder="Preferred courier, GST billing note, or general instructions..."
                className="w-full p-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmitQuotation('enquiry')}
                className="w-full h-12 rounded-xl bg-[#C81020] text-white text-sm font-semibold hover:bg-[#A50D1A] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Request Wholesale Quotation'}
              </button>

              {user?.emailVerified ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSubmitQuotation('order')}
                  className="w-full h-11 rounded-xl bg-[#171717] text-white text-sm font-semibold hover:bg-black disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Submit Bulk Order Request
                </button>
              ) : (
                <Link
                  to="/account"
                  className="w-full h-11 rounded-xl border border-[#EAEAEA] text-xs font-semibold text-[#171717] inline-flex items-center justify-center hover:border-[#171717] transition-colors"
                >
                  Sign In to Submit Trackable Bulk Order Request
                </Link>
              )}

              <a
                href={cartWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 rounded-xl border border-[#EAEAEA] text-xs font-semibold text-[#171717] hover:border-[#C81020] hover:text-[#C81020] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Share Enquiry Cart on WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
