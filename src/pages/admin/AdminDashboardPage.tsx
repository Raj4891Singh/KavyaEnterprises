import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  ClipboardList,
  DatabaseZap,
  FolderTree,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  Settings as SettingsIcon,
  ShieldCheck,
  ShoppingBag,
  Tag,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { SEOHead } from '../../components/SEOHead';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { formatUserFriendlyError } from '../../lib/firebase';
import {
  adminCreateNotification,
  adminDeleteCoupon,
  adminDeleteNotification,
  adminDeleteOffer,
  adminDeleteTestimonial,
  adminFetchAdminUsers,
  adminFetchAllEnquiries,
  adminFetchAllOrders,
  adminFetchAllUsers,
  adminFetchInventory,
  adminFetchNotifications,
  adminFetchStockMovements,
  adminSaveAdminUser,
  adminSaveCoupon,
  adminSaveHomepageContent,
  adminSaveOffer,
  adminSaveSettings,
  adminSaveTestimonial,
  adminSeedStorefrontAndStarterCatalog,
  fetchCategories,
  fetchCoupons,
  fetchOffers,
  fetchProducts,
  fetchTestimonials,
  uploadCatalogImage,
} from '../../lib/firestoreService';
import { formatINR } from '../../lib/pricing';
import {
  AdminUserRecord,
  Category,
  Coupon,
  CustomerNotification,
  Enquiry,
  HomepageContent,
  InventoryRecord,
  NotificationType,
  Offer,
  PricingMode,
  Product,
  StockMovement,
  Testimonial,
  UserProfile,
  WebsiteSettings,
  WholesaleOrder,
} from '../../types';
import {
  AdminCategoriesPanel,
  AdminInventoryPanel,
  AdminProductsPanel,
} from './AdminCatalogSection';
import {
  AdminCustomersPanel,
  AdminEnquiriesPanel,
  AdminOrdersPanel,
} from './AdminOperationsSection';

type AdminTab =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'orders'
  | 'enquiries'
  | 'customers'
  | 'wholesale_accounts'
  | 'coupons'
  | 'notifications'
  | 'homepage'
  | 'testimonials'
  | 'settings'
  | 'reports'
  | 'admin_users';

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'products', label: 'Products', icon: <Package className="w-4 h-4" /> },
  { id: 'categories', label: 'Categories', icon: <FolderTree className="w-4 h-4" /> },
  { id: 'inventory', label: 'Inventory', icon: <Boxes className="w-4 h-4" /> },
  { id: 'orders', label: 'Orders', icon: <ShoppingBag className="w-4 h-4" /> },
  { id: 'enquiries', label: 'Wholesale Enquiries', icon: <ClipboardList className="w-4 h-4" /> },
  { id: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" /> },
  { id: 'wholesale_accounts', label: 'Wholesale Accounts', icon: <UserCheck className="w-4 h-4" /> },
  { id: 'coupons', label: 'Coupons & Offers', icon: <Tag className="w-4 h-4" /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
  { id: 'homepage', label: 'Homepage Management', icon: <LayoutTemplate className="w-4 h-4" /> },
  { id: 'testimonials', label: 'Testimonials', icon: <MessageSquareQuote className="w-4 h-4" /> },
  { id: 'settings', label: 'Website Settings', icon: <SettingsIcon className="w-4 h-4" /> },
  { id: 'reports', label: 'Reports & Analytics', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'admin_users', label: 'Admin Users', icon: <ShieldCheck className="w-4 h-4" /> },
];

export function AdminDashboardPage() {
  const {
    user,
    authReady,
    isAdmin,
    isAdminSession,
    enterAdminPortal,
    signInWithGoogle,
    loginWithEmail,
    logout,
  } = useAuth();
  const { homepageContent, settings, refreshStorefront, showToast } = useStore();
  const navigate = useNavigate();

  // Admin Login Form State
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminAuthBusy, setAdminAuthBusy] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [orders, setOrders] = useState<WholesaleOrder[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);

  // CMS & Settings Forms
  const [cmsDraft, setCmsDraft] = useState<Omit<HomepageContent, 'updatedAt'>>(homepageContent);
  const [settingsDraft, setSettingsDraft] = useState<Omit<WebsiteSettings, 'updatedAt'>>(settings);
  const [uploadingHeroImg, setUploadingHeroImg] = useState(false);

  // Coupon form
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponTitle, setNewCouponTitle] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percentage' | 'fixed'>('percentage');
  const [newCouponVal, setNewCouponVal] = useState(5);
  const [newCouponMinQty, setNewCouponMinQty] = useState(0);

  // Offer form
  const [offerTitle, setOfferTitle] = useState('');
  const [offerDesc, setOfferDesc] = useState('');
  const [offerBadge, setOfferBadge] = useState('Trade Offer');
  const [offerDiscountLabel, setOfferDiscountLabel] = useState('');
  const [offerCouponCode, setOfferCouponCode] = useState('');
  const [offerMinQty, setOfferMinQty] = useState(0);
  const [offerValidUntil, setOfferValidUntil] = useState('');
  const [offerWholesaleOnly, setOfferWholesaleOnly] = useState(false);

  // Notification form
  const [notifTargetUser, setNotifTargetUser] = useState('all');
  const [notifType, setNotifType] = useState<NotificationType>('general');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');

  // Testimonial form
  const [revName, setRevName] = useState('');
  const [revRole, setRevRole] = useState('Retailer');
  const [revBusiness, setRevBusiness] = useState('');
  const [revCity, setRevCity] = useState('');
  const [revQuote, setRevQuote] = useState('');

  // Admin User form
  const [admUid, setAdmUid] = useState('');
  const [admEmail, setAdmEmail] = useState('');
  const [admName, setAdmName] = useState('');
  const [admRole, setAdmRole] = useState<AdminUserRecord['adminRole']>('catalog_manager');

  useEffect(() => {
    setCmsDraft(homepageContent);
  }, [homepageContent]);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const loadAllAdminData = useCallback(async () => {
    if (!isAdminSession) return;
    setLoadingAdmin(true);
    try {
      const [prods, cats, inv, movs, ords, enqs, usrs, coups, offs, notifs, revs, adms] =
        await Promise.all([
          fetchProducts(true),
          fetchCategories(true),
          adminFetchInventory(),
          adminFetchStockMovements(),
          adminFetchAllOrders(),
          adminFetchAllEnquiries(),
          adminFetchAllUsers(),
          fetchCoupons(true),
          fetchOffers(true),
          adminFetchNotifications(),
          fetchTestimonials(true),
          adminFetchAdminUsers(),
        ]);
      setProducts(prods);
      setCategories(cats);
      setInventory(inv);
      setMovements(movs);
      setOrders(ords);
      setEnquiries(enqs);
      setUsers(usrs);
      setCoupons(coups);
      setOffers(offs);
      setNotifications(notifs);
      setTestimonials(revs);
      setAdminUsers(adms);
    } catch (err) {
      showToast(formatUserFriendlyError(err, 'Unable to load admin records.'));
    } finally {
      setLoadingAdmin(false);
    }
  }, [isAdminSession, showToast]);

  useEffect(() => {
    if (authReady && isAdminSession) {
      loadAllAdminData();
    }
  }, [authReady, isAdminSession, loadAllAdminData]);

  const reloadEverything = async () => {
    await Promise.all([loadAllAdminData(), refreshStorefront()]);
  };

  // Real Analytics Derived from Firestore
  const analytics = useMemo(() => {
    const activeProducts = products.filter((p) => p.published).length;
    const outOfStock = products.filter((p) => p.stockQuantity <= 0).length;
    const pendingOrders = orders.filter((o) =>
      ['New Request', 'Pending Confirmation', 'Quotation Sent'].includes(o.status),
    ).length;
    const wholesaleCustomers = users.filter(
      (u) => u.role === 'wholesale' && u.wholesaleStatus === 'approved',
    ).length;
    const convertedEnquiries = enquiries.filter((e) => e.status === 'Converted').length;
    const conversionRate =
      enquiries.length > 0 ? Math.round((convertedEnquiries / enquiries.length) * 100) : 0;

    // Group by category
    const categoryStats = categories.map((c) => {
      const catProds = products.filter((p) => p.categoryId === c.id);
      return {
        name: c.name,
        count: catProds.length,
        stock: catProds.reduce((s, p) => s + p.stockQuantity, 0),
      };
    });

    const popularProducts = [...products]
      .sort((a, b) => (b.enquiryCount || 0) - (a.enquiryCount || 0))
      .slice(0, 5);

    const monthBuckets = new Map<string, { enquiries: number; orders: number }>();
    const toMonthKey = (ts: unknown) => {
      try {
        const d =
          ts && typeof ts === 'object' && 'toDate' in ts
            ? (ts as { toDate: () => Date }).toDate()
            : ts instanceof Date
              ? ts
              : new Date();
        return `${d.toLocaleString('en-US', { month: 'short' })} ${d.getFullYear()}`;
      } catch {
        return 'Current';
      }
    };
    enquiries.forEach((e) => {
      const k = toMonthKey(e.createdAt);
      const cur = monthBuckets.get(k) || { enquiries: 0, orders: 0 };
      cur.enquiries += 1;
      monthBuckets.set(k, cur);
    });
    orders.forEach((o) => {
      const k = toMonthKey(o.createdAt);
      const cur = monthBuckets.get(k) || { enquiries: 0, orders: 0 };
      cur.orders += 1;
      monthBuckets.set(k, cur);
    });

    return {
      totalProducts: products.length,
      activeProducts,
      outOfStock,
      totalOrders: orders.length,
      pendingOrders,
      totalEnquiries: enquiries.length,
      newCustomers: users.length,
      wholesaleCustomers,
      conversionRate,
      categoryStats,
      popularProducts,
      monthlyActivity: Array.from(monthBuckets.entries()),
    };
  }, [products, orders, enquiries, users, categories]);

  const exportAnalyticsCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Total Products', analytics.totalProducts],
      ['Active Products', analytics.activeProducts],
      ['Out of Stock', analytics.outOfStock],
      ['Total Orders', analytics.totalOrders],
      ['Pending Orders', analytics.pendingOrders],
      ['Total Enquiries', analytics.totalEnquiries],
      ['Enquiry Conversion %', analytics.conversionRate],
      ['Total Customers', analytics.newCustomers],
      ['Approved Wholesale Customers', analytics.wholesaleCustomers],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kavya-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center">
        <div className="text-sm text-[#777777]">Verifying admin session...</div>
      </div>
    );
  }

  if (!user || !isAdmin || !isAdminSession) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center p-6">
        <SEOHead
          title="Admin Login | Kavya Enterprises"
          description="Restricted administrative login console for Kavya Enterprises."
        />
        <div className="bg-white border border-[#EAEAEA] rounded-3xl max-w-md w-full p-8 space-y-5 shadow-xs">
          <div className="text-center space-y-2">
            <img
              src="/assets/aistudio/logo_50f5d023.jpg"
              alt="Kavya Enterprises logo"
              className="w-14 h-14 rounded-xl object-contain bg-white p-1 border border-[#EAEAEA] mx-auto"
            />
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C81020] pt-1">
              Staff & Store Administration
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#171717] tracking-tight">
              Admin Login Console
            </h1>
            <p className="text-xs text-[#555555] leading-relaxed">
              {!user
                ? 'Authorized administrator access only. Sign in with an admin account to manage Kavya Enterprises products, inventory, orders, and offers.'
                : !isAdmin
                  ? `Signed in as ${user.email} (Customer Account). Customer accounts cannot manage Kavya Enterprises products or store settings.`
                  : `Signed in as ${user.email} in Customer Portal mode. Confirm below to enter the Admin Management Console.`}
            </p>
          </div>

          {adminAuthError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#C81020]">
              {adminAuthError}
            </div>
          )}

          {!user ? (
            <div className="space-y-4">
              <button
                type="button"
                disabled={adminAuthBusy}
                onClick={async () => {
                  setAdminAuthError(null);
                  setAdminAuthBusy(true);
                  try {
                    await signInWithGoogle('admin');
                    showToast('Signed in to Admin Console.');
                  } catch (err) {
                    setAdminAuthError(
                      formatUserFriendlyError(err, 'Admin sign-in failed or unauthorized account.'),
                    );
                  } finally {
                    setAdminAuthBusy(false);
                  }
                }}
                className="w-full h-11 rounded-xl bg-[#171717] text-white text-xs font-semibold hover:bg-black transition-colors cursor-pointer"
              >
                {adminAuthBusy ? 'Verifying...' : 'Admin Sign In with Google'}
              </button>

              <div className="flex items-center gap-3 text-[11px] text-[#777777]">
                <div className="flex-1 h-px bg-[#EAEAEA]" />
                <span>or admin email login</span>
                <div className="flex-1 h-px bg-[#EAEAEA]" />
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAdminAuthError(null);
                  setAdminAuthBusy(true);
                  try {
                    await loginWithEmail(adminEmailInput, adminPasswordInput, 'admin');
                    showToast('Signed in to Admin Console.');
                  } catch (err) {
                    setAdminAuthError(
                      formatUserFriendlyError(err, 'Invalid admin email or password.'),
                    );
                  } finally {
                    setAdminAuthBusy(false);
                  }
                }}
                className="space-y-3"
              >
                <input
                  type="email"
                  required
                  placeholder="Admin Email Address"
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-xs focus:outline-none focus:border-[#171717]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Password"
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-xs focus:outline-none focus:border-[#171717]"
                />
                <button
                  type="submit"
                  disabled={adminAuthBusy}
                  className="w-full h-11 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A] transition-colors cursor-pointer"
                >
                  {adminAuthBusy ? 'Signing In...' : 'Sign In to Admin Console'}
                </button>
              </form>
            </div>
          ) : !isAdmin ? (
            <div className="space-y-2.5">
              <Link
                to="/account"
                className="block w-full py-3 rounded-xl bg-[#C81020] text-white text-xs font-semibold text-center hover:bg-[#A50D1A]"
              >
                Go to My Customer Account
              </Link>
              <button
                type="button"
                onClick={async () => {
                  setAdminAuthError(null);
                  await logout();
                }}
                className="w-full py-3 rounded-xl bg-[#171717] text-white text-xs font-semibold cursor-pointer"
              >
                Logout & Switch to Admin Account
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => enterAdminPortal()}
                className="w-full py-3 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A] cursor-pointer"
              >
                Enter Admin Console
              </button>
              <button
                type="button"
                onClick={async () => {
                  setAdminAuthError(null);
                  await logout();
                }}
                className="w-full py-3 rounded-xl bg-[#171717] text-white text-xs font-semibold cursor-pointer"
              >
                Logout & Switch Account
              </button>
            </div>
          )}

          <div className="pt-3 border-t border-[#F0F0F0] flex items-center justify-between text-xs text-[#777777]">
            <Link to="/account" className="font-semibold text-[#171717] hover:text-[#C81020]">
              Customer Login →
            </Link>
            <Link to="/" className="font-semibold text-[#777777] hover:text-[#171717]">
              Public Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5] flex flex-col lg:flex-row">
      <SEOHead
        title="Admin Operations Dashboard | Kavya Enterprises"
        description="Kavya Enterprises B2B Wholesale Management Console."
      />

      {/* Mobile Admin Header */}
      <div className="lg:hidden bg-[#171717] text-white px-4 h-14 flex items-center justify-between">
        <span className="font-display font-bold text-sm">Kavya Enterprises · Admin</span>
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          className="p-2 rounded-lg bg-[#262626]"
        >
          {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          mobileNavOpen ? 'block' : 'hidden'
        } lg:block w-full lg:w-64 bg-[#171717] text-white shrink-0 flex flex-col`}
      >
        <div className="hidden lg:flex items-center gap-2.5 px-5 h-16 border-b border-[#2A2A2A]">
          <img
            src="/assets/aistudio/logo_50f5d023.jpg"
            alt="Kavya Enterprises logo"
            className="w-9 h-9 rounded-lg object-contain bg-white p-0.5 shrink-0"
          />
          <div>
            <div className="font-display font-bold text-sm leading-tight">Kavya Enterprises</div>
            <div className="text-[11px] text-[#A3A3A3]">B2B Admin Console</div>
          </div>
        </div>

        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-[#C81020] text-white'
                  : 'text-[#D4D4D4] hover:bg-[#262626] hover:text-white'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={async () => {
              try {
                await logout();
                navigate('/');
              } catch (err) {
                showToast(formatUserFriendlyError(err, 'Unable to sign out.'));
              }
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-[#A3A3A3] hover:bg-[#262626] hover:text-white transition-colors cursor-pointer mt-4"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-[#EAEAEA] px-6 h-16 flex items-center justify-between gap-4">
          <div className="font-display font-bold text-lg text-[#171717] capitalize">
            {NAV_ITEMS.find((i) => i.id === tab)?.label || 'Dashboard'}
          </div>
          <div className="flex items-center gap-3 text-xs">
            <Link
              to="/"
              className="px-3.5 py-2 rounded-xl border border-[#EAEAEA] font-semibold text-[#171717] hover:border-[#171717]"
            >
              View Storefront
            </Link>
          </div>
        </header>

        <main className="p-5 sm:p-8 space-y-6 flex-1">
          {loadingAdmin && (
            <div className="text-xs text-[#777777]">Syncing live Firestore records...</div>
          )}

          {/* 1. DASHBOARD OVERVIEW */}
          {tab === 'dashboard' && (
            <div className="space-y-6">
              {(products.length === 0 || categories.length === 0) && (
                <div className="bg-white border border-[#EAEAEA] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171717]">
                      Initialize Storefront Categories & Starter Wholesale SKUs
                    </h2>
                    <p className="text-xs text-[#777777] mt-1">
                      Populate the 8 official Kavya Enterprises categories, CMS defaults, and 8
                      starter wholesale items in Firestore so you can customize or add more right
                      away.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={async () => {
                      setSeeding(true);
                      try {
                        const res = await adminSeedStorefrontAndStarterCatalog();
                        await reloadEverything();
                        showToast(
                          `Initialized ${res.categoriesCount} categories and ${res.productsCount} starter products.`,
                        );
                      } catch (err) {
                        showToast(formatUserFriendlyError(err, 'Unable to initialize storefront data.'));
                      } finally {
                        setSeeding(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A] shrink-0 cursor-pointer"
                  >
                    <DatabaseZap className="w-4 h-4" />
                    {seeding ? 'Initializing...' : 'Initialize Storefront Data'}
                  </button>
                </div>
              )}

              {/* 8 KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Total Products', val: analytics.totalProducts },
                  { label: 'Active Products', val: analytics.activeProducts },
                  { label: 'Out of Stock', val: analytics.outOfStock },
                  { label: 'Total Orders', val: analytics.totalOrders },
                  { label: 'Pending Orders', val: analytics.pendingOrders },
                  { label: 'Total Enquiries', val: analytics.totalEnquiries },
                  { label: 'Registered Customers', val: analytics.newCustomers },
                  { label: 'Wholesale Accounts', val: analytics.wholesaleCustomers },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-white border border-[#EAEAEA] rounded-2xl p-4 space-y-1"
                  >
                    <div className="text-xs text-[#777777]">{kpi.label}</div>
                    <div className="font-display text-2xl font-extrabold text-[#171717] tabular-nums">
                      {kpi.val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#EAEAEA] rounded-2xl p-5 space-y-4">
                  <h3 className="font-display font-bold text-sm text-[#171717]">
                    Monthly Enquiries & Orders
                  </h3>
                  {analytics.monthlyActivity.length === 0 ? (
                    <p className="text-xs text-[#777777]">
                      Monthly activity bars will appear automatically as enquiries and orders arrive.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {analytics.monthlyActivity.map(([month, counts]) => {
                        const maxVal = Math.max(
                          ...analytics.monthlyActivity.map(([, c]) =>
                            Math.max(c.enquiries, c.orders),
                          ),
                          1,
                        );
                        return (
                          <div key={month} className="space-y-1 text-xs">
                            <div className="flex justify-between font-medium">
                              <span>{month}</span>
                              <span className="tabular-nums text-[#777777]">
                                {counts.enquiries} enquiries · {counts.orders} orders
                              </span>
                            </div>
                            <div className="flex gap-1.5 h-2.5">
                              <div
                                className="bg-[#C81020] rounded-full"
                                style={{
                                  width: `${Math.max(4, (counts.enquiries / maxVal) * 100)}%`,
                                }}
                              />
                              <div
                                className="bg-[#171717] rounded-full"
                                style={{
                                  width: `${Math.max(4, (counts.orders / maxVal) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#EAEAEA] rounded-2xl p-5 space-y-4">
                  <h3 className="font-display font-bold text-sm text-[#171717]">
                    Category Catalogue Distribution
                  </h3>
                  {analytics.categoryStats.length === 0 ? (
                    <p className="text-xs text-[#777777]">No category data available yet.</p>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      {analytics.categoryStats.map((cs) => (
                        <div key={cs.name} className="flex items-center justify-between gap-4">
                          <span className="truncate font-medium text-[#171717]">{cs.name}</span>
                          <span className="tabular-nums text-[#777777] shrink-0">
                            {cs.count} SKUs · {cs.stock} pcs in stock
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. PRODUCTS */}
          {tab === 'products' && (
            <AdminProductsPanel
              products={products}
              categories={categories}
              onReload={reloadEverything}
              onToast={showToast}
            />
          )}

          {/* 3. CATEGORIES */}
          {tab === 'categories' && (
            <AdminCategoriesPanel
              categories={categories}
              onReload={reloadEverything}
              onToast={showToast}
            />
          )}

          {/* 4. INVENTORY */}
          {tab === 'inventory' && (
            <AdminInventoryPanel
              products={products}
              inventory={inventory}
              movements={movements}
              onReload={reloadEverything}
              onToast={showToast}
            />
          )}

          {/* 5. ORDERS */}
          {tab === 'orders' && (
            <AdminOrdersPanel
              orders={orders}
              products={products}
              onReload={reloadEverything}
              onToast={showToast}
            />
          )}

          {/* 6. ENQUIRIES */}
          {tab === 'enquiries' && (
            <AdminEnquiriesPanel
              enquiries={enquiries}
              whatsappNumber={settings.whatsappNumber}
              onReload={reloadEverything}
              onToast={showToast}
            />
          )}

          {/* 7 & 8. CUSTOMERS & WHOLESALE ACCOUNTS */}
          {(tab === 'customers' || tab === 'wholesale_accounts') && (
            <AdminCustomersPanel
              users={users}
              orders={orders}
              enquiries={enquiries}
              wholesaleOnly={tab === 'wholesale_accounts'}
              onReload={reloadEverything}
              onToast={showToast}
            />
          )}

          {/* 9. COUPONS & OFFERS */}
          {tab === 'coupons' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (newCouponCode.trim().length < 2 || newCouponTitle.trim().length < 2) {
                    showToast('Coupon code and title must be at least 2 characters.');
                    return;
                  }
                  try {
                    await adminSaveCoupon(
                      {
                        id: newCouponCode.trim().toLowerCase(),
                        code: newCouponCode.trim().toUpperCase(),
                        title: newCouponTitle.trim(),
                        description: '',
                        discountType: newCouponType,
                        discountValue: newCouponVal,
                        minOrderAmount: 0,
                        minQuantity: newCouponMinQty,
                        categoryId: '',
                        wholesaleOnly: false,
                        expiresAt: '',
                        isActive: true,
                      },
                      true,
                    );
                    setNewCouponCode('');
                    setNewCouponTitle('');
                    await reloadEverything();
                    showToast('Coupon created.');
                  } catch (err) {
                    showToast(formatUserFriendlyError(err, 'Unable to create coupon.'));
                  }
                }}
                className="bg-white border border-[#EAEAEA] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs items-end"
              >
                <div>
                  <label className="block font-semibold mb-1">Code</label>
                  <input
                    type="text"
                    required
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value)}
                    placeholder="BULK10"
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] uppercase"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Offer Title</label>
                  <input
                    type="text"
                    required
                    value={newCouponTitle}
                    onChange={(e) => setNewCouponTitle(e.target.value)}
                    placeholder="10% off 100+ units"
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Type / Value</label>
                  <div className="flex gap-1">
                    <select
                      value={newCouponType}
                      onChange={(e) => setNewCouponType(e.target.value as 'percentage' | 'fixed')}
                      className="h-10 px-2 rounded-xl border border-[#EAEAEA] bg-white"
                    >
                      <option value="percentage">%</option>
                      <option value="fixed">₹</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={newCouponVal}
                      onChange={(e) => setNewCouponVal(Number(e.target.value) || 0)}
                      className="w-full h-10 px-2 rounded-xl border border-[#EAEAEA]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Min Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={newCouponMinQty}
                    onChange={(e) => setNewCouponMinQty(Number(e.target.value) || 0)}
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[#C81020] text-white font-semibold cursor-pointer"
                >
                  Create Coupon
                </button>
              </form>

              <div className="bg-white border border-[#EAEAEA] rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F5F5F5] border-b border-[#EAEAEA] text-[#777777]">
                    <tr>
                      <th className="p-3">Code</th>
                      <th className="p-3">Title</th>
                      <th className="p-3">Discount</th>
                      <th className="p-3">Min Qty</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {coupons.map((c) => (
                      <tr key={c.id}>
                        <td className="p-3 font-mono font-bold">{c.code}</td>
                        <td className="p-3">{c.title}</td>
                        <td className="p-3 tabular-nums">
                          {c.discountType === 'percentage'
                            ? `${c.discountValue}%`
                            : formatINR(c.discountValue)}
                        </td>
                        <td className="p-3 tabular-nums">{c.minQuantity}</td>
                        <td className="p-3">{c.isActive ? 'Active' : 'Paused'}</td>
                        <td className="p-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await adminSaveCoupon({ ...c, isActive: !c.isActive }, false);
                                await reloadEverything();
                                showToast(c.isActive ? 'Coupon paused.' : 'Coupon activated.');
                              } catch (err) {
                                showToast(formatUserFriendlyError(err, 'Unable to update coupon.'));
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[#EAEAEA] font-semibold cursor-pointer"
                          >
                            {c.isActive ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await adminDeleteCoupon(c.id);
                                await reloadEverything();
                                showToast('Coupon deleted.');
                              } catch (err) {
                                showToast(formatUserFriendlyError(err, 'Unable to delete coupon.'));
                              }
                            }}
                            className="text-[#C81020] font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Wholesale Trade Offers Management */}
              <div className="pt-4 border-t border-[#EAEAEA] space-y-4">
                <h3 className="font-display text-base font-bold text-[#171717]">
                  Wholesale Trade Offers (Customer Offers Tab)
                </h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (offerTitle.trim().length < 2) {
                      showToast('Offer title must be at least 2 characters.');
                      return;
                    }
                    try {
                      await adminSaveOffer(
                        {
                          id: `offer_${Date.now()}`,
                          title: offerTitle,
                          description: offerDesc,
                          badgeText: offerBadge || 'Trade Offer',
                          discountLabel: offerDiscountLabel,
                          couponCode: offerCouponCode,
                          minQuantity: offerMinQty,
                          validUntil: offerValidUntil,
                          wholesaleOnly: offerWholesaleOnly,
                          isActive: true,
                        },
                        true,
                      );
                      setOfferTitle('');
                      setOfferDesc('');
                      setOfferDiscountLabel('');
                      setOfferCouponCode('');
                      setOfferMinQty(0);
                      setOfferValidUntil('');
                      await reloadEverything();
                      showToast('Wholesale offer published.');
                    } catch (err) {
                      showToast(formatUserFriendlyError(err, 'Unable to publish offer.'));
                    }
                  }}
                  className="bg-white border border-[#EAEAEA] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs items-end"
                >
                  <div className="sm:col-span-2">
                    <label className="block font-semibold mb-1">Offer Title *</label>
                    <input
                      type="text"
                      required
                      value={offerTitle}
                      onChange={(e) => setOfferTitle(e.target.value)}
                      placeholder="Carton Deal on MagSafe Cases"
                      className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Badge Text</label>
                    <input
                      type="text"
                      value={offerBadge}
                      onChange={(e) => setOfferBadge(e.target.value)}
                      placeholder="Volume Deal"
                      className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Discount Label</label>
                    <input
                      type="text"
                      value={offerDiscountLabel}
                      onChange={(e) => setOfferDiscountLabel(e.target.value)}
                      placeholder="Save 12%"
                      className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Linked Coupon</label>
                    <input
                      type="text"
                      value={offerCouponCode}
                      onChange={(e) => setOfferCouponCode(e.target.value)}
                      placeholder="Optional code"
                      className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] uppercase"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Min Qty</label>
                    <input
                      type="number"
                      min={0}
                      value={offerMinQty}
                      onChange={(e) => setOfferMinQty(Number(e.target.value) || 0)}
                      className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-semibold mb-1">Description</label>
                    <input
                      type="text"
                      value={offerDesc}
                      onChange={(e) => setOfferDesc(e.target.value)}
                      placeholder="Details about eligible models, MOQ, or dispatch terms"
                      className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Valid Until</label>
                    <input
                      type="text"
                      value={offerValidUntil}
                      onChange={(e) => setOfferValidUntil(e.target.value)}
                      placeholder="31 Dec 2026"
                      className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                    />
                  </div>
                  <label className="flex items-center gap-2 h-10 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={offerWholesaleOnly}
                      onChange={(e) => setOfferWholesaleOnly(e.target.checked)}
                    />
                    Wholesale Only
                  </label>
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-[#171717] text-white font-semibold hover:bg-[#C81020] cursor-pointer"
                  >
                    Create Offer
                  </button>
                </form>

                <div className="bg-white border border-[#EAEAEA] rounded-2xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F5F5F5] border-b border-[#EAEAEA] text-[#777777]">
                      <tr>
                        <th className="p-3">Title</th>
                        <th className="p-3">Badge</th>
                        <th className="p-3">Discount</th>
                        <th className="p-3">Coupon</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAEAEA]">
                      {offers.map((o) => (
                        <tr key={o.id}>
                          <td className="p-3 font-semibold">{o.title}</td>
                          <td className="p-3">{o.badgeText}</td>
                          <td className="p-3">{o.discountLabel || '—'}</td>
                          <td className="p-3 font-mono">{o.couponCode || '—'}</td>
                          <td className="p-3">{o.isActive ? 'Active' : 'Paused'}</td>
                          <td className="p-3 text-right space-x-2">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminSaveOffer({ ...o, isActive: !o.isActive }, false);
                                  await reloadEverything();
                                  showToast(o.isActive ? 'Offer paused.' : 'Offer activated.');
                                } catch (err) {
                                  showToast(formatUserFriendlyError(err, 'Unable to update offer.'));
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg border border-[#EAEAEA] font-semibold cursor-pointer"
                            >
                              {o.isActive ? 'Pause' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminDeleteOffer(o.id);
                                  await reloadEverything();
                                  showToast('Offer deleted.');
                                } catch (err) {
                                  showToast(formatUserFriendlyError(err, 'Unable to delete offer.'));
                                }
                              }}
                              className="text-[#C81020] font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                      {offers.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-[#777777]">
                            No wholesale offers published yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 9B. CUSTOMER NOTIFICATIONS */}
          {tab === 'notifications' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await adminCreateNotification({
                      userId: notifTargetUser,
                      title: notifTitle,
                      message: notifMessage,
                      type: notifType,
                    });
                    setNotifTitle('');
                    setNotifMessage('');
                    await loadAllAdminData();
                    showToast('Notification sent to customer portal.');
                  } catch (err) {
                    showToast(formatUserFriendlyError(err, 'Unable to send notification.'));
                  }
                }}
                className="bg-white border border-[#EAEAEA] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs items-end"
              >
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Recipient</label>
                  <select
                    value={notifTargetUser}
                    onChange={(e) => setNotifTargetUser(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] bg-white"
                  >
                    <option value="all">All Customers (Broadcast)</option>
                    {users.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName || u.email} ({u.businessName || 'Buyer'})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Category</label>
                  <select
                    value={notifType}
                    onChange={(e) => setNotifType(e.target.value as NotificationType)}
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] bg-white"
                  >
                    <option value="general">General</option>
                    <option value="offer">Offer / Deal</option>
                    <option value="order">Order Update</option>
                    <option value="enquiry">Enquiry</option>
                    <option value="account">Account</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block font-semibold mb-1">Notification Title *</label>
                  <input
                    type="text"
                    required
                    value={notifTitle}
                    onChange={(e) => setNotifTitle(e.target.value)}
                    placeholder="Fresh MagSafe Stock Arrived at Gaffar Market"
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block font-semibold mb-1">Message *</label>
                  <input
                    type="text"
                    required
                    value={notifMessage}
                    onChange={(e) => setNotifMessage(e.target.value)}
                    placeholder="Write a clear message visible in the customer Notifications tab"
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[#C81020] text-white font-semibold hover:bg-[#A50D1A] cursor-pointer"
                >
                  Send Notification
                </button>
              </form>

              <div className="bg-white border border-[#EAEAEA] rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F5F5F5] border-b border-[#EAEAEA] text-[#777777]">
                    <tr>
                      <th className="p-3">Recipient</th>
                      <th className="p-3">Type</th>
                      <th className="p-3">Title & Message</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {notifications.map((n) => (
                      <tr key={n.id}>
                        <td className="p-3 font-mono">
                          {n.userId === 'all' ? 'All Customers' : n.userId}
                        </td>
                        <td className="p-3 capitalize">{n.type}</td>
                        <td className="p-3">
                          <div className="font-semibold text-[#171717]">{n.title}</div>
                          <div className="text-[#777777]">{n.message}</div>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await adminDeleteNotification(n.id);
                                await loadAllAdminData();
                                showToast('Notification deleted.');
                              } catch (err) {
                                showToast(
                                  formatUserFriendlyError(err, 'Unable to delete notification.'),
                                );
                              }
                            }}
                            className="text-[#C81020] font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                    {notifications.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-[#777777]">
                          No notifications sent yet. Order, enquiry, and wholesale approval alerts
                          appear here automatically.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 10. HOMEPAGE CMS */}
          {tab === 'homepage' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await adminSaveHomepageContent(cmsDraft);
                  await reloadEverything();
                  showToast('Homepage CMS content published.');
                } catch (err) {
                  showToast(formatUserFriendlyError(err, 'Unable to save homepage content.'));
                }
              }}
              className="bg-white border border-[#EAEAEA] rounded-2xl p-6 space-y-4 text-xs max-w-3xl"
            >
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={cmsDraft.announcementEnabled}
                  onChange={(e) =>
                    setCmsDraft({ ...cmsDraft, announcementEnabled: e.target.checked })
                  }
                />
                Enable Top Announcement Bar
              </label>
              <div>
                <label className="block font-semibold mb-1">Announcement Bar Text</label>
                <input
                  type="text"
                  value={cmsDraft.announcementText}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, announcementText: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Hero Eyebrow</label>
                  <input
                    type="text"
                    value={cmsDraft.heroEyebrow}
                    onChange={(e) => setCmsDraft({ ...cmsDraft, heroEyebrow: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Hero Heading</label>
                  <input
                    type="text"
                    value={cmsDraft.heroHeading}
                    onChange={(e) => setCmsDraft({ ...cmsDraft, heroHeading: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Hero Description</label>
                <textarea
                  rows={2}
                  value={cmsDraft.heroDescription}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, heroDescription: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={cmsDraft.heroImageUrl}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, heroImageUrl: e.target.value })}
                  placeholder="Hero Image URL"
                  className="flex-1 h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
                <label className="px-4 py-2.5 rounded-xl bg-[#171717] text-white cursor-pointer font-semibold shrink-0">
                  {uploadingHeroImg ? 'Uploading...' : 'Upload Hero Image'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingHeroImg(true);
                      try {
                        const url = await uploadCatalogImage(f, 'cms');
                        setCmsDraft({ ...cmsDraft, heroImageUrl: url });
                        showToast('Hero image uploaded.');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Hero image upload failed.');
                      } finally {
                        setUploadingHeroImg(false);
                        e.target.value = '';
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              {cmsDraft.heroImageUrl && (
                <div className="flex items-center gap-3">
                  <div className="relative w-24 h-16 rounded-lg overflow-hidden border border-[#EAEAEA] shrink-0 bg-[#F5F5F5]">
                    <img
                      src={cmsDraft.heroImageUrl}
                      alt="Hero banner preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCmsDraft({ ...cmsDraft, heroImageUrl: '' });
                        showToast('Hero image removed. Save homepage content to apply changes.');
                      }}
                      aria-label="Remove hero image"
                      title="Remove hero image"
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#C81020] text-white flex items-center justify-center shadow hover:bg-[#A50D1A] transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCmsDraft({ ...cmsDraft, heroImageUrl: '' });
                      showToast('Hero image removed. Save homepage content to apply changes.');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-[#C81020] font-medium hover:bg-red-100 transition-colors cursor-pointer"
                  >
                    Remove Hero Image
                  </button>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Promo Banner Heading</label>
                  <input
                    type="text"
                    value={cmsDraft.promoBannerHeading}
                    onChange={(e) =>
                      setCmsDraft({ ...cmsDraft, promoBannerHeading: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Promo Banner CTA</label>
                  <input
                    type="text"
                    value={cmsDraft.promoBannerCta}
                    onChange={(e) => setCmsDraft({ ...cmsDraft, promoBannerCta: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">About Us Body</label>
                <textarea
                  rows={3}
                  value={cmsDraft.aboutBody}
                  onChange={(e) => setCmsDraft({ ...cmsDraft, aboutBody: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#C81020] text-white font-semibold cursor-pointer"
              >
                Save Homepage Content
              </button>
            </form>
          )}

          {/* 11. TESTIMONIALS */}
          {tab === 'testimonials' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (revName.trim().length < 2 || revBusiness.trim().length < 2) {
                    showToast('Customer name and business name must be at least 2 characters.');
                    return;
                  }
                  if (revQuote.trim().length < 10) {
                    showToast('Review text must be at least 10 characters.');
                    return;
                  }
                  try {
                    await adminSaveTestimonial(
                      {
                        id: `rev-${Date.now()}`,
                        authorName: revName,
                        role: revRole,
                        businessName: revBusiness,
                        city: revCity,
                        quote: revQuote,
                        isApproved: true,
                      },
                      true,
                    );
                    setRevName('');
                    setRevBusiness('');
                    setRevCity('');
                    setRevQuote('');
                    await reloadEverything();
                    showToast('Verified testimonial added.');
                  } catch (err) {
                    showToast(formatUserFriendlyError(err, 'Unable to save testimonial.'));
                  }
                }}
                className="bg-white border border-[#EAEAEA] rounded-2xl p-5 space-y-3 text-xs max-w-3xl"
              >
                <h3 className="font-display font-bold text-sm">Add Genuine Customer Review</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Customer Name *"
                    value={revName}
                    onChange={(e) => setRevName(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                  <input
                    type="text"
                    placeholder="Role"
                    value={revRole}
                    onChange={(e) => setRevRole(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Shop / Business *"
                    value={revBusiness}
                    onChange={(e) => setRevBusiness(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                  <input
                    type="text"
                    placeholder="City"
                    value={revCity}
                    onChange={(e) => setRevCity(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  minLength={10}
                  placeholder="Genuine review text..."
                  value={revQuote}
                  onChange={(e) => setRevQuote(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#EAEAEA]"
                />
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#C81020] text-white font-semibold cursor-pointer"
                >
                  Save & Publish Testimonial
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {testimonials.map((t) => (
                  <div
                    key={t.id}
                    className="bg-white border border-[#EAEAEA] rounded-2xl p-4 space-y-2 text-xs"
                  >
                    <p className="text-sm text-[#171717]">“{t.quote}”</p>
                    <div className="text-[#777777]">
                      {t.authorName} · {t.businessName} · {t.city}
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t border-[#EAEAEA]">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminSaveTestimonial({ ...t, isApproved: !t.isApproved }, false);
                            await reloadEverything();
                            showToast(t.isApproved ? 'Testimonial hidden.' : 'Testimonial approved.');
                          } catch (err) {
                            showToast(formatUserFriendlyError(err, 'Unable to update testimonial.'));
                          }
                        }}
                        className="px-3 py-1 rounded-lg border border-[#EAEAEA] font-semibold cursor-pointer"
                      >
                        {t.isApproved ? 'Unapprove' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminDeleteTestimonial(t.id);
                            await reloadEverything();
                            showToast('Testimonial deleted.');
                          } catch (err) {
                            showToast(formatUserFriendlyError(err, 'Unable to delete testimonial.'));
                          }
                        }}
                        className="text-[#C81020] font-semibold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 12. WEBSITE SETTINGS & PRICING VISIBILITY */}
          {tab === 'settings' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await adminSaveSettings(settingsDraft);
                  await reloadEverything();
                  showToast('Website & pricing settings saved.');
                } catch (err) {
                  showToast(formatUserFriendlyError(err, 'Unable to save settings.'));
                }
              }}
              className="bg-white border border-[#EAEAEA] rounded-2xl p-6 space-y-4 text-xs max-w-3xl"
            >
              <div>
                <label className="block font-semibold mb-1">
                  Global Wholesale Pricing Visibility
                </label>
                <select
                  value={settingsDraft.pricingMode}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      pricingMode: e.target.value as PricingMode,
                    })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA] bg-white"
                >
                  <option value="public">1. Public Pricing (Visible to all visitors)</option>
                  <option value="login_required">
                    2. Login-Based Pricing (Logged-in customers only)
                  </option>
                  <option value="approved_wholesale">
                    3. Approved Wholesale Pricing (Admin-approved accounts only)
                  </option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">WhatsApp Number (with 91)</label>
                  <input
                    type="text"
                    value={settingsDraft.whatsappNumber}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={settingsDraft.phoneNumber}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, phoneNumber: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Business Address</label>
                <input
                  type="text"
                  value={settingsDraft.address}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Business Hours</label>
                <input
                  type="text"
                  value={settingsDraft.businessHours}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, businessHours: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Privacy Policy</label>
                <textarea
                  rows={2}
                  value={settingsDraft.privacyPolicy}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, privacyPolicy: e.target.value })
                  }
                  className="w-full p-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Terms & Conditions</label>
                <textarea
                  rows={2}
                  value={settingsDraft.termsConditions}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, termsConditions: e.target.value })
                  }
                  className="w-full p-3 rounded-xl border border-[#EAEAEA]"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#C81020] text-white font-semibold cursor-pointer"
              >
                Save Website Settings
              </button>
            </form>
          )}

          {/* 13. REPORTS & ANALYTICS */}
          {tab === 'reports' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="font-display text-lg font-bold text-[#171717]">
                  Business Reports & Analytics
                </h2>
                <button
                  type="button"
                  onClick={exportAnalyticsCsv}
                  className="px-4 py-2 rounded-xl bg-[#171717] text-white text-xs font-semibold cursor-pointer"
                >
                  Export Report CSV
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-[#EAEAEA] rounded-2xl p-5">
                  <div className="text-xs text-[#777777]">Enquiry Conversion Rate</div>
                  <div className="font-display text-3xl font-extrabold text-[#171717] tabular-nums mt-1">
                    {analytics.conversionRate}%
                  </div>
                </div>
                <div className="bg-white border border-[#EAEAEA] rounded-2xl p-5">
                  <div className="text-xs text-[#777777]">Confirmed Order Volume</div>
                  <div className="font-display text-3xl font-extrabold text-[#171717] tabular-nums mt-1">
                    {formatINR(
                      orders.reduce(
                        (s, o) => s + (o.confirmedTotal || o.estimatedTotal || 0),
                        0,
                      ),
                    )}
                  </div>
                </div>
                <div className="bg-white border border-[#EAEAEA] rounded-2xl p-5">
                  <div className="text-xs text-[#777777]">Best-Performing SKUs Tracked</div>
                  <div className="font-display text-3xl font-extrabold text-[#171717] tabular-nums mt-1">
                    {analytics.popularProducts.length}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 14. ADMIN USERS */}
          {tab === 'admin_users' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!admUid.trim() || !admEmail.trim() || !admName.trim()) return;
                  try {
                    await adminSaveAdminUser(
                      {
                        uid: admUid.trim(),
                        email: admEmail.trim(),
                        name: admName.trim(),
                        adminRole: admRole,
                        active: true,
                      },
                      true,
                    );
                    setAdmUid('');
                    setAdmEmail('');
                    setAdmName('');
                    await loadAllAdminData();
                    showToast('Admin user added.');
                  } catch (err) {
                    showToast(formatUserFriendlyError(err, 'Unable to add admin user.'));
                  }
                }}
                className="bg-white border border-[#EAEAEA] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs items-end"
              >
                <input
                  type="text"
                  required
                  placeholder="Firebase Auth UID *"
                  value={admUid}
                  onChange={(e) => setAdmUid(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-[#EAEAEA] font-mono"
                />
                <input
                  type="email"
                  required
                  placeholder="Email *"
                  value={admEmail}
                  onChange={(e) => setAdmEmail(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
                <input
                  type="text"
                  required
                  placeholder="Name *"
                  value={admName}
                  onChange={(e) => setAdmName(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-[#EAEAEA]"
                />
                <select
                  value={admRole}
                  onChange={(e) => setAdmRole(e.target.value as AdminUserRecord['adminRole'])}
                  className="h-10 px-3 rounded-xl border border-[#EAEAEA] bg-white"
                >
                  <option value="super_admin">Super Admin</option>
                  <option value="catalog_manager">Catalog Manager</option>
                  <option value="order_manager">Order Manager</option>
                </select>
                <button
                  type="submit"
                  className="h-10 rounded-xl bg-[#C81020] text-white font-semibold cursor-pointer"
                >
                  Add Admin
                </button>
              </form>

              <div className="bg-white border border-[#EAEAEA] rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F5F5F5] border-b border-[#EAEAEA] text-[#777777]">
                    <tr>
                      <th className="p-3">UID</th>
                      <th className="p-3">Name</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {adminUsers.map((a) => (
                      <tr key={a.uid}>
                        <td className="p-3 font-mono">{a.uid}</td>
                        <td className="p-3 font-semibold">{a.name}</td>
                        <td className="p-3">{a.email}</td>
                        <td className="p-3 capitalize">{a.adminRole.replace(/_/g, ' ')}</td>
                        <td className="p-3">{a.active ? 'Active' : 'Disabled'}</td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await adminSaveAdminUser({ ...a, active: !a.active }, false);
                                await loadAllAdminData();
                                showToast(`Admin ${a.active ? 'disabled' : 'enabled'}.`);
                              } catch (err) {
                                showToast(formatUserFriendlyError(err, 'Unable to update admin user.'));
                              }
                            }}
                            className="px-3 py-1 rounded-lg border border-[#EAEAEA] font-semibold cursor-pointer"
                          >
                            {a.active ? 'Disable' : 'Enable'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
