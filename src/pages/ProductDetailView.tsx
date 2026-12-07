import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Lock,
  MessageCircle,
  MonitorSmartphone,
  ShoppingBag,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { MediaImage } from '../components/MediaImage';
import { formatAvailabilityLabel } from '../components/ProductCard';
import { buildWhatsappUrl } from '../lib/whatsapp';
import { PublicProduct, StoreSettings } from '../types/store';

interface ProductDetailViewProps {
  product: PublicProduct;
  settings: StoreSettings | null;
  onBack: () => void;
  onBuyNow: (product: PublicProduct) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  settings,
  onBack,
  onBuyNow,
}) => {
  const galleryImages =
    product.screenshots && product.screenshots.length > 0
      ? product.screenshots
      : [product.thumbnailUrl];
  const [selectedImage, setSelectedImage] = useState(galleryImages[0]);

  useEffect(() => {
    const imgs =
      product.screenshots && product.screenshots.length > 0
        ? product.screenshots
        : [product.thumbnailUrl];
    setSelectedImage(imgs[0]);
  }, [product]);

  const avail = formatAvailabilityLabel(product.availability);
  const isOutOfStock = product.availability === 'out_of_stock';

  const whatsappInquiryUrl = buildWhatsappUrl(
    settings?.whatsappNumber,
    `Hello ${settings?.storeName || 'FF Panel Store'}, I have a question about "${product.name}" (INR ${product.priceInr}).`
  );

  return (
    <div className="space-y-8 pb-10">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[44px] px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.08] text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-2 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Store</span>
      </button>

      {/* Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Gallery */}
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-zinc-200 dark:border-white/[0.08] bg-zinc-100 dark:bg-zinc-950">
            <MediaImage
              src={selectedImage}
              alt={`${product.name} preview`}
              fallbackTitle={product.name}
              className="w-full h-full object-cover"
            />
          </div>

          {galleryImages.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImage(img)}
                  className={`aspect-[4/3] rounded-xl overflow-hidden border transition-all bg-zinc-100 dark:bg-zinc-950 ${
                    selectedImage === img
                      ? 'border-orange-500 ring-2 ring-orange-500/30'
                      : 'border-zinc-200 dark:border-white/[0.08] opacity-75 hover:opacity-100'
                  }`}
                >
                  <MediaImage
                    src={img}
                    alt={`${product.name} screenshot ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Purchase Info */}
        <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-5">
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${avail.colorClass}`}>{avail.label}</span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white leading-tight text-balance">
            {product.name}
          </h1>

          <div className="flex items-baseline gap-2 pt-1">
            <span className="font-mono tabular-nums text-3xl font-bold text-orange-600 dark:text-orange-400">
              ₹{product.priceInr.toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              One-time utility license
            </span>
          </div>

          <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
            {product.shortDescription}
          </p>

          {/* Supported Platforms */}
          <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-white/[0.06]">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <MonitorSmartphone className="w-4 h-4 text-orange-600 dark:text-orange-400" />
              <span>Supported Environments</span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {product.supportedPlatforms.join(' · ')}
              {product.hasApk
                ? ` · Android APK Included (${product.apkFileName || 'Utility.apk'})`
                : ''}
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onBuyNow(product)}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-all"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                {isOutOfStock
                  ? 'Currently Unavailable'
                  : `Purchase via UPI — ₹${product.priceInr.toLocaleString('en-IN')}`}
              </span>
            </button>

            <a
              href={whatsappInquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.1] text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Ask Seller on WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            </a>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.06] flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
            <Lock className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
            <span>
              Panel access credentials and setup files are stored privately and unlocked exclusively after manual admin verification of your UPI payment.
            </span>
          </div>
        </div>
      </div>

      {/* Detailed Features & Description */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-3">
          <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
            Overview & Legitimate Scope
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
            {product.fullDescription}
          </p>
        </div>

        <div className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-3">
          <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
            Included Features
          </h2>
          <ul className="space-y-2.5">
            {product.features.map((feat, idx) => (
              <li
                key={`${feat}-${idx}`}
                className="flex items-start gap-2.5 text-sm text-zinc-700 dark:text-zinc-300"
              >
                <CheckCircle2 className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
