import { ArrowUpRight, ShoppingBag } from 'lucide-react';
import React from 'react';
import { PublicProduct } from '../types/store';
import { MediaImage } from './MediaImage';

interface ProductCardProps {
  product: PublicProduct;
  onViewDetails: (product: PublicProduct) => void;
  onBuyNow: (product: PublicProduct) => void;
}

export function formatAvailabilityLabel(status: PublicProduct['availability']): {
  label: string;
  colorClass: string;
} {
  if (status === 'limited') {
    return { label: 'Limited Slots', colorClass: 'text-orange-600 dark:text-orange-400' };
  }
  if (status === 'out_of_stock') {
    return { label: 'Unavailable', colorClass: 'text-red-600 dark:text-red-400' };
  }
  return { label: 'Available', colorClass: 'text-emerald-600 dark:text-emerald-400' };
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onViewDetails,
  onBuyNow,
}) => {
  const avail = formatAvailabilityLabel(product.availability);
  const isOutOfStock = product.availability === 'out_of_stock';

  return (
    <article className="group flex flex-col bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] rounded-xl overflow-hidden shadow-xs dark:shadow-none transition-transform duration-200 hover:-translate-y-0.5 hover:border-red-500/40 dark:hover:border-red-500/35">
      <button
        type="button"
        onClick={() => onViewDetails(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-950 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
      >
        <MediaImage
          src={product.thumbnailUrl}
          alt={product.name}
          fallbackTitle={product.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent dark:from-[#121216]/90 pointer-events-none" />
      </button>

      <div className="flex flex-col flex-1 p-5 gap-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400 truncate">
            <span className="truncate">{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-medium shrink-0 ${avail.colorClass}`}>
              {avail.label}
            </span>
          </div>
          <span className="font-mono tabular-nums text-base font-bold text-orange-600 dark:text-orange-400 shrink-0">
            ₹{product.priceInr.toLocaleString('en-IN')}
          </span>
        </div>

        <h3 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100 leading-snug line-clamp-2">
          {product.name}
        </h3>

        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-2 flex-1">
          {product.shortDescription}
        </p>

        <div className="pt-3 mt-auto border-t border-zinc-100 dark:border-white/[0.06] grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="min-h-[44px] px-3 py-2 rounded-lg border border-zinc-300 dark:border-white/[0.12] bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900/80 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <span>View Details</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => onBuyNow(product)}
            className="min-h-[44px] px-3 py-2 rounded-lg bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{isOutOfStock ? 'Unavailable' : 'Buy Now'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
