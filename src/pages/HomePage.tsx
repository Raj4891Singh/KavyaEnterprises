import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeIndianRupee,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  ShieldCheck,
  Store,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { buildGeneralWhatsAppMessage, buildWhatsAppUrl } from '../lib/brandTruth';
import { formatUserFriendlyError } from '../lib/firebase';
import { createWholesaleEnquiry } from '../lib/firestoreService';
import { ProductMedia } from '../components/CategoryVisual';
import { HeroProductShowcase } from '../components/HeroProductShowcase';
import { ProductCard } from '../components/ProductCard';
import { SEOHead } from '../components/SEOHead';

function renderTwoToneHeading(heading: string) {
  const trimmed = heading.trim();
  const dotIdx = trimmed.indexOf('.');
  if (dotIdx > 0 && dotIdx < trimmed.length - 1) {
    const first = trimmed.slice(0, dotIdx + 1);
    const second = trimmed.slice(dotIdx + 1).trim();
    return (
      <>
        <span className="block text-[#171717]">{first}</span>
        <span className="block text-[#C81020]">{second}</span>
      </>
    );
  }
  return trimmed;
}

export function HomePage() {
  const { categories, products, homepageContent, settings, testimonials, loadingStore, showToast } =
    useStore();
  const { user, userProfile, isAdminSession } = useAuth();
  const arrivalsScrollRef = useRef<HTMLDivElement | null>(null);

  // Trending product filters
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('all');
  const [quickTag, setQuickTag] = useState<'all' | 'trending' | 'new'>('all');

  // Wholesale enquiry form
  const [fullName, setFullName] = useState(userProfile?.displayName || '');
  const [mobileNumber, setMobileNumber] = useState(userProfile?.phone || '');
  const [businessName, setBusinessName] = useState(userProfile?.businessName || '');
  const [city, setCity] = useState(userProfile?.city || '');
  const [enquiryCategory, setEnquiryCategory] = useState(
    categories[0]?.name || 'Mobile Covers & Cases',
  );
  const [approximateQuantity, setApproximateQuantity] = useState('');
  const [preferredContact, setPreferredContact] = useState<'WhatsApp' | 'Phone Call' | 'Email'>(
    'WhatsApp',
  );
  const [message, setMessage] = useState('');
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [submittedEnquiryNumber, setSubmittedEnquiryNumber] = useState<string | null>(null);

  useEffect(() => {
    if (!userProfile) return;
    setFullName((prev) => prev || userProfile.displayName || '');
    setMobileNumber((prev) => prev || userProfile.phone || '');
    setBusinessName((prev) => prev || userProfile.businessName || '');
    setCity((prev) => prev || userProfile.city || '');
  }, [userProfile]);

  useEffect(() => {
    if (categories.length > 0 && !enquiryCategory) {
      setEnquiryCategory(categories[0].name);
    }
  }, [categories, enquiryCategory]);

  const filteredTrending = useMemo(() => {
    return products
      .filter((p) => {
        if (selectedCategory !== 'all' && p.categoryId !== selectedCategory) return false;
        if (availabilityFilter !== 'all' && p.availabilityStatus !== availabilityFilter)
          return false;
        if (quickTag === 'trending' && !p.isTrending) return false;
        if (quickTag === 'new' && !p.isNewArrival) return false;
        return true;
      })
      .slice(0, 8);
  }, [products, selectedCategory, availabilityFilter, quickTag]);

  const newArrivals = useMemo(() => {
    const flagged = products.filter((p) => p.isNewArrival);
    return flagged.length > 0 ? flagged.slice(0, 10) : products.slice(0, 8);
  }, [products]);

  const scrollArrivals = (direction: 'left' | 'right') => {
    if (!arrivalsScrollRef.current) return;
    arrivalsScrollRef.current.scrollBy({
      left: direction === 'left' ? -320 : 320,
      behavior: 'smooth',
    });
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast('Please enter your full name (at least 2 characters).');
      return;
    }
    if (mobileNumber.replace(/\s+/g, '').length < 7) {
      showToast('Please enter a valid mobile number (at least 7 digits).');
      return;
    }
    setSubmittingEnquiry(true);
    try {
      const created = await createWholesaleEnquiry({
        userId: user?.emailVerified ? user.uid : null,
        source: 'homepage_form',
        fullName,
        mobileNumber,
        businessName,
        city,
        category: enquiryCategory,
        approximateQuantity,
        preferredContact,
        message,
        items: [],
      });
      setSubmittedEnquiryNumber(created.enquiryNumber);
      setMessage('');
      setApproximateQuantity('');
      showToast(`Enquiry ${created.enquiryNumber} submitted successfully.`);
    } catch (err) {
      showToast(
        formatUserFriendlyError(err, 'Unable to submit enquiry. Please try WhatsApp.'),
      );
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  const whatsappDirectUrl = buildWhatsAppUrl(
    buildGeneralWhatsAppMessage(),
    settings.whatsappNumber,
  );

  return (
    <div>
      <SEOHead
        title="Kavya Enterprises – B2B Wholesale Mobile Accessories | Gaffar Market, Karol Bagh"
        description="Your Trusted Wholesale Partner for Mobile Accessories. Importer & wholesaler of mobile covers, magnetic cases, leather cases, stands, and charging accessories in Gaffar Market, New Delhi."
      />

      {/* D. Hero Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-10 lg:pt-8 lg:pb-12">
        <div className="relative bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs">
          {/* Left Content */}
          <div className="lg:col-span-6 p-7 sm:p-11 lg:p-14 flex flex-col justify-center">
            <div className="text-[11px] font-bold tracking-[0.14em] text-[#C81020] uppercase mb-3">
              {homepageContent.heroEyebrow}
            </div>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-[#171717] tracking-[-0.025em] leading-[1.06] mb-5 [text-wrap:balance]">
              {renderTwoToneHeading(homepageContent.heroHeading)}
            </h1>
            <p className="text-sm sm:text-base text-[#555555] leading-relaxed max-w-lg mb-8">
              {homepageContent.heroDescription}
            </p>

            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#C81020] text-white text-sm font-semibold hover:bg-[#A50D1A] transition-colors shadow-xs"
              >
                {homepageContent.heroPrimaryCta}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#wholesale-enquiry"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-[#E2E2E2] text-[#171717] text-sm font-semibold hover:border-[#171717] transition-colors"
              >
                {homepageContent.heroSecondaryCta}
              </a>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E6E6E6] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#666666]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#171717]">
                <MapPin className="w-3.5 h-3.5 text-[#C81020]" />
                Gaffar Market, Karol Bagh
              </span>
              <span aria-hidden="true" className="text-[#CCCCCC]">
                ·
              </span>
              <span>Retailers & Bulk Buyers Welcome</span>
              <span aria-hidden="true" className="text-[#CCCCCC]">
                ·
              </span>
              <span>Direct Trade Enquiries</span>
            </div>
          </div>

          {/* Right Animated Studio Showcase */}
          <HeroProductShowcase
            imageUrl={homepageContent.heroImageUrl}
            alt="Kavya Enterprises wholesale mobile covers, magnetic cases, stands, and charging accessories"
          />
        </div>
      </section>

      {/* E. Product Category Section (8 Visual Category Cards) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717] tracking-tight">
              Explore Our Categories
            </h2>
            <p className="text-sm text-[#777777] mt-1.5">
              Everything your mobile accessories business needs, organized by trade category.
            </p>
          </div>
          <Link
            to="/products"
            className="text-sm font-semibold text-[#C81020] hover:underline inline-flex items-center gap-1.5 shrink-0"
          >
            View All Categories
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {categories.slice(0, 8).map((cat) => (
            <Link
              key={cat.id}
              to={`/category/${cat.slug}`}
              className="group card-elevated bg-white border border-[#EAEAEA] rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#F5F5F5] border-b border-[#EAEAEA]/70 overflow-hidden">
                <ProductMedia
                  src={cat.imageUrl}
                  alt={cat.name}
                  fallbackLabel={cat.name}
                  className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-4 sm:p-5 flex-1 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-[15px] text-[#171717] group-hover:text-[#C81020] transition-colors truncate">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-[#777777] mt-1 line-clamp-1">{cat.description}</p>
                </div>
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-full bg-[#C81020] text-white flex items-center justify-center shrink-0 group-hover:bg-[#171717] transition-colors"
                >
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* F. Trending Wholesale Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717] tracking-tight">
              Trending Wholesale Products
            </h2>
            <p className="text-sm text-[#777777] mt-1.5">
              Fast-moving mobile accessories available for bulk and retail restocking.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center p-1 bg-[#F5F5F5] border border-[#EAEAEA] rounded-xl">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'trending', label: 'Popular' },
                  { id: 'new', label: 'New Arrivals' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQuickTag(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    quickTag === tab.id
                      ? 'bg-white text-[#171717] shadow-xs'
                      : 'text-[#777777] hover:text-[#171717]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-10 px-3.5 rounded-xl bg-white border border-[#EAEAEA] text-xs font-medium text-[#171717] focus:outline-none focus:border-[#171717]"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by availability"
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              className="h-10 px-3.5 rounded-xl bg-white border border-[#EAEAEA] text-xs font-medium text-[#171717] focus:outline-none focus:border-[#171717]"
            >
              <option value="all">Any Availability</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="made_to_order">Bulk Order</option>
            </select>
          </div>
        </div>

        {loadingStore ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-2xl h-84 animate-pulse"
              />
            ))}
          </div>
        ) : filteredTrending.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredTrending.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl p-10 text-center">
            <Package className="w-10 h-10 text-[#777777] mx-auto mb-3" />
            <h3 className="font-display text-lg font-bold text-[#171717]">
              {products.length === 0
                ? 'Wholesale Catalogue Is Being Updated'
                : 'No Products Match Selected Filters'}
            </h3>
            <p className="text-sm text-[#777777] mt-1 max-w-md mx-auto">
              {products.length === 0
                ? 'Connect with Kavya Enterprises on WhatsApp for our latest wholesale stock list, or sign in as Admin to add products.'
                : 'Try resetting your category or availability filters to browse available wholesale items.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {products.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setAvailabilityFilter('all');
                    setQuickTag('all');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#171717] text-white text-xs font-semibold hover:bg-[#C81020] transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              ) : (
                <>
                  <a
                    href={whatsappDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Request Stock List on WhatsApp
                  </a>
                  {isAdminSession && (
                    <Link
                      to="/admin"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#171717] text-white text-xs font-semibold hover:bg-black transition-colors"
                    >
                      Open Admin Dashboard
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        <div className="mt-7 flex justify-end">
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#EAEAEA] bg-white text-xs font-semibold text-[#171717] hover:border-[#171717] transition-colors"
          >
            Browse Full Catalogue
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* G. Why Choose Kavya Enterprises */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {[
            {
              icon: <BadgeIndianRupee className="w-5 h-5 text-[#C81020]" />,
              title: 'Competitive Wholesale Pricing',
              desc: 'Trade pricing structured for retail stores, dealers, and bulk buyers.',
            },
            {
              icon: <Layers className="w-5 h-5 text-[#C81020]" />,
              title: 'Diverse Product Range',
              desc: 'Mobile covers, magnetic cases, leather cases, stands, and charging gear.',
            },
            {
              icon: <Truck className="w-5 h-5 text-[#C81020]" />,
              title: 'Business-Focused Supply',
              desc: 'Dedicated bulk enquiry cart and flexible MOQ across product lines.',
            },
            {
              icon: <MessageCircle className="w-5 h-5 text-[#C81020]" />,
              title: 'Direct Business Communication',
              desc: 'Direct coordination on WhatsApp and phone with our Karol Bagh desk.',
            },
          ].map((feat) => (
            <div key={feat.title} className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-2xl bg-white border border-[#EAEAEA] shadow-2xs flex items-center justify-center shrink-0">
                {feat.icon}
              </div>
              <div>
                <h3 className="font-display font-bold text-sm text-[#171717] leading-snug">
                  {feat.title}
                </h3>
                <p className="text-xs text-[#666666] mt-1 leading-relaxed">{feat.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* H. Fresh Arrivals (Horizontally Scrollable Carousel) */}
      {newArrivals.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
          <div className="flex items-end justify-between gap-4 mb-7">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717] tracking-tight">
                Fresh Arrivals
              </h2>
              <p className="text-sm text-[#777777] mt-1.5">
                Explore the latest additions to our mobile accessories collection.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden sm:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollArrivals('left')}
                  aria-label="Scroll left"
                  className="w-9 h-9 rounded-full border border-[#EAEAEA] bg-white text-[#171717] flex items-center justify-center hover:border-[#171717] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollArrivals('right')}
                  aria-label="Scroll right"
                  className="w-9 h-9 rounded-full border border-[#EAEAEA] bg-white text-[#171717] flex items-center justify-center hover:border-[#171717] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <Link
                to="/products?filter=new"
                className="text-sm font-semibold text-[#C81020] hover:underline inline-flex items-center gap-1"
              >
                See All
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div
            ref={arrivalsScrollRef}
            className="flex gap-5 overflow-x-auto pb-3 snap-x no-scrollbar"
          >
            {newArrivals.map((product) => (
              <div
                key={product.id}
                className="min-w-[265px] max-w-[285px] shrink-0 snap-start flex flex-col"
              >
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* I. Dual Wholesale Promotional & Direct Desk Row */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 bg-[#C81020] text-white rounded-3xl p-8 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-2.5 max-w-xl">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/80">
                Bulk & Dealer Sourcing
              </span>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                {homepageContent.promoBannerHeading}
              </h2>
              <p className="text-sm sm:text-base text-white/90 leading-relaxed">
                {homepageContent.promoBannerText}
              </p>
            </div>
            <div>
              <a
                href="#wholesale-enquiry"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white text-[#C81020] text-sm font-bold hover:bg-[#F5F5F5] transition-colors shadow-xs"
              >
                {homepageContent.promoBannerCta}
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl p-8 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-2.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C81020]">
                Direct Karol Bagh Desk
              </span>
              <h3 className="font-display text-2xl font-extrabold text-[#171717] tracking-tight">
                Quick WhatsApp Stock & Rate Sheet
              </h3>
              <p className="text-sm text-[#555555] leading-relaxed">
                Message our Gaffar Market wholesale team for current stock photographs, colour
                availability, and bulk quantity rates.
              </p>
            </div>

            <div className="space-y-3">
              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#171717] text-white text-sm font-semibold hover:bg-[#C81020] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chat on WhatsApp (+91 {settings.whatsappNumber.replace(/^91/, '')})
              </a>
              <div className="flex items-center justify-center gap-2 text-xs text-[#666666]">
                <Clock className="w-3.5 h-3.5 text-[#C81020]" />
                <span>{settings.businessHours}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* J. Who We Serve */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
        <div className="mb-7">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717] tracking-tight">
            Who We Serve
          </h2>
          <p className="text-sm text-[#777777] mt-1.5">
            Built for trade buyers seeking reliable stock availability and transparent
            communication.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { label: 'Retail Store Owners', icon: <Store className="w-5 h-5 text-[#C81020]" /> },
            {
              label: 'Mobile Accessories Dealers',
              icon: <Building2 className="w-5 h-5 text-[#C81020]" />,
            },
            { label: 'Resellers', icon: <TrendingUp className="w-5 h-5 text-[#C81020]" /> },
            { label: 'Distributors', icon: <Truck className="w-5 h-5 text-[#C81020]" /> },
            { label: 'Bulk Buyers', icon: <Package className="w-5 h-5 text-[#C81020]" /> },
            { label: 'Online Sellers', icon: <Users className="w-5 h-5 text-[#C81020]" /> },
          ].map((segment) => (
            <div
              key={segment.label}
              className="bg-white border border-[#EAEAEA] hover:border-[#D4D4D4] transition-colors rounded-2xl p-5 flex flex-col items-start gap-3.5"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F5F5F5] border border-[#EAEAEA] flex items-center justify-center">
                {segment.icon}
              </div>
              <span className="font-display font-semibold text-sm text-[#171717] leading-snug">
                {segment.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* K. About Us + L. Verified Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C81020]">
              Gaffar Market · Karol Bagh · New Delhi
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717] tracking-tight mt-2.5 mb-4">
              {homepageContent.aboutHeading}
            </h2>
            <p className="text-sm sm:text-base text-[#555555] leading-relaxed mb-6">
              {homepageContent.aboutBody}
            </p>
          </div>

          <div className="space-y-4 pt-4 border-t border-[#E6E6E6]">
            <div className="space-y-2.5 text-sm text-[#171717]">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C81020] shrink-0 mt-1" />
                <span>{settings.address}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#C81020] shrink-0" />
                <span className="tabular-nums">
                  {settings.phoneNumber} · {settings.businessHours}
                </span>
              </p>
            </div>
            <Link
              to="/about"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C81020] hover:underline"
            >
              Learn More About Kavya Enterprises
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#EAEAEA] rounded-3xl p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#171717] tracking-tight">
                  Partner Feedback
                </h2>
                <p className="text-xs text-[#777777] mt-1">
                  Verified trade feedback approved by Kavya Enterprises.
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[#F5F5F5] border border-[#EAEAEA] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-[#C81020]" />
              </div>
            </div>

            {testimonials.length > 0 ? (
              <div className="space-y-4">
                {testimonials.slice(0, 3).map((rev) => (
                  <div
                    key={rev.id}
                    className="p-5 rounded-2xl bg-[#F5F5F5] border border-[#EAEAEA] space-y-2"
                  >
                    <p className="text-sm text-[#171717] leading-relaxed">“{rev.quote}”</p>
                    <div className="text-xs text-[#777777] flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[#171717]">{rev.authorName}</span>
                      {rev.role && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{rev.role}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{rev.businessName}</span>
                      {rev.city && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{rev.city}</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-[#F5F5F5] border border-[#EAEAEA] text-sm text-[#555555] leading-relaxed">
                We publish only genuine trade reviews verified by our team. Connect directly with
                our wholesale desk via WhatsApp or the enquiry form below to discuss stock samples
                and bulk requirements.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* M. Wholesale Enquiry Section */}
      <section id="wholesale-enquiry" className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-16">
        <div className="bg-white border border-[#EAEAEA] rounded-3xl p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 shadow-xs">
          <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C81020]">
                Direct Trade Desk
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717] tracking-tight">
                Submit a Wholesale Enquiry
              </h2>
              <p className="text-sm text-[#555555] leading-relaxed">
                Share your shop or distribution requirements. Our Gaffar Market team responds
                promptly with availability and trade rates.
              </p>
            </div>

            <div className="space-y-3 text-sm text-[#171717]">
              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3.5 p-4 rounded-2xl bg-[#F5F5F5] border border-[#EAEAEA] hover:border-[#C81020] transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-white border border-[#EAEAEA] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5 text-[#C81020]" />
                </div>
                <div>
                  <div className="font-semibold">WhatsApp Wholesale Desk</div>
                  <div className="text-xs text-[#777777] tabular-nums">
                    +91 {settings.whatsappNumber.replace(/^91/, '')}
                  </div>
                </div>
              </a>
              <a
                href={`tel:${settings.phoneNumber.replace(/\s+/g, '')}`}
                className="flex items-center gap-3.5 p-4 rounded-2xl bg-[#F5F5F5] border border-[#EAEAEA] hover:border-[#171717] transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-white border border-[#EAEAEA] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5 text-[#171717]" />
                </div>
                <div>
                  <div className="font-semibold">Call Office Desk</div>
                  <div className="text-xs text-[#777777] tabular-nums">{settings.phoneNumber}</div>
                </div>
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            {submittedEnquiryNumber ? (
              <div className="h-full bg-[#F5F5F5] border border-[#EAEAEA] rounded-2xl p-8 flex flex-col items-center justify-center text-center space-y-4">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h3 className="font-display text-xl font-bold text-[#171717]">
                  Wholesale Enquiry Received
                </h3>
                <p className="text-sm text-[#555555]">
                  Reference ID:{' '}
                  <span className="font-mono font-bold text-[#171717]">
                    {submittedEnquiryNumber}
                  </span>
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <a
                    href={buildWhatsAppUrl(
                      `Hello Kavya Enterprises, I just submitted wholesale enquiry ${submittedEnquiryNumber} from ${businessName || fullName} (${city || 'India'}).`,
                      settings.whatsappNumber,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C81020] text-white text-sm font-semibold hover:bg-[#A50D1A]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Follow Up on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => setSubmittedEnquiryNumber(null)}
                    className="px-5 py-2.5 rounded-xl bg-white border border-[#EAEAEA] text-sm font-semibold text-[#171717] cursor-pointer"
                  >
                    Submit Another Enquiry
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleEnquirySubmit}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1.5">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1.5">
                    Business / Shop Name
                  </label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Shop or agency name"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1.5">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g., New Delhi, Jaipur, Lucknow"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1.5">
                    Product Category
                  </label>
                  <select
                    value={enquiryCategory}
                    onChange={(e) => setEnquiryCategory(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm bg-white focus:outline-none focus:border-[#171717]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                    <option value="Mixed Wholesale Order">Mixed Wholesale Order</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1.5">
                    Approximate Quantity
                  </label>
                  <input
                    type="text"
                    value={approximateQuantity}
                    onChange={(e) => setApproximateQuantity(e.target.value)}
                    placeholder="e.g., 100 pcs, 500+ units"
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/5"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#171717] mb-1.5">
                    Preferred Contact Method
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(['WhatsApp', 'Phone Call', 'Email'] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPreferredContact(method)}
                        className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          preferredContact === method
                            ? 'bg-[#171717] border-[#171717] text-white'
                            : 'bg-white border-[#EAEAEA] text-[#171717] hover:border-[#171717]'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#171717] mb-1.5">
                    Additional Message
                  </label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Specify phone models, finishes, or packing requirements..."
                    className="w-full p-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/5"
                  />
                </div>
                <div className="sm:col-span-2 pt-1">
                  <button
                    type="submit"
                    disabled={submittingEnquiry}
                    className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#C81020] text-white text-sm font-semibold hover:bg-[#A50D1A] disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
                  >
                    {submittingEnquiry ? 'Submitting Enquiry...' : 'Submit Wholesale Enquiry'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
