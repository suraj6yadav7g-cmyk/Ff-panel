import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  MessageCircle,
  Search,
  Smartphone,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { MediaImage } from '../components/MediaImage';
import { ProductCard } from '../components/ProductCard';
import { useAuth } from '../context/AuthContext';
import { buildWhatsappUrl } from '../lib/whatsapp';
import { CustomerOrder, PublicProduct, StoreSettings } from '../types/store';

interface HomeViewProps {
  settings: StoreSettings | null;
  products: PublicProduct[];
  approvedOrders: CustomerOrder[];
  onBrowseStore: (initialQuery?: string, initialCategory?: string) => void;
  onViewDetails: (product: PublicProduct) => void;
  onBuyNow: (product: PublicProduct) => void;
  onOpenAccount: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  settings,
  products,
  approvedOrders,
  onBrowseStore,
  onViewDetails,
  onBuyNow,
  onOpenAccount,
}) => {
  const { apiFetch } = useAuth();
  const [searchText, setSearchText] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadingCode, setDownloadingCode] = useState<string | null>(null);
  const [downloadingApkCode, setDownloadingApkCode] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category)));
    return ['All', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = activeCategory === 'All' || p.category === activeCategory;
      const q = searchText.trim().toLowerCase();
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, activeCategory, searchText]);

  const featuredProducts = useMemo(() => {
    const base = filteredProducts.filter((p) => p.isFeatured);
    return (base.length > 0 ? base : filteredProducts).slice(0, 3);
  }, [filteredProducts]);

  const latestProducts = useMemo(() => {
    const base = filteredProducts.filter((p) => p.isLatest);
    return (base.length > 0 ? base : filteredProducts).slice(0, 3);
  }, [filteredProducts]);

  const whatsappSupportUrl = buildWhatsappUrl(
    settings?.whatsappNumber,
    'Hello FF Panel Store, I need assistance choosing a tournament or guild utility panel.'
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onBrowseStore(searchText, activeCategory);
  };

  const handleCopyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(value);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadPackage = async (orderCode: string) => {
    setDownloadingCode(orderCode);
    setDownloadError(null);
    try {
      const res = await apiFetch(
        `/api/private/deliverables/${encodeURIComponent(orderCode)}`
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Access denied.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${orderCode}-panel-access-kit.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Failed to download access package.'
      );
    } finally {
      setDownloadingCode(null);
    }
  };

  const handleDownloadApk = async (orderCode: string, apkFileName?: string | null) => {
    setDownloadingApkCode(orderCode);
    setDownloadError(null);
    try {
      const res = await apiFetch(`/api/private/apk/${encodeURIComponent(orderCode)}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'APK download denied.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = apkFileName || `${orderCode}-utility.apk`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Failed to download APK package.'
      );
    } finally {
      setDownloadingApkCode(null);
    }
  };

  return (
    <div className="space-y-10 pb-8">
      {/* Approved Requests — Always Shown First at Top */}
      {approvedOrders.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Approved Requests
              </p>
              <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
                Unlocked Panel Access
              </h1>
            </div>
            <button
              type="button"
              onClick={onOpenAccount}
              className="text-xs font-semibold text-zinc-600 hover:text-orange-600 dark:text-zinc-300 dark:hover:text-orange-400 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>All Orders</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {downloadError && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-sm text-red-800 dark:text-red-200">
              {downloadError}
            </div>
          )}

          <div className="space-y-4">
            {approvedOrders.map((order) => (
              <div
                key={order.id}
                className="p-5 rounded-2xl bg-white dark:bg-[#121216] border border-emerald-300 dark:border-emerald-500/35 shadow-xs dark:shadow-none space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-white/[0.06]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        Approved
                      </span>
                      <span aria-hidden="true" className="text-zinc-400">·</span>
                      <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                        {order.orderCode}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white mt-0.5">
                      {order.productName}
                    </h2>
                  </div>

                  <span className="font-mono tabular-nums text-base font-bold text-orange-600 dark:text-orange-400">
                    ₹{order.amountInr.toLocaleString('en-IN')}
                  </span>
                </div>

                {order.accessPassword && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-500/30">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-emerald-800 dark:text-emerald-300 font-semibold">
                        Panel Access Password
                      </p>
                      <p className="font-mono text-base font-bold text-zinc-950 dark:text-white mt-0.5 select-all">
                        {order.accessPassword}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyValue(order.accessPassword!)}
                      className="min-h-[40px] px-3.5 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-emerald-300 dark:border-white/[0.1] text-xs font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5"
                    >
                      {copiedKey === order.accessPassword ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Password</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {order.licenseKey && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                      <KeyRound className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>License Key:</span>
                      <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                        {order.licenseKey}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyValue(order.licenseKey!)}
                      className="min-h-[36px] px-3 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.1] text-xs font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5"
                    >
                      {copiedKey === order.licenseKey ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Key</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {order.accessInstructions && (
                  <div className="text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-line leading-relaxed bg-zinc-50 dark:bg-zinc-900/70 p-3 rounded-xl border border-zinc-200 dark:border-white/[0.06]">
                    {order.accessInstructions}
                  </div>
                )}

                <div className="flex flex-wrap gap-2.5 pt-1">
                  {order.accessUrl && (
                    <a
                      href={order.accessUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                    >
                      <span>Open Panel Portal</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {order.hasApk && (
                    <button
                      type="button"
                      disabled={downloadingApkCode === order.orderCode}
                      onClick={() => handleDownloadApk(order.orderCode, order.apkFileName)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>
                        {downloadingApkCode === order.orderCode
                          ? 'Downloading APK...'
                          : `Download APK${
                              order.apkFileSize
                                ? ` (${(order.apkFileSize / (1024 * 1024)).toFixed(1)} MB)`
                                : ''
                            }`}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={downloadingCode === order.orderCode}
                    onClick={() => handleDownloadPackage(order.orderCode)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-800 dark:border-white/[0.1] text-xs font-semibold text-white inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {downloadingCode === order.orderCode
                        ? 'Preparing Kit...'
                        : 'Download Setup Kit'}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Seller Profile & Search Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none flex flex-col sm:flex-row gap-4 items-start sm:items-center">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-orange-500/30 shrink-0 bg-zinc-100 dark:bg-zinc-950">
            <MediaImage
              src={
                settings?.sellerAvatarUrl ||
                '/src/assets/images/seller_avatar_portrait_1796636862841.jpg'
              }
              alt={settings?.sellerName || 'Verified Seller'}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="text-orange-600 dark:text-orange-400 font-semibold">
                Verified Creator
              </span>
              <span aria-hidden="true">·</span>
              <span>Manual UPI Support</span>
            </div>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100 truncate">
              {settings?.sellerName || 'Ananya Verma'}
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
              {settings?.sellerBio ||
                'Building tournament management consoles and analytics dashboards for verified Free Fire organizers.'}
            </p>
            <div className="pt-1">
              <a
                href={whatsappSupportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp Support</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none flex flex-col justify-center space-y-4">
          <form onSubmit={handleSearchSubmit} className="flex gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search tournament panels, guild tools, analytics..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-800 dark:border-white/[0.1] text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              Search
            </button>
          </form>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeCategory === cat
                    ? 'bg-orange-600 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 border border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:border-white/[0.06]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Panels */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-orange-600 dark:text-orange-400">
              Curated Collection
            </p>
            <h2 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
              Featured Panels
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onBrowseStore(searchText, activeCategory)}
            className="text-xs font-semibold text-zinc-600 hover:text-orange-600 dark:text-zinc-300 dark:hover:text-orange-400 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>View Full Store</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {featuredProducts.length === 0 ? (
          <div className="p-8 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] text-center text-sm text-zinc-500 dark:text-zinc-400">
            No matching panels found for your current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onViewDetails={onViewDetails}
                onBuyNow={onBuyNow}
              />
            ))}
          </div>
        )}
      </section>

      {/* Latest Releases */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              New Utility Releases
            </p>
            <h2 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
              Latest Panels & Services
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onBrowseStore('', 'All')}
            className="text-xs font-semibold text-zinc-600 hover:text-orange-600 dark:text-zinc-300 dark:hover:text-orange-400 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Explore Catalog</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {latestProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onViewDetails={onViewDetails}
              onBuyNow={onBuyNow}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
