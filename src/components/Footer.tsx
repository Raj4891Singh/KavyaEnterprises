import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildGeneralWhatsAppMessage, buildWhatsAppUrl } from '../lib/brandTruth';

export function Footer() {
  const { categories, settings } = useStore();
  const whatsappHref = buildWhatsAppUrl(buildGeneralWhatsAppMessage(), settings.whatsappNumber);

  return (
    <footer className="bg-[#171717] text-white border-t border-[#262626]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
        {/* Brand Column */}
        <div className="lg:col-span-4 space-y-5">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/logo_50f5d023.jpg"
              alt="Kavya Enterprises logo"
              className="w-11 h-11 rounded-xl object-contain bg-white p-0.5 shrink-0"
            />
            <div>
              <span className="block font-display font-extrabold text-lg text-white tracking-tight">
                {settings.brandName}
              </span>
              <span className="block text-[11px] uppercase tracking-[0.12em] text-[#A3A3A3]">
                Gaffar Market · New Delhi
              </span>
            </div>
          </div>
          <p className="text-sm text-[#A3A3A3] leading-relaxed max-w-sm">
            {settings.footerDescription}
          </p>
          <div className="flex items-center gap-2.5 pt-1">
            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl border border-[#333333] text-xs font-medium text-white hover:border-[#C81020] hover:bg-[#C81020]/10 transition-colors"
            >
              Instagram
            </a>
            <a
              href={settings.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl border border-[#333333] text-xs font-medium text-white hover:border-[#C81020] hover:bg-[#C81020]/10 transition-colors"
            >
              Facebook
            </a>
          </div>
        </div>

        {/* Quick Links */}
        <div className="lg:col-span-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white mb-5">
            Quick Links
          </h3>
          <ul className="space-y-3 text-sm text-[#A3A3A3]">
            <li>
              <Link to="/" className="hover:text-white transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link to="/products" className="hover:text-white transition-colors">
                All Wholesale Products
              </Link>
            </li>
            <li>
              <Link to="/enquiry-cart" className="hover:text-white transition-colors">
                Wholesale Enquiry Cart
              </Link>
            </li>
            <li>
              <Link to="/account" className="hover:text-white transition-colors">
                Customer Account
              </Link>
            </li>
            <li>
              <Link to="/admin/login" className="hover:text-white transition-colors">
                Admin Login
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-white transition-colors">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-white transition-colors">
                Contact Us
              </Link>
            </li>
          </ul>
        </div>

        {/* Product Categories */}
        <div className="lg:col-span-3">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white mb-5">
            Product Categories
          </h3>
          <ul className="space-y-3 text-sm text-[#A3A3A3]">
            {categories.slice(0, 8).map((cat) => (
              <li key={cat.id}>
                <Link to={`/category/${cat.slug}`} className="hover:text-white transition-colors">
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact & Gaffar Market Address */}
        <div className="lg:col-span-3 space-y-4 text-sm text-[#A3A3A3]">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white mb-5">
            Wholesale Office
          </h3>
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#C81020] shrink-0 mt-1" />
            <span className="leading-relaxed">{settings.address}</span>
          </div>
          <div className="flex items-center gap-3">
            <Phone className="w-4 h-4 text-[#C81020] shrink-0" />
            <a
              href={`tel:${settings.phoneNumber.replace(/\s+/g, '')}`}
              className="hover:text-white transition-colors tabular-nums"
            >
              {settings.phoneNumber}
            </a>
          </div>
          <div className="flex items-center gap-3">
            <MessageCircle className="w-4 h-4 text-[#C81020] shrink-0" />
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors tabular-nums"
            >
              WhatsApp: +91 {settings.whatsappNumber.replace(/^91/, '')}
            </a>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="w-4 h-4 text-[#C81020] shrink-0 mt-1" />
            <span className="leading-relaxed">{settings.businessHours}</span>
          </div>
        </div>
      </div>

      {/* Bottom Policy Bar */}
      <div className="border-t border-[#262626] py-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#888888]">
          <p>
            © {new Date().getFullYear()} {settings.brandName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <Link to="/policies/privacy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link to="/policies/terms" className="hover:text-white transition-colors">
              Terms & Conditions
            </Link>
            <Link to="/policies/returns" className="hover:text-white transition-colors">
              Return & Refund Policy
            </Link>
            <Link to="/policies/shipping" className="hover:text-white transition-colors">
              Shipping Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
