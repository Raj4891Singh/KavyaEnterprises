import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgePercent,
  Bell,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Heart,
  LogOut,
  MailCheck,
  Package,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Tag,
  Ticket,
  UserCheck,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SEOHead } from '../components/SEOHead';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { formatUserFriendlyError } from '../lib/firebase';
import {
  fetchUserEnquiries,
  fetchUserNotifications,
  fetchUserOrders,
  markNotificationRead,
  upsertOwnUserProfile,
} from '../lib/firestoreService';
import { formatINR } from '../lib/pricing';
import { CustomerNotification, Enquiry, WholesaleOrder } from '../types';

type CustomerTab = 'orders' | 'profile' | 'wishlist' | 'coupons' | 'offers' | 'notifications';

function formatTimestamp(ts: unknown): string {
  try {
    if (!ts) return 'Recent';
    const d =
      typeof ts === 'object' && ts !== null && 'toDate' in ts
        ? (ts as { toDate: () => Date }).toDate()
        : ts instanceof Date
          ? ts
          : null;
    if (!d) return 'Recent';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

export function AccountPage() {
  const {
    user,
    userProfile,
    authReady,
    isAdminSession,
    isApprovedWholesale,
    enterCustomerPortal,
    signInWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendResetPassword,
    resendVerification,
    logout,
    refreshProfile,
  } = useAuth();
  const { products, wishlist, coupons, offers, showToast } = useStore();

  const [activeTab, setActiveTab] = useState<CustomerTab>('orders');
  const [ordersSubTab, setOrdersSubTab] = useState<'orders' | 'enquiries'>('orders');
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [authTab, setAuthTab] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regBusiness, setRegBusiness] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regWholesale, setRegWholesale] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Profile editor state
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [businessType, setBusinessType] = useState('Retailer');
  const [savingProfile, setSavingProfile] = useState(false);

  // Customer data
  const [orders, setOrders] = useState<WholesaleOrder[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [readBroadcastIds, setReadBroadcastIds] = useState<string[]>([]);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setPhone(userProfile.phone || '');
      setBusinessName(userProfile.businessName || '');
      setCity(userProfile.city || '');
      setAddress(userProfile.address || '');
      setGstNumber(userProfile.gstNumber || '');
      setBusinessType(userProfile.businessType || 'Retailer');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!user || !user.emailVerified || isAdminSession) return;
    try {
      const stored = localStorage.getItem(`ke_read_broadcasts_${user.uid}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) setReadBroadcastIds(parsed);
      }
    } catch {
      // ignore localStorage read issues
    }

    Promise.all([
      fetchUserOrders(user.uid),
      fetchUserEnquiries(user.uid),
      fetchUserNotifications(user.uid),
    ])
      .then(([ords, enqs, notifs]) => {
        setOrders(ords);
        setEnquiries(enqs);
        setNotifications(notifs);
      })
      .catch(() => {});
  }, [user, isAdminSession]);

  const savedProducts = useMemo(
    () => products.filter((p) => wishlist.some((w) => w.productId === p.id)),
    [products, wishlist],
  );

  const activeCoupons = useMemo(
    () =>
      coupons.filter((c) => {
        if (!c.isActive) return false;
        if (c.expiresAt) {
          const exp = new Date(c.expiresAt);
          if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) return false;
        }
        return true;
      }),
    [coupons],
  );

  const activeOffers = useMemo(() => offers.filter((o) => o.isActive), [offers]);

  const isNotifRead = (n: CustomerNotification) =>
    n.userId === 'all' ? readBroadcastIds.includes(n.id) : n.isRead;

  const unreadNotifCount = useMemo(
    () =>
      notifications.filter((n) =>
        n.userId === 'all' ? !readBroadcastIds.includes(n.id) : !n.isRead,
      ).length,
    [notifications, readBroadcastIds],
  );

  const displayedNotifications = useMemo(
    () => (notifFilter === 'unread' ? notifications.filter((n) => !isNotifRead(n)) : notifications),
    [notifications, notifFilter, readBroadcastIds],
  );

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      showToast(`Copied coupon code ${code}`);
      setTimeout(() => setCopiedCode(null), 2200);
    } catch {
      showToast(`Coupon code: ${code}`);
    }
  };

  const handleMarkAsRead = async (notif: CustomerNotification) => {
    if (isNotifRead(notif) || !user) return;
    if (notif.userId === 'all') {
      const next = Array.from(new Set([...readBroadcastIds, notif.id]));
      setReadBroadcastIds(next);
      try {
        localStorage.setItem(`ke_read_broadcasts_${user.uid}`, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return;
    }

    try {
      await markNotificationRead(notif.id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === notif.id ? { ...item, isRead: true } : item)),
      );
    } catch (err) {
      showToast(formatUserFriendlyError(err, 'Unable to update notification.'));
    }
  };

  const handleMarkAllRead = async () => {
    if (!user || unreadNotifCount === 0) return;
    const unreadPersonal = notifications.filter((n) => n.userId !== 'all' && !n.isRead);
    const unreadBroadcasts = notifications.filter((n) => n.userId === 'all');

    if (unreadBroadcasts.length > 0) {
      const next = Array.from(
        new Set([...readBroadcastIds, ...unreadBroadcasts.map((b) => b.id)]),
      );
      setReadBroadcastIds(next);
      try {
        localStorage.setItem(`ke_read_broadcasts_${user.uid}`, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
    }

    if (unreadPersonal.length > 0) {
      try {
        await Promise.all(unreadPersonal.map((n) => markNotificationRead(n.id)));
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      } catch (err) {
        showToast(formatUserFriendlyError(err, 'Unable to mark all notifications read.'));
        return;
      }
    }
    showToast('All notifications marked as read.');
  };

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in is not enabled in Firebase Console yet. Please use Google Sign-In below, or enable Email/Password under Firebase Console → Authentication → Sign-in method.';
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
      return 'Incorrect email or password.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'An account with this email already exists.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Password must be at least 6 characters.';
    }
    return msg;
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle('customer');
      showToast('Signed in to your Customer Account.');
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthBusy(true);
    try {
      if (authTab === 'login') {
        await loginWithEmail(email, password, 'customer');
        showToast('Signed in to your Customer Account.');
      } else if (authTab === 'register') {
        const res = await registerWithEmail({
          email,
          password,
          displayName: regName,
          phone: regPhone,
          businessName: regBusiness,
          city: regCity,
          requestWholesale: regWholesale,
        });
        if (res.needsVerification) {
          setAuthNotice(
            'Account created! Please check your inbox and verify your email address before continuing.',
          );
        } else {
          showToast('Customer account registered successfully.');
        }
      } else if (authTab === 'reset') {
        await sendResetPassword(email);
        setAuthNotice('Password reset email sent. Please check your inbox.');
      }
    } catch (err) {
      setAuthError(mapAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfile = async (requestWholesale = false) => {
    if (!user) return;
    setSavingProfile(true);
    try {
      await upsertOwnUserProfile(
        user.uid,
        {
          displayName,
          email: user.email || '',
          phone,
          businessName,
          city,
          address,
          gstNumber,
          businessType,
          requestWholesale,
        },
        userProfile,
      );
      await refreshProfile();
      showToast(
        requestWholesale
          ? 'Wholesale trade application submitted for admin review.'
          : 'Profile updated successfully.',
      );
    } catch (err) {
      showToast(formatUserFriendlyError(err, 'Unable to save profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      showToast('Logged out successfully.');
    } catch (err) {
      showToast(formatUserFriendlyError(err, 'Unable to log out right now.'));
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="h-64 rounded-3xl bg-[#F5F5F5] animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <SEOHead
          title="Customer Login & Registration | Kavya Enterprises"
          description="Sign in or register for a Kavya Enterprises customer account to view orders, profile, wishlist, coupons, offers, and notifications."
        />
        <div className="bg-white border border-[#EAEAEA] rounded-3xl p-7 sm:p-10 space-y-6 shadow-xs">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C81020]">
              Customer Account Portal
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717] mt-1 tracking-tight">
              Customer Login & Registration
            </h1>
            <p className="text-sm text-[#777777] mt-1.5">
              Sign in to view your orders, business profile, saved wishlist, coupons, offers, and
              notifications.
            </p>
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={handleGoogleSignIn}
            className="w-full h-12 rounded-xl bg-[#171717] text-white text-sm font-semibold hover:bg-black transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
          >
            Continue with Google as Customer
          </button>

          <div className="flex items-center gap-3 text-xs text-[#777777]">
            <div className="flex-1 h-px bg-[#EAEAEA]" />
            <span>or sign in with email</span>
            <div className="flex-1 h-px bg-[#EAEAEA]" />
          </div>

          <div className="flex gap-1 p-1 rounded-xl bg-[#F5F5F5] border border-[#EAEAEA]">
            {(
              [
                { id: 'login', label: 'Login' },
                { id: 'register', label: 'Register' },
                { id: 'reset', label: 'Forgot Password' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setAuthTab(t.id);
                  setAuthError(null);
                  setAuthNotice(null);
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  authTab === t.id ? 'bg-white text-[#171717] shadow-xs' : 'text-[#777777]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {authError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#C81020]">
              {authError}
            </div>
          )}
          {authNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {authNotice}
            </div>
          )}

          <form onSubmit={handleEmailAuth} className="space-y-3.5">
            {authTab === 'register' && (
              <>
                <input
                  type="text"
                  required
                  placeholder="Full Name *"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="tel"
                    placeholder="Mobile Number"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                  />
                  <input
                    type="text"
                    placeholder="City"
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Business / Shop Name"
                  value={regBusiness}
                  onChange={(e) => setRegBusiness(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                />
              </>
            )}

            <input
              type="email"
              required
              placeholder="Customer Email Address *"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
            />

            {authTab !== 'reset' && (
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password *"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
            )}

            {authTab === 'register' && (
              <label className="flex items-center gap-2 text-xs text-[#171717] cursor-pointer">
                <input
                  type="checkbox"
                  checked={regWholesale}
                  onChange={(e) => setRegWholesale(e.target.checked)}
                />
                <span>Request Wholesale Buyer Account approval</span>
              </label>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full h-12 rounded-xl bg-[#C81020] text-white text-sm font-semibold hover:bg-[#A50D1A] transition-colors cursor-pointer"
            >
              {authBusy
                ? 'Please wait...'
                : authTab === 'login'
                  ? 'Customer Sign In'
                  : authTab === 'register'
                    ? 'Create Customer Account'
                    : 'Send Reset Link'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#F0F0F0] flex items-center justify-between text-xs text-[#777777]">
            <span>Store Administrator?</span>
            <Link to="/admin/login" className="font-semibold text-[#171717] hover:text-[#C81020]">
              Go to Admin Login →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isAdminSession) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <SEOHead
          title="Portal Separation | Kavya Enterprises"
          description="Admin Login and Customer Login are separated at Kavya Enterprises."
        />
        <div className="bg-white border border-[#EAEAEA] rounded-3xl p-8 text-center space-y-4 shadow-xs">
          <ShieldAlert className="w-11 h-11 text-[#C81020] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#171717]">
            Admin Session Active
          </h1>
          <p className="text-sm text-[#555555] leading-relaxed">
            You are currently logged in through the <strong>Admin Login</strong> portal as{' '}
            <strong>{user.email}</strong>. Customer Login and Admin Login are kept separate.
          </p>
          <div className="flex flex-col gap-2.5 pt-2">
            <Link
              to="/admin"
              className="w-full py-3 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A]"
            >
              Return to Admin Console
            </Link>
            <button
              type="button"
              onClick={enterCustomerPortal}
              className="w-full py-3 rounded-xl bg-[#171717] text-white text-xs font-semibold hover:bg-black cursor-pointer"
            >
              Switch to Customer View (Orders & Wishlist Only)
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-3 rounded-xl border border-[#EAEAEA] text-xs font-semibold text-[#666666] hover:text-[#171717] cursor-pointer"
            >
              Logout & Sign In as Customer
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white border border-[#EAEAEA] rounded-3xl p-8 text-center space-y-4">
          <MailCheck className="w-12 h-12 text-[#C81020] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#171717]">Verify Your Email</h1>
          <p className="text-sm text-[#555555]">
            We sent a verification link to <strong>{user.email}</strong>. Please click the link in
            your inbox, then refresh below.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  await user.reload();
                  await refreshProfile();
                  if (!user.emailVerified) {
                    showToast('Email is not verified yet. Please click the link in your inbox.');
                  }
                } catch (err) {
                  showToast(formatUserFriendlyError(err, 'Unable to check verification status.'));
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-[#C81020] text-white text-xs font-semibold cursor-pointer"
            >
              I Verified My Email
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await resendVerification();
                  showToast('Verification email resent.');
                } catch (err) {
                  showToast(
                    mapAuthError(err).includes('too-many-requests')
                      ? 'Please wait a moment before requesting another verification email.'
                      : formatUserFriendlyError(err, 'Unable to resend verification email.'),
                  );
                }
              }}
              className="px-5 py-2.5 rounded-xl border border-[#EAEAEA] text-xs font-semibold cursor-pointer"
            >
              Resend Email
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-5 py-2.5 rounded-xl border border-[#EAEAEA] text-xs font-semibold text-[#777777] cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    );
  }

  const customerNav: {
    id: CustomerTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: 'orders',
      label: 'Orders',
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: orders.length,
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: <UserCheck className="w-4 h-4" />,
    },
    {
      id: 'wishlist',
      label: 'Wishlist',
      icon: <Heart className="w-4 h-4" />,
      badge: savedProducts.length,
    },
    {
      id: 'coupons',
      label: 'Coupons',
      icon: <Ticket className="w-4 h-4" />,
      badge: activeCoupons.length,
    },
    {
      id: 'offers',
      label: 'Offers',
      icon: <BadgePercent className="w-4 h-4" />,
      badge: activeOffers.length,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badge: unreadNotifCount,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-7">
      <SEOHead
        title="Customer Account | Kavya Enterprises"
        description="View your orders, profile, wishlist, coupons, wholesale offers, and notifications at Kavya Enterprises."
      />

      {/* Top Customer Summary Header */}
      <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-bold text-[#C81020] uppercase tracking-wider">
              {isApprovedWholesale ? 'Approved Wholesale Customer' : 'Customer Account'}
            </span>
            <span className="text-[#CCCCCC]">·</span>
            <span className="text-[#666666]">
              Wholesale Status:{' '}
              <strong className="capitalize text-[#171717]">
                {userProfile?.wholesaleStatus || 'none'}
              </strong>
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#171717] tracking-tight">
            {userProfile?.businessName || userProfile?.displayName || user.email}
          </h1>
          <p className="text-sm text-[#666666]">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/products"
            className="px-4 py-2.5 rounded-xl bg-white border border-[#EAEAEA] text-xs font-semibold text-[#171717] hover:border-[#171717] transition-colors"
          >
            Browse Catalog
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#171717] text-white text-xs font-semibold hover:bg-[#C81020] cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      {/* Customer Account Layout: Sidebar + Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Navigation Rail */}
        <aside className="lg:col-span-3 bg-white border border-[#EAEAEA] rounded-3xl p-3 space-y-1">
          <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#777777]">
            Customer Menu
          </div>
          <div className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
            {customerNav.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#C81020] text-white'
                      : 'text-[#171717] hover:bg-[#F5F5F5]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`tabular-nums text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        active ? 'bg-white/20 text-white' : 'bg-[#F5F5F5] text-[#171717]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="hidden lg:block my-2 border-t border-[#F0F0F0]" />

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#777777] hover:text-[#C81020] hover:bg-red-50/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* Right Content Area */}
        <section className="lg:col-span-9 min-w-0">
          {/* 1. ORDERS TAB */}
          {activeTab === 'orders' && (
            <div className="bg-white border border-[#EAEAEA] rounded-3xl p-6 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F0F0F0] pb-4">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#171717]">
                    My Orders & Enquiries
                  </h2>
                  <p className="text-xs text-[#777777] mt-1">
                    Track your submitted wholesale order requests, dispatch details, and quotations.
                  </p>
                </div>
                <div className="inline-flex p-1 rounded-xl bg-[#F5F5F5] border border-[#EAEAEA] self-start">
                  <button
                    type="button"
                    onClick={() => setOrdersSubTab('orders')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      ordersSubTab === 'orders'
                        ? 'bg-white text-[#171717] shadow-xs'
                        : 'text-[#777777]'
                    }`}
                  >
                    Orders ({orders.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrdersSubTab('enquiries')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      ordersSubTab === 'enquiries'
                        ? 'bg-white text-[#171717] shadow-xs'
                        : 'text-[#777777]'
                    }`}
                  >
                    Enquiries ({enquiries.length})
                  </button>
                </div>
              </div>

              {ordersSubTab === 'orders' ? (
                orders.length === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <ShoppingBag className="w-10 h-10 text-[#CCCCCC] mx-auto" />
                    <h3 className="font-display text-base font-bold text-[#171717]">
                      No Orders Placed Yet
                    </h3>
                    <p className="text-xs text-[#777777] max-w-md mx-auto">
                      Add wholesale mobile accessories to your Enquiry Cart to submit a bulk order
                      request.
                    </p>
                    <Link
                      to="/products"
                      className="inline-block px-6 py-2.5 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A]"
                    >
                      Browse Products
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="border border-[#EAEAEA] rounded-2xl p-5 space-y-4 hover:border-[#D4D4D4] transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#F5F5F5]">
                          <div>
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono text-sm font-bold text-[#171717]">
                                {ord.orderNumber}
                              </span>
                              <span className="text-[11px] font-semibold text-[#C81020]">
                                · {ord.status}
                              </span>
                            </div>
                            <div className="text-xs text-[#777777] mt-0.5">
                              Placed on {formatTimestamp(ord.createdAt)} · {ord.city || 'Trade Order'}
                            </div>
                          </div>
                          <div className="text-left sm:text-right tabular-nums">
                            <div className="font-display text-base font-extrabold text-[#171717]">
                              {ord.confirmedTotal > 0
                                ? formatINR(ord.confirmedTotal)
                                : ord.estimatedTotal > 0
                                  ? `Est. ${formatINR(ord.estimatedTotal)}`
                                  : 'Quote Pending'}
                            </div>
                            {ord.couponCode && (
                              <div className="text-[11px] text-emerald-700 font-medium">
                                Coupon {ord.couponCode} (-{formatINR(ord.discountAmount || 0)})
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="divide-y divide-[#F5F5F5]">
                          {ord.items.map((item, idx) => (
                            <div
                              key={idx}
                              className="py-2 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Package className="w-4 h-4 text-[#777777] shrink-0" />
                                <span className="font-medium text-[#171717] truncate">
                                  {item.productName}
                                </span>
                                {item.selectedColor && (
                                  <span className="text-[#777777] shrink-0">
                                    ({item.selectedColor})
                                  </span>
                                )}
                              </div>
                              <div className="tabular-nums text-[#555555] shrink-0">
                                {item.quantity} pcs
                                {item.lineTotal > 0 ? ` · ${formatINR(item.lineTotal)}` : ''}
                              </div>
                            </div>
                          ))}
                        </div>

                        {ord.trackingNumber && (
                          <div className="p-3 rounded-xl bg-[#F5F5F5] text-xs text-[#171717] flex items-center justify-between gap-2">
                            <span>
                              Courier: <strong>{ord.courierName || 'Standard Dispatch'}</strong>
                            </span>
                            <span className="font-mono font-semibold text-[#C81020]">
                              AWB: {ord.trackingNumber}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )
              ) : enquiries.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <ClipboardList className="w-10 h-10 text-[#CCCCCC] mx-auto" />
                  <p className="text-sm font-semibold text-[#171717]">No Enquiries Yet</p>
                  <p className="text-xs text-[#777777]">
                    Enquiries submitted while signed in appear here with live status updates.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#EAEAEA]">
                  {enquiries.map((enq) => (
                    <div
                      key={enq.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-mono text-sm font-bold text-[#171717]">
                          {enq.enquiryNumber}
                        </div>
                        <div className="text-xs text-[#777777] mt-0.5">
                          {enq.category || 'Wholesale'} · {formatTimestamp(enq.createdAt)} · Status:{' '}
                          <strong className="text-[#171717]">{enq.status}</strong>
                        </div>
                      </div>
                      <div className="text-right tabular-nums text-sm font-semibold text-[#171717]">
                        {enq.quotedTotal > 0
                          ? `Quoted: ${formatINR(enq.quotedTotal)}`
                          : 'Under Review'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 2. PROFILE TAB */}
          {activeTab === 'profile' && (
            <div className="bg-white border border-[#EAEAEA] rounded-3xl p-6 sm:p-7 space-y-5">
              <div className="flex items-center justify-between border-b border-[#F0F0F0] pb-4">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#171717]">
                    My Customer Profile
                  </h2>
                  <p className="text-xs text-[#777777] mt-1">
                    Keep your contact, business name, and GSTIN up to date for faster quotations.
                  </p>
                </div>
                <UserCheck className="w-5 h-5 text-[#C81020]" />
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">
                      Business / Shop Name
                    </label>
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">
                      Business Type
                    </label>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm bg-white focus:outline-none focus:border-[#171717]"
                    >
                      <option value="Retailer">Retailer</option>
                      <option value="Dealer">Dealer</option>
                      <option value="Wholesaler">Wholesaler</option>
                      <option value="Distributor">Distributor</option>
                      <option value="Online Seller">Online Seller</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#666666] mb-1">
                      GSTIN (Optional)
                    </label>
                    <input
                      type="text"
                      value={gstNumber}
                      onChange={(e) => setGstNumber(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#666666] mb-1">
                    Delivery Address
                  </label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full p-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
                  />
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={() => handleSaveProfile(false)}
                    className="px-6 py-2.5 rounded-xl bg-[#171717] text-white text-xs font-semibold hover:bg-black cursor-pointer transition-colors"
                  >
                    {savingProfile ? 'Saving...' : 'Save Profile'}
                  </button>

                  {userProfile?.wholesaleStatus === 'none' && (
                    <button
                      type="button"
                      disabled={savingProfile}
                      onClick={() => handleSaveProfile(true)}
                      className="px-6 py-2.5 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A] cursor-pointer transition-colors"
                    >
                      Apply for Wholesale Account
                    </button>
                  )}
                </div>

                {userProfile?.wholesaleStatus === 'pending' && (
                  <div className="p-3.5 rounded-xl bg-[#F5F5F5] border border-[#EAEAEA] text-xs text-[#555555] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#C81020] shrink-0" />
                    Your wholesale buyer verification request is pending admin approval.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. WISHLIST TAB */}
          {activeTab === 'wishlist' && (
            <div className="bg-white border border-[#EAEAEA] rounded-3xl p-6 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0F0F0] pb-4">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#171717]">
                    Saved Wishlist ({savedProducts.length})
                  </h2>
                  <p className="text-xs text-[#777777] mt-1">
                    Products saved to your customer account for quick wholesale restocking.
                  </p>
                </div>
                <Link
                  to="/products"
                  className="text-xs font-semibold text-[#C81020] hover:underline self-start"
                >
                  Explore More Products →
                </Link>
              </div>

              {savedProducts.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <Heart className="w-10 h-10 text-[#CCCCCC] mx-auto" />
                  <h3 className="font-display text-base font-bold text-[#171717]">
                    Your Wishlist is Empty
                  </h3>
                  <p className="text-xs text-[#777777]">
                    Tap the heart icon on any product to bookmark it here.
                  </p>
                  <Link
                    to="/products"
                    className="inline-block px-6 py-2.5 rounded-xl bg-[#171717] text-white text-xs font-semibold hover:bg-[#C81020]"
                  >
                    Browse Wholesale Catalog
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {savedProducts.map((prod) => (
                    <ProductCard key={prod.id} product={prod} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. COUPONS TAB */}
          {activeTab === 'coupons' && (
            <div className="bg-white border border-[#EAEAEA] rounded-3xl p-6 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0F0F0] pb-4">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#171717]">
                    Available Coupons ({activeCoupons.length})
                  </h2>
                  <p className="text-xs text-[#777777] mt-1">
                    Copy any active coupon code and apply it in your Enquiry Cart before checkout.
                  </p>
                </div>
                <Link
                  to="/enquiry-cart"
                  className="px-4 py-2 rounded-xl bg-[#171717] text-white text-xs font-semibold hover:bg-[#C81020] transition-colors self-start"
                >
                  Open Enquiry Cart
                </Link>
              </div>

              {activeCoupons.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Ticket className="w-10 h-10 text-[#CCCCCC] mx-auto" />
                  <p className="text-sm font-semibold text-[#171717]">No Active Coupons Right Now</p>
                  <p className="text-xs text-[#777777]">
                    New wholesale discount codes added by Kavya Enterprises will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeCoupons.map((c) => {
                    const eligible = !c.wholesaleOnly || isApprovedWholesale;
                    return (
                      <div
                        key={c.id}
                        className="border border-[#EAEAEA] rounded-2xl p-5 flex flex-col justify-between gap-4 bg-[#FAFAFA]"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-extrabold tracking-wider px-3 py-1 rounded-lg bg-white border border-[#EAEAEA] text-[#C81020]">
                              {c.code}
                            </span>
                            <span className="text-xs font-bold text-[#171717] tabular-nums">
                              {c.discountType === 'percentage'
                                ? `${c.discountValue}% OFF`
                                : `${formatINR(c.discountValue)} OFF`}
                            </span>
                          </div>
                          <h3 className="font-display font-bold text-sm text-[#171717]">
                            {c.title}
                          </h3>
                          {c.description && (
                            <p className="text-xs text-[#666666] leading-relaxed">
                              {c.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#777777] pt-1">
                            {c.minQuantity > 0 && <span>Min Qty: {c.minQuantity} pcs</span>}
                            {c.minOrderAmount > 0 && (
                              <span>Min Order: {formatINR(c.minOrderAmount)}</span>
                            )}
                            {c.expiresAt && <span>Valid till: {c.expiresAt}</span>}
                          </div>
                          {c.wholesaleOnly && (
                            <div
                              className={`text-[11px] font-semibold ${
                                eligible ? 'text-emerald-700' : 'text-[#C81020]'
                              }`}
                            >
                              {eligible
                                ? 'Eligible for your approved wholesale account'
                                : 'For approved wholesale buyer accounts'}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-[#EAEAEA]">
                          <button
                            type="button"
                            onClick={() => handleCopyCode(c.code)}
                            className="flex-1 h-9 rounded-xl bg-white border border-[#EAEAEA] text-xs font-semibold text-[#171717] hover:border-[#171717] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            {copiedCode === c.code ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                Copy Code
                              </>
                            )}
                          </button>
                          <Link
                            to="/enquiry-cart"
                            className="px-4 h-9 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A] inline-flex items-center justify-center"
                          >
                            Apply
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. OFFERS TAB */}
          {activeTab === 'offers' && (
            <div className="bg-white border border-[#EAEAEA] rounded-3xl p-6 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0F0F0] pb-4">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#171717]">
                    Wholesale Offers & Trade Deals ({activeOffers.length})
                  </h2>
                  <p className="text-xs text-[#777777] mt-1">
                    Current volume pricing deals and promotional offers from Kavya Enterprises.
                  </p>
                </div>
                <Link
                  to="/products"
                  className="px-4 py-2 rounded-xl bg-[#171717] text-white text-xs font-semibold hover:bg-[#C81020] transition-colors self-start"
                >
                  Shop Catalog
                </Link>
              </div>

              {activeOffers.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <BadgePercent className="w-10 h-10 text-[#CCCCCC] mx-auto" />
                  <p className="text-sm font-semibold text-[#171717]">
                    No Active Promotional Offers Yet
                  </p>
                  <p className="text-xs text-[#777777] max-w-md mx-auto">
                    Seasonal bulk deals and trade offers published by Kavya Enterprises will appear
                    here. You can also check the Coupons tab for active discount codes.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeOffers.map((offer) => (
                    <div
                      key={offer.id}
                      className="border border-[#EAEAEA] rounded-2xl p-5 space-y-3 flex flex-col justify-between bg-gradient-to-br from-white to-[#FAFAFA]"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-[#C81020]">
                            {offer.badgeText || 'Trade Offer'}
                          </span>
                          {offer.discountLabel && (
                            <span className="font-bold text-[#171717]">
                              {offer.discountLabel}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-base font-extrabold text-[#171717]">
                          {offer.title}
                        </h3>
                        {offer.description && (
                          <p className="text-xs text-[#666666] leading-relaxed">
                            {offer.description}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#777777] pt-1">
                          {offer.minQuantity > 0 && <span>Min Qty: {offer.minQuantity} pcs</span>}
                          {offer.validUntil && <span>Valid until: {offer.validUntil}</span>}
                          {offer.wholesaleOnly && <span>Wholesale Buyers Only</span>}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EAEAEA]">
                        {offer.couponCode ? (
                          <button
                            type="button"
                            onClick={() => handleCopyCode(offer.couponCode)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5F5F5] border border-[#EAEAEA] text-xs font-mono font-bold text-[#171717] hover:border-[#C81020] cursor-pointer"
                          >
                            <Tag className="w-3 h-3 text-[#C81020]" />
                            {offer.couponCode}
                            {copiedCode === offer.couponCode ? (
                              <Check className="w-3 h-3 text-emerald-700" />
                            ) : (
                              <Copy className="w-3 h-3 text-[#777777]" />
                            )}
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#777777]">Direct Wholesale Deal</span>
                        )}
                        <Link
                          to="/products"
                          className="px-4 py-2 rounded-xl bg-[#C81020] text-white text-xs font-semibold hover:bg-[#A50D1A]"
                        >
                          Explore Items
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. NOTIFICATIONS TAB */}
          {activeTab === 'notifications' && (
            <div className="bg-white border border-[#EAEAEA] rounded-3xl p-6 sm:p-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0F0F0] pb-4">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-[#171717]">
                    Notifications ({notifications.length})
                  </h2>
                  <p className="text-xs text-[#777777] mt-1">
                    Order updates, enquiry quotations, wholesale approval notices, and trade alerts.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex p-1 rounded-xl bg-[#F5F5F5] border border-[#EAEAEA]">
                    <button
                      type="button"
                      onClick={() => setNotifFilter('all')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        notifFilter === 'all' ? 'bg-white text-[#171717] shadow-xs' : 'text-[#777777]'
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotifFilter('unread')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        notifFilter === 'unread'
                          ? 'bg-white text-[#171717] shadow-xs'
                          : 'text-[#777777]'
                      }`}
                    >
                      Unread ({unreadNotifCount})
                    </button>
                  </div>
                  {unreadNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="px-3.5 py-2 rounded-xl border border-[#EAEAEA] text-xs font-semibold text-[#171717] hover:border-[#171717] cursor-pointer"
                    >
                      Mark All Read
                    </button>
                  )}
                </div>
              </div>

              {displayedNotifications.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Bell className="w-10 h-10 text-[#CCCCCC] mx-auto" />
                  <p className="text-sm font-semibold text-[#171717]">
                    {notifFilter === 'unread' ? 'No Unread Notifications' : 'No Notifications Yet'}
                  </p>
                  <p className="text-xs text-[#777777]">
                    Order status updates, quotation alerts, and wholesale announcements appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {displayedNotifications.map((notif) => {
                    const read = isNotifRead(notif);
                    return (
                      <div
                        key={notif.id}
                        className={`p-4 rounded-2xl border transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                          read
                            ? 'bg-white border-[#EAEAEA]'
                            : 'bg-[#FFF9F9] border-[#F2C9CD]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              read ? 'bg-[#F5F5F5] text-[#666666]' : 'bg-[#C81020] text-white'
                            }`}
                          >
                            {notif.type === 'order' ? (
                              <ShoppingBag className="w-4 h-4" />
                            ) : notif.type === 'offer' ? (
                              <Sparkles className="w-4 h-4" />
                            ) : notif.type === 'enquiry' ? (
                              <ClipboardList className="w-4 h-4" />
                            ) : (
                              <Bell className="w-4 h-4" />
                            )}
                          </div>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display font-bold text-sm text-[#171717]">
                                {notif.title}
                              </h3>
                              {!read && (
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#C81020]">
                                  New
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#555555] leading-relaxed">
                              {notif.message}
                            </p>
                            <div className="text-[11px] text-[#888888]">
                              {formatTimestamp(notif.createdAt)} ·{' '}
                              <span className="capitalize">{notif.type}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          {(notif.type === 'order' || notif.type === 'enquiry') && (
                            <button
                              type="button"
                              onClick={() => {
                                handleMarkAsRead(notif);
                                setActiveTab('orders');
                                setOrdersSubTab(notif.type === 'enquiry' ? 'enquiries' : 'orders');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#F5F5F5] text-[11px] font-semibold text-[#171717] hover:bg-[#EAEAEA] cursor-pointer"
                            >
                              View
                            </button>
                          )}
                          {notif.type === 'offer' && (
                            <button
                              type="button"
                              onClick={() => {
                                handleMarkAsRead(notif);
                                setActiveTab('offers');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#F5F5F5] text-[11px] font-semibold text-[#171717] hover:bg-[#EAEAEA] cursor-pointer"
                            >
                              See Offers
                            </button>
                          )}
                          {!read && (
                            <button
                              type="button"
                              onClick={() => handleMarkAsRead(notif)}
                              className="px-3 py-1.5 rounded-lg border border-[#EAEAEA] text-[11px] font-semibold text-[#666666] hover:text-[#171717] cursor-pointer"
                            >
                              Mark Read
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
