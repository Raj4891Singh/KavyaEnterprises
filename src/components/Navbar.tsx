import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BatteryCharging,
  Briefcase,
  ChevronDown,
  ClipboardList,
  Grid2x2,
  Heart,
  Home,
  Magnet,
  Menu,
  MonitorSmartphone,
  Package,
  Search,
  Smartphone,
  Tablet,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

function getCategoryIcon(slug: string) {
  if (slug.includes('cover')) return <Smartphone className="w-3.5 h-3.5 shrink-0" />;
  if (slug.includes('magnetic')) return <Magnet className="w-3.5 h-3.5 shrink-0" />;
  if (slug.includes('leather')) return <Briefcase className="w-3.5 h-3.5 shrink-0" />;
  if (slug.includes('mobile-stand')) return <MonitorSmartphone className="w-3.5 h-3.5 shrink-0" />;
  if (slug.includes('tablet')) return <Tablet className="w-3.5 h-3.5 shrink-0" />;
  if (slug.includes('charg')) return <BatteryCharging className="w-3.5 h-3.5 shrink-0" />;
  if (slug.includes('wall')) return <Package className="w-3.5 h-3.5 shrink-0" />;
  return <Grid2x2 className="w-3.5 h-3.5 shrink-0" />;
}

export function Navbar() {
  const { categories, homepageContent, cartCount, wishlist } = useStore();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchTerm, setSearchTerm] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
    setMobileMenuOpen(false);
  };

  const navCategories = categories.slice(0, 7);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#EAEAEA]">
      {/* Announcement Bar */}
      {homepageContent.announcementEnabled && homepageContent.announcementText && (
        <div className="bg-[#171717] text-white text-[11px] sm:text-xs py-1.5 px-4 text-center font-medium tracking-wide">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-3">
            <span className="truncate">{homepageContent.announcementText}</span>
          </div>
        </div>
      )}

      {/* Main Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 lg:h-[72px] flex items-center justify-between gap-4 lg:gap-8">
        {/* Left: Brand Logo */}
        <Link
          to="/"
          className="flex items-center gap-3 shrink-0 focus-visible:outline-2 focus-visible:outline-[#C81020] rounded-lg"
        >
          <img
            src="/assets/aistudio/logo_50f5d023.jpg"
            alt="Kavya Enterprises logo"
            className="w-10 h-10 rounded-xl object-contain bg-white p-0.5 border border-[#EAEAEA] shrink-0"
          />
          <div className="leading-none">
            <span className="block font-display font-extrabold text-base sm:text-lg tracking-tight text-[#171717] whitespace-nowrap">
              Kavya Enterprises
            </span>
            <span className="hidden sm:block text-[10px] font-semibold tracking-[0.14em] uppercase text-[#777777] mt-0.5">
              Wholesale Partner
            </span>
          </div>
        </Link>

        {/* Center: Search Bar (Desktop) */}
        <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-xl relative">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search mobile covers, chargers, stands and more..."
            aria-label="Search wholesale products"
            className="w-full h-11 pl-5 pr-12 rounded-full bg-[#F5F5F5] border border-[#EAEAEA] text-sm text-[#171717] placeholder:text-[#777777] focus:outline-none focus:bg-white focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/5 transition-all"
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#171717] text-white flex items-center justify-center hover:bg-[#C81020] transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <Link
            to="/account"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[13px] font-medium text-[#171717] hover:bg-[#F5F5F5] transition-colors whitespace-nowrap"
          >
            <User className="w-4 h-4 text-[#555555]" />
            <span className="hidden sm:inline">
              {user ? user.displayName?.split(' ')[0] || 'My Account' : 'Customer Login'}
            </span>
          </Link>

          <Link
            to="/wishlist"
            aria-label="Wishlist"
            className="relative inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[13px] font-medium text-[#171717] hover:bg-[#F5F5F5] transition-colors whitespace-nowrap"
          >
            <Heart className="w-4 h-4 text-[#555555]" />
            <span className="hidden lg:inline">Wishlist</span>
            {wishlist.length > 0 && (
              <span className="tabular-nums text-[10px] font-bold bg-[#171717] text-white rounded-full min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center">
                {wishlist.length}
              </span>
            )}
          </Link>

          <Link
            to="/enquiry-cart"
            className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#C81020] text-white text-[13px] font-semibold hover:bg-[#A50D1A] transition-colors whitespace-nowrap shadow-xs"
          >
            <ClipboardList className="w-4 h-4" />
            <span className="hidden sm:inline">Enquiry Cart</span>
            <span className="tabular-nums text-[11px] font-bold bg-white text-[#C81020] rounded-full min-w-[19px] h-[19px] px-1 inline-flex items-center justify-center">
              {cartCount}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#EAEAEA] text-[#171717] hover:bg-[#F5F5F5] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Category Navigation Strip (Desktop) */}
      <nav
        aria-label="Primary categories"
        className="hidden lg:block border-t border-[#F0F0F0] bg-white"
      >
        <div className="max-w-7xl mx-auto px-6 h-11 flex items-center justify-between gap-4 text-[13px] font-medium text-[#333333]">
          <div className="flex items-center gap-5">
            <Link
              to="/"
              className={`inline-flex items-center gap-1.5 py-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                location.pathname === '/'
                  ? 'border-[#C81020] text-[#C81020] font-semibold'
                  : 'border-transparent hover:text-[#C81020]'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              Home
            </Link>

            {navCategories.map((cat) => {
              const isActive = location.pathname === `/category/${cat.slug}`;
              return (
                <div
                  key={cat.id}
                  className="relative"
                  onMouseEnter={() => setActiveDropdown(cat.id)}
                  onMouseLeave={() => setActiveDropdown(null)}
                >
                  <Link
                    to={`/category/${cat.slug}`}
                    className={`inline-flex items-center gap-1.5 py-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'border-[#C81020] text-[#C81020] font-semibold'
                        : 'border-transparent hover:text-[#C81020]'
                    }`}
                  >
                    <span className={isActive ? 'text-[#C81020]' : 'text-[#777777]'}>
                      {getCategoryIcon(cat.slug)}
                    </span>
                    <span>{cat.name.replace('Mobile ', '').replace(' & Cases', ' Covers')}</span>
                    {cat.subcategories && cat.subcategories.length > 0 && (
                      <ChevronDown className="w-3 h-3 text-[#777777]" />
                    )}
                  </Link>

                  {activeDropdown === cat.id && cat.subcategories?.length > 0 && (
                    <div className="absolute left-0 top-full w-60 bg-white border border-[#EAEAEA] rounded-2xl shadow-xl py-2 z-50">
                      <Link
                        to={`/category/${cat.slug}`}
                        onClick={() => setActiveDropdown(null)}
                        className="block px-4 py-2 text-xs font-semibold text-[#C81020] hover:bg-[#F5F5F5]"
                      >
                        All {cat.name}
                      </Link>
                      <div className="my-1 border-t border-[#F0F0F0]" />
                      {cat.subcategories.map((sub) => (
                        <Link
                          key={sub}
                          to={`/category/${cat.slug}?sub=${encodeURIComponent(sub)}`}
                          onClick={() => setActiveDropdown(null)}
                          className="block px-4 py-2 text-xs text-[#171717] hover:bg-[#F5F5F5] hover:text-[#C81020] transition-colors"
                        >
                          {sub}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            <Link
              to="/products"
              className={`py-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 font-semibold ${
                location.pathname === '/products'
                  ? 'border-[#C81020] text-[#C81020]'
                  : 'border-transparent text-[#C81020] hover:text-[#A50D1A]'
              }`}
            >
              All Products
            </Link>
          </div>

          <div className="flex items-center gap-5 text-[#555555]">
            <Link
              to="/about"
              className={`py-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                location.pathname === '/about'
                  ? 'border-[#171717] text-[#171717] font-semibold'
                  : 'border-transparent hover:text-[#171717]'
              }`}
            >
              About Us
            </Link>
            <Link
              to="/contact"
              className={`py-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                location.pathname === '/contact'
                  ? 'border-[#171717] text-[#171717] font-semibold'
                  : 'border-transparent hover:text-[#171717]'
              }`}
            >
              Contact
            </Link>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#EAEAEA] bg-white px-4 py-4 space-y-4 max-h-[80vh] overflow-y-auto shadow-lg">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search mobile covers, chargers, stands..."
              className="w-full h-11 pl-4 pr-11 rounded-xl bg-[#F5F5F5] border border-[#EAEAEA] text-sm focus:outline-none focus:bg-white focus:border-[#171717]"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-[#171717] text-white flex items-center justify-center"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          <div className="grid grid-cols-1 divide-y divide-[#F0F0F0]">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="py-3 text-sm font-semibold text-[#171717]"
            >
              Home
            </Link>
            <Link
              to="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="py-3 text-sm font-semibold text-[#C81020]"
            >
              All Wholesale Products
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                onClick={() => setMobileMenuOpen(false)}
                className="py-3 text-sm text-[#171717] flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <span className="text-[#777777]">{getCategoryIcon(cat.slug)}</span>
                  {cat.name}
                </span>
                <span className="text-xs text-[#777777]">Browse</span>
              </Link>
            ))}
            <Link
              to="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="py-3 text-sm text-[#171717]"
            >
              About Kavya Enterprises
            </Link>
            <Link
              to="/contact"
              onClick={() => setMobileMenuOpen(false)}
              className="py-3 text-sm text-[#171717]"
            >
              Contact & Location
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
