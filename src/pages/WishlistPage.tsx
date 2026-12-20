import React from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SEOHead } from '../components/SEOHead';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

export function WishlistPage() {
  const { products, wishlist } = useStore();
  const { user } = useAuth();

  const savedProducts = products.filter((p) => wishlist.some((w) => w.productId === p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
      <SEOHead
        title="Saved Wishlist | Kavya Enterprises"
        description="Your saved wholesale mobile accessories at Kavya Enterprises."
      />

      <div className="mb-8 pb-6 border-b border-[#EAEAEA]">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#171717] tracking-tight">
          Saved Wholesale Products
        </h1>
        <p className="text-sm text-[#666666] mt-1.5">
          Keep track of your preferred mobile accessory SKUs for quick bulk ordering.
        </p>
      </div>

      {!user ? (
        <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl p-12 sm:p-16 text-center space-y-4">
          <Heart className="w-10 h-10 text-[#C81020] mx-auto" />
          <h2 className="font-display text-xl font-bold text-[#171717]">
            Sign In to View Your Wishlist
          </h2>
          <p className="text-sm text-[#777777] max-w-md mx-auto">
            Your saved wholesale products sync securely with your Kavya Enterprises buyer account.
          </p>
          <Link
            to="/account"
            className="inline-block px-7 py-3.5 rounded-xl bg-[#C81020] text-white text-sm font-semibold hover:bg-[#A50D1A] transition-colors"
          >
            Login / Register
          </Link>
        </div>
      ) : savedProducts.length === 0 ? (
        <div className="bg-[#F5F5F5] border border-[#EAEAEA] rounded-3xl p-12 sm:p-16 text-center space-y-4">
          <Heart className="w-10 h-10 text-[#777777] mx-auto" />
          <h2 className="font-display text-xl font-bold text-[#171717]">No Saved Products Yet</h2>
          <p className="text-sm text-[#777777]">
            Tap the heart icon on any product card to save it here.
          </p>
          <Link
            to="/products"
            className="inline-block px-7 py-3.5 rounded-xl bg-[#171717] text-white text-sm font-semibold hover:bg-[#C81020] transition-colors"
          >
            Browse Wholesale Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {savedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
