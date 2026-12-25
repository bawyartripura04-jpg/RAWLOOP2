import React, { useMemo, useState } from 'react';
import {
  Grid2x2,
  Map as MapIcon,
  Plus,
  Search,
  SlidersHorizontal,
  Heart,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { TRIPURA_DISTRICTS, type Listing } from '../types';
import { MarketplaceOverviewMap } from '../components/GoogleMapsPanel';
import { ProductCard } from '../components/ProductCard';

type MarketTab = 'waste' | 'natural' | 'produce' | 'all' | 'favourites';
type SortOption = 'recent' | 'price_asc' | 'price_desc' | 'qty_desc';

interface MarketplacePageProps {
  listings: Listing[];
  loading: boolean;
  favouriteIds: Set<string>;
  initialCategory?: 'all' | 'waste' | 'natural' | 'produce';
  initialDistrict?: string;
  onToggleFavourite: (listing: Listing) => void;
  onSelectListing: (listing: Listing) => void;
  onContactSeller: (listing: Listing) => void;
  onOpenAddListing: () => void;
}

export const MarketplacePage: React.FC<MarketplacePageProps> = ({
  listings,
  loading,
  favouriteIds,
  initialCategory = 'waste',
  initialDistrict = 'All',
  onToggleFavourite,
  onSelectListing,
  onContactSeller,
  onOpenAddListing,
}) => {
  const { user } = useAuth();
  const [tab, setTab] = useState<MarketTab>(initialCategory);
  const [queryText, setQueryText] = useState('');
  const [district, setDistrict] = useState(initialDistrict);
  const [maxPrice, setMaxPrice] = useState('');
  const [minQty, setMinQty] = useState('');
  const [onlyPickup, setOnlyPickup] = useState(false);
  const [onlyDelivery, setOnlyDelivery] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [showFilters, setShowFilters] = useState(false);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const maxP = maxPrice ? Number(maxPrice) : null;
    const minQ = minQty ? Number(minQty) : null;

    const list = listings.filter((item) => {
      if (tab === 'waste' && item.category !== 'waste' && item.category !== 'natural') {
        return false;
      }
      if (tab === 'natural' && item.category !== 'natural') return false;
      if (tab === 'produce' && item.category !== 'produce') return false;
      if (tab === 'favourites' && !favouriteIds.has(item.id)) return false;

      if (district !== 'All' && item.district !== district) return false;
      if (onlyPickup && !item.pickupAvailable) return false;
      if (onlyDelivery && !item.deliveryAvailable) return false;
      if (maxP !== null && !Number.isNaN(maxP) && item.price !== undefined && item.price > maxP) {
        return false;
      }
      if (minQ !== null && !Number.isNaN(minQ) && item.quantity < minQ) return false;

      if (q) {
        const hay = `${item.title} ${item.subcategory ?? ''} ${item.description ?? ''} ${
          item.district
        } ${item.sellerBusinessName ?? ''} ${item.sellerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price_asc') {
      sorted.sort((a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    } else if (sortBy === 'qty_desc') {
      sorted.sort((a, b) => b.quantity - a.quantity);
    } else {
      sorted.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() ?? 0;
        const tb = b.createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
    }
    return sorted;
  }, [listings, tab, queryText, district, maxPrice, minQty, onlyPickup, onlyDelivery, sortBy, favouriteIds]);

  const tabMeta: { id: MarketTab; label: string }[] = [
    { id: 'waste', label: 'Waste & Raw Materials' },
    { id: 'natural', label: 'Natural Materials' },
    { id: 'produce', label: 'Fresh Produce' },
    { id: 'all', label: 'All Listings' },
    ...(user ? [{ id: 'favourites' as MarketTab, label: `Saved (${favouriteIds.size})` }] : []),
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-14">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold text-[#35A853]">
            {tab === 'produce'
              ? 'Secondary Category · Farm-Fresh Harvest'
              : 'Primary Marketplace · Agricultural Waste & Raw Materials'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#174C32]">
            {tab === 'produce'
              ? 'Fresh Produce Marketplace'
              : tab === 'favourites'
              ? 'Saved Materials'
              : 'RawLoop Marketplace'}
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenAddListing}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#174C32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          List Material
        </button>
      </div>

      {/* Category segmented control (interactive filter tabs) */}
      <div className="flex items-center gap-1 p-1 bg-[#E9F0E5] rounded-xl overflow-x-auto mb-5">
        {tabMeta.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-white text-[#174C32] shadow-sm'
                : 'text-[#20372A]/75 hover:text-[#174C32]'
            }`}
          >
            {t.id === 'favourites' && <Heart className="h-3.5 w-3.5" />}
            {t.label}
          </button>
        ))}
      </div>

      {/* Search, District, Sort & View Controls */}
      <div className="bg-white border border-[#D8E2D4] rounded-xl p-3.5 mb-6 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#20372A]/45" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search pineapple leaves, bamboo residues, banana stems, rice husk..."
              className="w-full rounded-lg border border-[#D8E2D4] bg-[#FAF9F3] pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              aria-label="Filter by district"
              className="rounded-lg border border-[#D8E2D4] bg-[#FAF9F3] px-3 py-2 text-sm text-[#20372A] min-w-[140px]"
            >
              <option value="All">All Districts</option>
              {TRIPURA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort listings"
              className="rounded-lg border border-[#D8E2D4] bg-[#FAF9F3] px-3 py-2 text-sm text-[#20372A]"
            >
              <option value="recent">Recently Added</option>
              <option value="price_asc">Lowest Price</option>
              <option value="price_desc">Highest Price</option>
              <option value="qty_desc">Highest Quantity</option>
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                showFilters
                  ? 'border-[#174C32] bg-[#E9F0E5] text-[#174C32]'
                  : 'border-[#D8E2D4] bg-white text-[#20372A]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </button>

            <div className="flex items-center rounded-lg border border-[#D8E2D4] overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                className={`p-2 cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[#174C32] text-white'
                    : 'bg-white text-[#20372A]/70 hover:text-[#174C32]'
                }`}
              >
                <Grid2x2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                aria-label="Map view"
                className={`p-2 cursor-pointer ${
                  viewMode === 'map'
                    ? 'bg-[#174C32] text-white'
                    : 'bg-white text-[#20372A]/70 hover:text-[#174C32]'
                }`}
              >
                <MapIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="pt-3 border-t border-[#E9F0E5] flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2">
              <span className="font-semibold text-[#174C32]">Max Price (₹)</span>
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Any"
                className="w-24 rounded-md border border-[#D8E2D4] px-2 py-1 text-xs tabular-nums"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="font-semibold text-[#174C32]">Min Qty</span>
              <input
                type="number"
                min="0"
                value={minQty}
                onChange={(e) => setMinQty(e.target.value)}
                placeholder="Any"
                className="w-24 rounded-md border border-[#D8E2D4] px-2 py-1 text-xs tabular-nums"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyPickup}
                onChange={(e) => setOnlyPickup(e.target.checked)}
                className="accent-[#174C32]"
              />
              Pickup available
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyDelivery}
                onChange={(e) => setOnlyDelivery(e.target.checked)}
                className="accent-[#174C32]"
              />
              Delivery available
            </label>
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                setDistrict('All');
                setMaxPrice('');
                setMinQty('');
                setOnlyPickup(false);
                setOnlyDelivery(false);
              }}
              className="ml-auto font-semibold text-[#174C32] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {/* Results count */}
      <p className="text-xs text-[#20372A]/65 mb-4 tabular-nums">
        {loading
          ? 'Loading active listings from Firestore…'
          : `${filtered.length} ${filtered.length === 1 ? 'listing' : 'listings'} found`}
        {district !== 'All' ? ` in ${district}` : ' across Tripura'}
      </p>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-[340px] rounded-xl border border-[#D8E2D4] bg-white animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#D8E2D4] bg-white p-10 text-center">
          <h2 className="text-lg font-bold text-[#174C32]">No matching listings yet</h2>
          <p className="mt-2 text-sm text-[#20372A]/75 max-w-md mx-auto">
            RawLoop never displays fake local inventory. Be the first to publish{' '}
            {tab === 'produce'
              ? 'fresh Tripura produce'
              : 'agricultural waste or natural raw materials'}{' '}
            {district !== 'All' ? `in ${district}` : 'on the marketplace'}.
          </p>
          <button
            type="button"
            onClick={onOpenAddListing}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#174C32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Publish First Listing
          </button>
        </div>
      ) : viewMode === 'map' ? (
        <MarketplaceOverviewMap
          listings={filtered}
          selectedDistrict={district}
          onSelectListing={onSelectListing}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <ProductCard
              key={item.id}
              listing={item}
              isFavourite={favouriteIds.has(item.id)}
              onToggleFavourite={onToggleFavourite}
              onViewDetails={onSelectListing}
              onContactSeller={onContactSeller}
            />
          ))}
        </div>
      )}
    </div>
  );
};
