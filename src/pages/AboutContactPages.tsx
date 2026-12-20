import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Clock, MapPin, MessageCircle, Phone } from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { buildGeneralWhatsAppMessage, buildWhatsAppUrl } from '../lib/brandTruth';
import { formatUserFriendlyError } from '../lib/firebase';
import { createWholesaleEnquiry } from '../lib/firestoreService';

export function AboutPage() {
  const { homepageContent, settings } = useStore();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 lg:py-16 space-y-10">
      <SEOHead
        title="About Kavya Enterprises | Mobile Accessories Wholesaler in Gaffar Market"
        description="Learn about Kavya Enterprises, importer and wholesaler of mobile accessories at Gaffar Market, Karol Bagh, New Delhi."
      />

      <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl p-8 sm:p-12 space-y-4">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C81020]">
          Gaffar Market · Karol Bagh · New Delhi
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#171717] tracking-tight">
          {homepageContent.aboutHeading}
        </h1>
        <p className="text-base text-[#555555] leading-relaxed max-w-3xl">
          {homepageContent.aboutBody}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-[#EAEAEA] rounded-2xl p-6 space-y-2.5">
          <MapPin className="w-5 h-5 text-[#C81020]" />
          <h2 className="font-display font-bold text-base text-[#171717]">Wholesale Office</h2>
          <p className="text-sm text-[#555555] leading-relaxed">{settings.address}</p>
        </div>
        <div className="bg-white border border-[#EAEAEA] rounded-2xl p-6 space-y-2.5">
          <Clock className="w-5 h-5 text-[#C81020]" />
          <h2 className="font-display font-bold text-base text-[#171717]">Business Hours</h2>
          <p className="text-sm text-[#555555] leading-relaxed">{settings.businessHours}</p>
        </div>
        <div className="bg-white border border-[#EAEAEA] rounded-2xl p-6 space-y-2.5">
          <Phone className="w-5 h-5 text-[#C81020]" />
          <h2 className="font-display font-bold text-base text-[#171717]">Direct Contact</h2>
          <p className="text-sm text-[#555555] tabular-nums">Phone: {settings.phoneNumber}</p>
          <p className="text-sm text-[#555555] tabular-nums">
            WhatsApp: +91 {settings.whatsappNumber.replace(/^91/, '')}
          </p>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { settings, categories, showToast } = useStore();
  const { user, userProfile } = useAuth();

  const [fullName, setFullName] = useState(userProfile?.displayName || '');
  const [mobileNumber, setMobileNumber] = useState(userProfile?.phone || '');
  const [businessName, setBusinessName] = useState(userProfile?.businessName || '');
  const [city, setCity] = useState(userProfile?.city || '');
  const [category, setCategory] = useState(categories[0]?.name || 'Mobile Covers & Cases');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [refCode, setRefCode] = useState<string | null>(null);

  useEffect(() => {
    if (!userProfile) return;
    setFullName((prev) => prev || userProfile.displayName || '');
    setMobileNumber((prev) => prev || userProfile.phone || '');
    setBusinessName((prev) => prev || userProfile.businessName || '');
    setCity((prev) => prev || userProfile.city || '');
  }, [userProfile]);

  useEffect(() => {
    if (categories.length > 0 && !category) {
      setCategory(categories[0].name);
    }
  }, [categories, category]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast('Please enter your full name (at least 2 characters).');
      return;
    }
    if (mobileNumber.replace(/\s+/g, '').length < 7) {
      showToast('Please enter a valid mobile number (at least 7 digits).');
      return;
    }
    if (!message.trim()) {
      showToast('Please enter a message for our team.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await createWholesaleEnquiry({
        userId: user?.emailVerified ? user.uid : null,
        source: 'homepage_form',
        fullName,
        mobileNumber,
        businessName,
        city,
        category,
        approximateQuantity: 'General Contact Enquiry',
        preferredContact: 'WhatsApp',
        message,
        items: [],
      });
      setRefCode(res.enquiryNumber);
      setMessage('');
      showToast(`Enquiry ${res.enquiryNumber} submitted.`);
    } catch (err) {
      showToast(formatUserFriendlyError(err, 'Unable to send message.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <SEOHead
        title="Contact Kavya Enterprises | Gaffar Market, Karol Bagh, New Delhi"
        description="Contact Kavya Enterprises for wholesale mobile accessories in Gaffar Market, Karol Bagh, New Delhi. Call +91 8102232758 or WhatsApp +91 9560645629."
      />

      <div className="lg:col-span-5 space-y-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C81020]">
            Karol Bagh Wholesale Office
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#171717] mt-1 tracking-tight">
            Contact Us
          </h1>
          <p className="text-sm text-[#666666] mt-1.5">
            Visit our Gaffar Market wholesale office or message our trade desk directly.
          </p>
        </div>

        <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-2xl p-6 space-y-4 text-sm">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[#C81020] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-[#171717]">Office Address</div>
              <div className="text-[#555555] mt-0.5 leading-relaxed">{settings.address}</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-[#C81020] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-[#171717]">Phone</div>
              <div className="text-[#555555] mt-0.5 tabular-nums">{settings.phoneNumber}</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MessageCircle className="w-5 h-5 text-[#C81020] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-[#171717]">WhatsApp</div>
              <a
                href={buildWhatsAppUrl(buildGeneralWhatsAppMessage(), settings.whatsappNumber)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#C81020] font-semibold hover:underline tabular-nums"
              >
                +91 {settings.whatsappNumber.replace(/^91/, '')}
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-[#C81020] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-[#171717]">Business Hours</div>
              <div className="text-[#555555] mt-0.5">{settings.businessHours}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-white border border-[#EAEAEA] rounded-3xl p-7 sm:p-8 shadow-xs">
        <h2 className="font-display text-xl font-extrabold text-[#171717] mb-5">
          Send a Trade Message
        </h2>
        {refCode ? (
          <div className="p-8 rounded-2xl bg-[#F5F5F5] border border-[#EAEAEA] text-center space-y-3">
            <div className="font-display font-bold text-lg text-[#171717]">
              Thank You! Reference: <span className="font-mono">{refCode}</span>
            </div>
            <button
              type="button"
              onClick={() => setRefCode(null)}
              className="px-5 py-2.5 rounded-xl bg-[#171717] text-white text-xs font-semibold cursor-pointer"
            >
              Send Another Message
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
              <input
                type="tel"
                required
                placeholder="Mobile Number *"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
              <input
                type="text"
                placeholder="Business / Shop Name"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
              <input
                type="text"
                placeholder="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-[#EAEAEA] text-sm bg-white focus:outline-none focus:border-[#171717]"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <textarea
              rows={4}
              required
              placeholder="How can we help your business?"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-[#EAEAEA] text-sm focus:outline-none focus:border-[#171717]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-7 py-3.5 rounded-xl bg-[#C81020] text-white text-sm font-semibold hover:bg-[#A50D1A] transition-colors cursor-pointer"
            >
              {submitting ? 'Sending...' : 'Send Enquiry'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function PolicyPage() {
  const { type } = useParams<{ type: string }>();
  const { settings } = useStore();

  const map: Record<string, { title: string; body: string }> = {
    privacy: { title: 'Privacy Policy', body: settings.privacyPolicy },
    terms: { title: 'Terms and Conditions', body: settings.termsConditions },
    returns: { title: 'Return and Refund Policy', body: settings.returnPolicy },
    shipping: { title: 'Shipping Policy', body: settings.shippingPolicy },
  };
  const active = map[type || 'privacy'] || map.privacy;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <SEOHead title={`${active.title} | Kavya Enterprises`} description={active.body.slice(0, 150)} />
      <div className="bg-white border border-[#EAEAEA] rounded-3xl p-8 sm:p-12 space-y-4">
        <h1 className="font-display text-3xl font-extrabold text-[#171717] tracking-tight">
          {active.title}
        </h1>
        <p className="text-sm text-[#555555] leading-relaxed whitespace-pre-line">{active.body}</p>
      </div>
    </div>
  );
}
