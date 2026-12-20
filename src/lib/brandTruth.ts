import { Category, HomepageContent, WebsiteSettings } from '../types';

export const BRAND_INFO = {
  name: 'Kavya Enterprises',
  tagline: 'Your Trusted Wholesale Partner for Mobile Accessories.',
  existingWebsite: 'https://kavyaenterprisekarolbagh.netlify.app/',
  instagram: 'https://www.instagram.com/kavyaenterprises569/',
  facebook: 'https://www.facebook.com/kavyaenterpriseskarolbagh/',
  address:
    '5/56, Basement, Office No. 1, Gaffar Market, In Front of Harnam Singh Dispensary, Karol Bagh, New Delhi – 110005.',
  whatsappRaw: '919560645629',
  whatsappDisplay: '+91 9560645629',
  phoneRaw: '918102232758',
  phoneDisplay: '+91 8102232758',
  hours: 'Tuesday – Sunday: 10 AM – 8 PM | Monday: Closed',
  primaryAdminEmail: 'raveer.cyber@gmail.com',
};

export const LEGACY_HERO_IMAGE = '/src/assets/images/hero_wholesale_accessories_1796911565169.jpg';

export const GENERATED_IMAGES = {
  hero: '/assets/aistudio/image_175d4230.png',
  mobileCovers: '/src/assets/images/cat_mobile_covers_1796911566025.jpg',
  magneticCases: '/src/assets/images/cat_magnetic_cases_1796911566993.jpg',
  leatherCases: '/src/assets/images/cat_leather_cases_1796911567016.jpg',
  mobileStands: '/src/assets/images/cat_mobile_stands_1796911566720.jpg',
  chargingAccessories: '/src/assets/images/cat_charging_accessories_1796911568212.jpg',
};

export const DEFAULT_CATEGORIES: Omit<Category, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'mobile-covers',
    name: 'Mobile Covers & Cases',
    slug: 'mobile-covers',
    description: 'Silicone, shockproof, clear crystal, and camera-protect covers for leading models.',
    imageUrl: GENERATED_IMAGES.mobileCovers,
    subcategories: ['Silicone Cases', 'Shockproof Armor', 'Clear Cases', 'Matte Slim Cases'],
    displayOrder: 1,
    isActive: true,
  },
  {
    id: 'magnetic-cases',
    name: 'Magnetic Cases',
    slug: 'magnetic-cases',
    description: 'MagSafe-compatible magnetic ring cases in matte, clear, and frosted finishes.',
    imageUrl: GENERATED_IMAGES.magneticCases,
    subcategories: ['Matte MagSafe', 'Clear MagSafe', 'Frosted Magnetic', 'Metal Ring Series'],
    displayOrder: 2,
    isActive: true,
  },
  {
    id: 'leather-cases',
    name: 'Leather Mobile Cases',
    slug: 'leather-cases',
    description: 'Executive stitched PU and textured leather cases for retail and corporate demand.',
    imageUrl: GENERATED_IMAGES.leatherCases,
    subcategories: ['Executive Back Cover', 'Wallet Flip Cases', 'Magnetic Leather'],
    displayOrder: 3,
    isActive: true,
  },
  {
    id: 'mobile-stands',
    name: 'Mobile Stands',
    slug: 'mobile-stands',
    description: 'Foldable aluminum, rotating desktop, and compact pocket phone stands.',
    imageUrl: GENERATED_IMAGES.mobileStands,
    subcategories: ['Foldable Metal Stands', '360° Rotating Stands', 'Desk Clamp Holders'],
    displayOrder: 4,
    isActive: true,
  },
  {
    id: 'tablet-stands',
    name: 'Tablet Stands',
    slug: 'tablet-stands',
    description: 'Heavy-duty articulated stands built for tablets, iPads, and POS counters.',
    imageUrl: 'svg:tablet-stand',
    subcategories: ['Desktop Tablet Riser', 'POS Counter Stands', 'Bedside Arm Mounts'],
    displayOrder: 5,
    isActive: true,
  },
  {
    id: 'wall-mobile-holders',
    name: 'Wall Mobile Holders',
    slug: 'wall-mobile-holders',
    description: 'Adhesive wall charging docks and bedside mobile storage holders.',
    imageUrl: 'svg:wall-holder',
    subcategories: ['Charging Wall Docks', 'Self-Adhesive Holders', 'Multi-Slot Organizers'],
    displayOrder: 6,
    isActive: true,
  },
  {
    id: 'charging-accessories',
    name: 'Charging Accessories',
    slug: 'charging-accessories',
    description: 'Fast adapters, braided USB-C cables, wireless pads, and multi-device chargers.',
    imageUrl: GENERATED_IMAGES.chargingAccessories,
    subcategories: ['Fast Wall Adapters', 'Braided Cables', 'Wireless Chargers', 'Car Chargers'],
    displayOrder: 7,
    isActive: true,
  },
  {
    id: 'other-accessories',
    name: 'Other Mobile Accessories',
    slug: 'other-accessories',
    description: 'Camera lens rings, pop grips, earpods cases, and everyday mobile add-ons.',
    imageUrl: 'svg:other-accessories',
    subcategories: ['Lens Protectors', 'Phone Grips & Rings', 'Earbud Cases', 'Car Mounts'],
    displayOrder: 8,
    isActive: true,
  },
];

export const DEFAULT_HOMEPAGE_CONTENT: Omit<HomepageContent, 'updatedAt'> = {
  id: 'main',
  announcementEnabled: true,
  announcementText: 'Wholesale Mobile Accessories | Retailers & Bulk Buyers Welcome',
  heroEyebrow: 'IMPORTER & WHOLESALER OF MOBILE ACCESSORIES',
  heroHeading: 'Stock Smarter. Grow Your Business.',
  heroDescription:
    'Discover a wide range of trending mobile accessories at competitive wholesale prices. Your reliable sourcing partner for retail and bulk requirements.',
  heroPrimaryCta: 'Explore Products',
  heroSecondaryCta: 'Get Wholesale Pricing',
  heroImageUrl: GENERATED_IMAGES.hero,
  promoBannerHeading: "Buying in Bulk? Let's Make It Better.",
  promoBannerText:
    'Connect with our team to discuss your wholesale requirements and get competitive pricing.',
  promoBannerCta: 'Request Wholesale Quote',
  aboutHeading: 'Your Reliable Wholesale Partner',
  aboutBody:
    'Located in the heart of Gaffar Market, Karol Bagh, New Delhi, Kavya Enterprises is an importer and wholesaler serving mobile shop owners, dealers, resellers, distributors, and online sellers across India. We focus on dependable trade sourcing, trending mobile accessory assortments, and direct business communication.',
};

export const DEFAULT_SETTINGS: Omit<WebsiteSettings, 'updatedAt'> = {
  id: 'general',
  pricingMode: 'public',
  brandName: BRAND_INFO.name,
  tagline: BRAND_INFO.tagline,
  whatsappNumber: BRAND_INFO.whatsappRaw,
  phoneNumber: BRAND_INFO.phoneDisplay,
  address: BRAND_INFO.address,
  businessHours: BRAND_INFO.hours,
  instagramUrl: BRAND_INFO.instagram,
  facebookUrl: BRAND_INFO.facebook,
  footerDescription:
    'Importer & wholesaler of mobile covers, magnetic cases, leather cases, stands, and charging accessories based in Gaffar Market, Karol Bagh, New Delhi.',
  privacyPolicy:
    'Kavya Enterprises collects business contact details, enquiry specifications, and account registration data solely to process wholesale quotations, manage trade accounts, and communicate order updates. We do not sell customer information to third parties.',
  termsConditions:
    'All enquiries and order requests submitted on this platform represent wholesale trade requests subject to stock confirmation, minimum order quantities (MOQ), and final quotation approval by Kavya Enterprises.',
  returnPolicy:
    'Please inspect wholesale consignments promptly upon receipt and reach out to our Gaffar Market office via WhatsApp or phone for trade support regarding transit issues or quantity discrepancies as agreed on your invoice.',
  shippingPolicy:
    'Dispatch timelines, courier partners, and freight terms are coordinated directly with buyers upon wholesale order confirmation based on order volume and destination city.',
};

export function buildWhatsAppUrl(message: string, phoneRaw: string = BRAND_INFO.whatsappRaw): string {
  const cleaned = phoneRaw.replace(/\D/g, '') || BRAND_INFO.whatsappRaw;
  return `https://wa.me/${cleaned}?text=${encodeURIComponent(message)}`;
}

export function buildGeneralWhatsAppMessage(): string {
  return 'Hello Kavya Enterprises, I would like to enquire about your wholesale mobile accessories collection.';
}

export function buildProductWhatsAppMessage(params: {
  name: string;
  sku: string;
  quantity: number;
  url: string;
}): string {
  return `Hello Kavya Enterprises, I would like wholesale pricing/details for:\nProduct: ${params.name}\nSKU: ${params.sku}\nQuantity: ${params.quantity} pcs\nLink: ${params.url}`;
}

export function buildBulkCartWhatsAppMessage(
  items: { name: string; sku: string; quantity: number; color?: string }[],
  notes?: string,
): string {
  const lines = items.map(
    (item, idx) =>
      `${idx + 1}. ${item.name} (SKU: ${item.sku})${item.color ? ` [${item.color}]` : ''} — Qty: ${item.quantity} pcs`,
  );
  return `Hello Kavya Enterprises, I would like to request a wholesale quotation for:\n\n${lines.join('\n')}${notes ? `\n\nNotes: ${notes}` : ''}`;
}
