import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Package, Search, SlidersHorizontal } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SEOHead } from '../components/SEOHead';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { buildGeneralWhatsAppMessage, buildWhatsAppUrl } from '../lib/brandTruth';
import { resolveProductPrice } from '../lib/pricing';

export function ProductsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, products, settings, loadingStore } = useStore();
  const { user, userProfile, isAdminSession } = useAuth();

  const initialQuery = searchParams.get('q') || '';
  const initialSub = searchParams.get('sub') || 'all';
  const initialFilter = searchParams.get('filter') || 'all';

  const activeCategory = useMemo(
    () => (slug ? categories.find((c) => c.slug === slug) || null : null),
    [slug, categories],
  );

  const [queryText, setQueryText] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState<string>(activeCategory?.id || 'all');
  const [subFilter, setSubFilter] = useState<string>(initialSub);
  const [availability, setAvailability] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>(initialFilter === 'new' ? 'newest' : 'featured');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(12);

  // Sync route category param when navigating between /category/:slug and /products
  React.useEffect(() => {
    setCategoryFilter(activeCategory?.id || 'all');
    setSubFilter(searchParams.get('sub') || 'all');
    setQueryText(searchParams.get('q') || '');
  }, [activeCategory?.id, searchParams]);

  React.useEffect(() => {
    setVisibleCount(12);
  }, [categoryFilter, subFilter, availability, queryText, maxPrice, sortBy]);

  const selectedCatObj = useMemo(
    () => categories.find((c) => c.id === categoryFilter) || null,
    [categories, categoryFilter],
  );

  const filteredProducts = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const maxP = maxPrice ? Number(maxPrice) : null;

    const list = products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (subFilter !== 'all' && p.subcategory !== subFilter) return false;
      if (availability !== 'all' && p.availabilityStatus !== availability) return false;
      if (q) {
        const hay =
          `${p.name} ${p.sku} ${p.categoryName} ${p.subcategory} ${p.description} ${p.compatibleModels.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (maxP !== null && !Number.isNaN(maxP) && maxP > 0) {
        const resolved = resolveProductPrice(
          p,
          settings.pricingMode,
          userProfile,
          Boolean(user),
          isAdminSession,
        );
        if (
          resolved.canViewPrice &&
          resolved.resolvedPrice !== null &&
          resolved.resolvedPrice > maxP
        ) {
          return false;
        }
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'moq_asc') return a.moq - b.moq;
      if (sortBy === 'price_asc') return a.wholesalePrice - b.wholesalePrice;
      if (sortBy === 'price_desc') return b.wholesalePrice - a.wholesalePrice;
      if (sortBy === 'newest') return Number(b.isNewArrival) - Number(a.isNewArrival);
      return Number(b.isFeatured || b.isTrending) - Number(a.isFeatured || a.isTrending);
    });
  }, [
    products,
    categoryFilter,
    subFilter,
    availability,
    queryText,
    maxPrice,
    sortBy,
    settings.pricingMode,
    userProfile,
    user,
    isAdminSession,
  ]);

  const pageTitle = activeCategory
    ? `${activeCategory.name} Wholesale | Kavya Enterprises`
    : 'All Wholesale Mobile Accessories | Kavya Enterprises';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
      <SEOHead
        title={pageTitle}
        description={
          activeCategory?.description ||
          'Browse wholesale mobile covers, magnetic cases, leather cases, mobile stands, and charging accessories from Kavya Enterprises, Gaffar Market, New Delhi.'
        }
      />

      {/* Breadcrumbs & Title */}
      <div className="mb-8 pb-6 border-b border-[#EAEAEA]">
        <div className="flex items-center gap-2 text-xs text-[#777777] mb-2.5">
          <Link to="/" className="hover:text-[#171717] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-[#171717] font-semibold">
            {activeCategory ? activeCategory.name : 'All Wholesale Products'}
          </span>
        </div>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#171717] tracking-tight">
              {activeCategory ? activeCategory.name : 'Wholesale Product Catalogue'}
            </h1>
            <p className="text-sm text-[#666666] mt-1.5 max-w-2xl">
              {activeCategory?.description ||
                'Explore all wholesale mobile accessories available for bulk enquiry and trade orders.'}
            </p>
          </div>
          <span className="text-xs font-semibold text-[#555555] bg-[#F5F5F5] border border-[#EAEAEA] px-3.5 py-2 rounded-xl tabular-nums shrink-0">
            Showing {Math.min(visibleCount, filteredProducts.length)} of {filteredProducts.length}{' '}
            products
          </span>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-2xl p-4 sm:p-5 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => {
              setQueryText(e.target.value);
              setSearchParams((prev) => {
                if (e.target.value) prev.set('q', e.target.value);
                else prev.delete('q');
                return prev;
              });
            }}
            placeholder="Search by name, SKU, or phone model..."
            className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-white border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
          />
        </div>

        <select
          aria-label="Category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setSubFilter('all');
          }}
          className="h-11 px-3.5 rounded-xl bg-white border border-[#EAEAEA] text-xs font-medium text-[#171717] focus:outline-none focus:border-[#171717]"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Subcategory"
          value={subFilter}
          onChange={(e) => setSubFilter(e.target.value)}
          disabled={!selectedCatObj || selectedCatObj.subcategories.length === 0}
          className="h-11 px-3.5 rounded-xl bg-white border border-[#EAEAEA] text-xs font-medium text-[#171717] disabled:opacity-50 focus:outline-none focus:border-[#171717]"
        >
          <option value="all">All Subcategories</option>
          {selectedCatObj?.subcategories.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
        </select>

        <select
          aria-label="Availability"
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
          className="h-11 px-3.5 rounded-xl bg-white border border-[#EAEAEA] text-xs font-medium text-[#171717] focus:outline-none focus:border-[#171717]"
        >
          <option value="all">All Availability</option>
          <option value="in_stock">In Stock</option>
          <option value="low_stock">Low Stock</option>
          <option value="made_to_order">Bulk Order</option>
          <option value="out_of_stock">Out of Stock</option>
        </select>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#777777] shrink-0 hidden sm:block" />
          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#EAEAEA] text-xs font-medium text-[#171717] focus:outline-none focus:border-[#171717]"
          >
            <option value="featured">Featured & Popular</option>
            <option value="newest">New Arrivals</option>
            <option value="moq_asc">Lowest MOQ</option>
            {settings.pricingMode === 'public' && (
              <>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </>
            )}
          </select>
        </div>

        {(settings.pricingMode === 'public' ||
          queryText ||
          categoryFilter !== 'all' ||
          subFilter !== 'all' ||
          availability !== 'all' ||
          maxPrice) && (
          <div className="sm:col-span-2 lg:col-span-6 flex flex-wrap items-center gap-3 pt-2 border-t border-[#E6E6E6] text-xs">
            {settings.pricingMode === 'public' && (
              <>
                <span className="text-[#555555] font-semibold">Max Price (₹):</span>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Any"
                  className="w-28 h-9 px-3 rounded-xl bg-white border border-[#EAEAEA] text-xs tabular-nums focus:outline-none focus:border-[#171717]"
                />
              </>
            )}
            {(queryText ||
              categoryFilter !== 'all' ||
              subFilter !== 'all' ||
              availability !== 'all' ||
              maxPrice) && (
              <button
                type="button"
                onClick={() => {
                  setQueryText('');
                  setCategoryFilter('all');
                  setSubFilter('all');
                  setAvailability('all');
                  setMaxPrice('');
                  setSearchParams({});
                }}
                className="text-[#C81020] font-semibold hover:underline cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Product Grid */}
      {loadingStore ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-84 rounded-2xl bg-[#F5F5F5] animate-pulse" />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl p-12 text-center">
          <Package className="w-10 h-10 text-[#777777] mx-auto mb-3" />
          <h2 className="font-display text-xl font-bold text-[#171717]">No Products Found</h2>
          <p className="text-sm text-[#777777] mt-1.5 max-w-md mx-auto">
            {products.length === 0
              ? 'No published wholesale products are in the database yet. Ask our WhatsApp desk for the latest rate sheet or add items in Admin.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <a
              href={buildWhatsAppUrl(buildGeneralWhatsAppMessage(), settings.whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A] transition-colors"
            >
              Enquire on WhatsApp
            </a>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredProducts.slice(0, visibleCount).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>

          {visibleCount < filteredProducts.length && (
            <div className="mt-12 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 12)}
                className="px-7 py-3.5 rounded-xl border border-[#EAEAEA] bg-white text-sm font-semibold text-[#171717] hover:border-[#171717] transition-colors cursor-pointer"
              >
                Load More Products ({filteredProducts.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
