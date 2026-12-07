import { Search, SlidersHorizontal } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { ProductCard } from '../components/ProductCard';
import { PublicProduct } from '../types/store';

interface StoreViewProps {
  products: PublicProduct[];
  initialQuery?: string;
  initialCategory?: string;
  onViewDetails: (product: PublicProduct) => void;
  onBuyNow: (product: PublicProduct) => void;
}

export const StoreView: React.FC<StoreViewProps> = ({
  products,
  initialQuery = '',
  initialCategory = 'All',
  onViewDetails,
  onBuyNow,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [availability, setAvailability] = useState<'all' | 'in_stock' | 'limited'>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category)));
    return ['All', ...unique];
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchCat = category === 'All' || p.category === category;
      const matchAvail = availability === 'all' || p.availability === availability;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchCat && matchAvail && matchSearch;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.priceInr - b.priceInr);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.priceInr - a.priceInr);
    }
    return [...list].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
  }, [products, query, category, availability, sortBy]);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-orange-600 dark:text-orange-400">
            Authorized Utility Catalog
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            FF Panel Store Catalog
          </h1>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
          Showing {filtered.length} of {products.length} panels
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search panels by name, category, or capability..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by availability"
              value={availability}
              onChange={(e) =>
                setAvailability(e.target.value as 'all' | 'in_stock' | 'limited')
              }
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
            >
              <option value="all">All Availability</option>
              <option value="in_stock">Available Now</option>
              <option value="limited">Limited Slots</option>
            </select>
          </div>

          <div className="md:col-span-3 relative">
            <SlidersHorizontal className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Sort panels"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')
              }
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
            >
              <option value="featured">Featured First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                category === cat
                  ? 'bg-orange-600 text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 border border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:border-white/[0.06]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] text-center space-y-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            No panels match your filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('All');
              setAvailability('all');
            }}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-semibold text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onViewDetails={onViewDetails}
              onBuyNow={onBuyNow}
            />
          ))}
        </div>
      )}
    </div>
  );
};
