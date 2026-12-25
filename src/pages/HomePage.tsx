import React from 'react';
import { ArrowRight, Leaf, Package, Store, Truck, MapPin, Recycle, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  BRAND_IMAGES,
  TRIPURA_DISTRICTS,
  type AppRoute,
  type Listing,
  type UserRole,
} from '../types';
import { ProductCard } from '../components/ProductCard';

interface HomePageProps {
  listings: Listing[];
  onNavigate: (
    route: AppRoute,
    options?: { category?: 'all' | 'waste' | 'natural' | 'produce'; district?: string }
  ) => void;
  onSelectListing: (listing: Listing) => void;
  onContactSeller: (listing: Listing) => void;
  onJoinAsRole: (role: UserRole) => void;
  onOpenAuth: () => void;
}

const WASTE_SHOWCASE = [
  {
    name: 'Pineapple Leaves & Fiber',
    detail: 'Textile fibers, bio-composites & cordage',
    image: BRAND_IMAGES.wastePineapple,
    query: 'waste',
  },
  {
    name: 'Bamboo Residues & Offcuts',
    detail: 'Charcoal, incense sticks, pellets & craft pulp',
    image: BRAND_IMAGES.wasteBamboo,
    query: 'waste',
  },
  {
    name: 'Banana Stems & Rice Husk',
    detail: 'Natural fiber, biomass fuel & organic mulch',
    image: BRAND_IMAGES.wasteBananaRice,
    query: 'waste',
  },
] as const;

const OTHER_WASTE_TYPES = [
  'Jackfruit Waste',
  'Rubberwood Offcuts',
  'Coconut Coir & Shell',
  'Sugarcane Bagasse',
  'Areca Leaf Sheaths',
  'Other Agricultural Residues',
];

export const HomePage: React.FC<HomePageProps> = ({
  listings,
  onNavigate,
  onSelectListing,
  onContactSeller,
  onJoinAsRole,
  onOpenAuth,
}) => {
  const { user } = useAuth();
  const wasteListings = listings.filter((l) => l.category === 'waste' || l.category === 'natural');
  const produceListings = listings.filter((l) => l.category === 'produce');

  return (
    <div className="bg-[#FAF9F3]">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#064B2F] text-[#FAF9F3]">
        <img
          src={BRAND_IMAGES.heroTripura}
          alt="Lush terraced pineapple plantations and bamboo hills of Tripura at golden hour"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#064B2F]/92 via-[#064B2F]/75 to-[#064B2F]/30" />

        <div className="relative mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-wide text-[#C6A45B]">
              Waste to Worth. &middot; Connect &bull; Trade &bull; Deliver
            </p>
            <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] text-white">
              Not just waste. It&apos;s an opportunity.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#E9F0E5]/90 leading-relaxed">
              Connect, trade and deliver agricultural waste and fresh produce through one
              Tripura-focused marketplace. Turning local farm residues into commercial value.
            </p>
            <p className="mt-2 text-sm font-medium text-[#C6A45B]">
              Not Just Waste. Trade Fresh Produce Too!
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('marketplace', { category: 'waste' })}
                className="inline-flex items-center gap-2 rounded-lg bg-[#35A853] px-5 py-3 text-sm font-bold text-white hover:bg-[#2d9247] transition-colors whitespace-nowrap cursor-pointer"
              >
                Explore Waste Materials
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('marketplace', { category: 'produce' })}
                className="rounded-lg bg-white/12 border border-white/30 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
              >
                Explore Fresh Produce
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="rounded-lg px-4 py-3 text-sm font-semibold text-[#C6A45B] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  Join RawLoop &rarr;
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Primary Category: Agricultural & Natural Waste (Largest & Most Prominent) */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold text-[#35A853]">Primary Marketplace Focus</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#174C32]">
              Agricultural &amp; Natural Waste
            </h2>
            <p className="mt-2 text-sm text-[#20372A]/75 max-w-xl">
              Direct sourcing for fiber processors, biomass units, artisans, and manufacturers across
              Tripura&apos;s eight districts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('marketplace', { category: 'waste' })}
            className="inline-flex items-center gap-2 rounded-lg bg-[#174C32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Explore Waste Marketplace
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {WASTE_SHOWCASE.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => onNavigate('marketplace', { category: 'waste' })}
              className="group text-left bg-white border border-[#D8E2D4] rounded-xl overflow-hidden hover:border-[#174C32] transition-colors cursor-pointer"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#E9F0E5]">
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-5">
                <h3 className="text-lg font-bold text-[#174C32]">{item.name}</h3>
                <p className="mt-1 text-sm text-[#20372A]/75">{item.detail}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#35A853]">
                  Browse listings <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          ))}
        </div>

        <div className="mt-6 pt-5 border-t border-[#D8E2D4] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#20372A]/75">
          <span className="font-semibold text-[#174C32]">Also traded:</span>
          {OTHER_WASTE_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onNavigate('marketplace', { category: 'waste' })}
              className="hover:text-[#174C32] underline-offset-4 hover:underline cursor-pointer"
            >
              {t}
            </button>
          ))}
        </div>
      </section>

      {/* Secondary Category: Fresh Agricultural Produce */}
      <section className="bg-[#E9F0E5]/55 border-y border-[#D8E2D4] py-14">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold text-[#174C32]">Secondary Category</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#174C32]">
                Fresh Agricultural Produce
              </h2>
              <p className="text-sm text-[#20372A]/80 leading-relaxed">
                Alongside agricultural waste, RawLoop supports direct trading of Tripura Queen
                pineapples, bananas, jackfruit, seasonal vegetables, and local grains between farms
                and buyers.
              </p>
              <p className="text-xs text-[#20372A]/65">
                Fruits &middot; Vegetables &middot; Pineapples &middot; Bananas &middot; Grains &middot;
                Seasonal Produce
              </p>
              <button
                type="button"
                onClick={() => onNavigate('marketplace', { category: 'produce' })}
                className="inline-flex items-center gap-2 rounded-lg border border-[#174C32] bg-white px-5 py-2.5 text-sm font-semibold text-[#174C32] hover:bg-[#174C32] hover:text-white transition-colors cursor-pointer"
              >
                Explore Fresh Produce
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <div className="lg:col-span-7">
              <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-[#D8E2D4] bg-white">
                <img
                  src={BRAND_IMAGES.freshProduce}
                  alt="Freshly harvested Tripura Queen pineapples, bananas, jackfruit, and greens"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Marketplace Snapshot (real Firestore records only — never fake suppliers) */}
      {(wasteListings.length > 0 || produceListings.length > 0) && (
        <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16 space-y-12">
          {wasteListings.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-[#174C32]">
                  Recently Listed Waste &amp; Raw Materials
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('marketplace', { category: 'waste' })}
                  className="text-sm font-semibold text-[#174C32] hover:underline cursor-pointer"
                >
                  View all &rarr;
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {wasteListings.slice(0, 3).map((l) => (
                  <ProductCard
                    key={l.id}
                    listing={l}
                    onViewDetails={onSelectListing}
                    onContactSeller={onContactSeller}
                  />
                ))}
              </div>
            </div>
          )}

          {produceListings.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-[#174C32]">Recent Fresh Produce Listings</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('marketplace', { category: 'produce' })}
                  className="text-sm font-semibold text-[#174C32] hover:underline cursor-pointer"
                >
                  View all &rarr;
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {produceListings.slice(0, 3).map((l) => (
                  <ProductCard
                    key={l.id}
                    listing={l}
                    onViewDetails={onSelectListing}
                    onContactSeller={onContactSeller}
                  />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Three Roles: Sellers, Buyers, Drivers */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#174C32]">
            One platform for Tripura&apos;s entire agricultural chain
          </h2>
          <p className="mt-2 text-sm text-[#20372A]/75">
            Join with one account and switch between Seller, Buyer, and Driver roles whenever you
            need.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              role: 'seller' as UserRole,
              title: 'Sellers',
              subtitle: 'Turn Waste into Value.',
              text: 'Farmers, cooperatives, and mills can list agricultural residues, natural materials, and produce with photos, quantities, and collection points.',
              cta: 'Join as Seller',
              icon: Package,
            },
            {
              role: 'buyer' as UserRole,
              title: 'Buyers',
              subtitle: 'Get Quality Materials.',
              text: 'Businesses, fiber processors, artisans, and households search by district, compare availability, and connect directly with verified local sellers.',
              cta: 'Join as Buyer',
              icon: Store,
            },
            {
              role: 'driver' as UserRole,
              title: 'Drivers',
              subtitle: 'Earn with RawLoop.',
              text: 'Register your pickup truck, Tata Ace, mini truck, or tractor trailer to accept delivery requests and navigate pickup-to-drop routes.',
              cta: 'Join as Driver',
              icon: Truck,
            },
          ].map(({ role, title, subtitle, text, cta, icon: Icon }) => (
            <div
              key={role}
              className="bg-white border border-[#D8E2D4] rounded-2xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="h-11 w-11 rounded-lg bg-[#E9F0E5] text-[#174C32] flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-bold text-[#174C32]">{title}</h3>
                <p className="text-xs font-semibold text-[#35A853] mt-0.5">{subtitle}</p>
                <p className="mt-3 text-sm text-[#20372A]/80 leading-relaxed">{text}</p>
              </div>
              <button
                type="button"
                onClick={() => onJoinAsRole(role)}
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[#174C32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] transition-colors cursor-pointer"
              >
                {cta}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Transportation Network Highlight */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-[#174C32] text-[#FAF9F3] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center">
            <p className="text-xs font-semibold text-[#C6A45B]">Supporting Logistics Service</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-white">
              Connected agricultural transportation across Tripura
            </h2>
            <p className="mt-4 text-sm text-[#E9F0E5]/85 leading-relaxed">
              Need to move bundled pineapple leaves, bamboo offcuts, or fresh produce between
              districts? Submit a delivery request specifying load size and vehicle type so verified
              drivers can accept and navigate directly via Google Maps.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('transport')}
                className="rounded-lg bg-[#C6A45B] px-5 py-2.5 text-sm font-bold text-[#064B2F] hover:bg-[#d3b36e] transition-colors cursor-pointer"
              >
                Explore Transport Network
              </button>
              <button
                type="button"
                onClick={() => onJoinAsRole('driver')}
                className="rounded-lg border border-white/30 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                Register Vehicle
              </button>
            </div>
          </div>
          <div className="lg:col-span-6 min-h-[240px]">
            <img
              src={BRAND_IMAGES.logisticsTruck}
              alt="Compact commercial mini pickup truck carrying bundled agricultural raw materials along a green Tripura road"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Districts & Sustainability */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 border-t border-[#D8E2D4] pt-14">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="text-2xl font-bold text-[#174C32]">
              Built for Tripura&apos;s circular economy
            </h2>
            <p className="text-sm text-[#20372A]/80 leading-relaxed">
              Every season, valuable biomass and plant fiber goes unused after harvest. RawLoop
              gives local farmers a structured market to sell residues directly, helps industries
              source regionally, and reduces open burning across rural communities.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs text-[#20372A]/80">
              <div className="space-y-1">
                <Recycle className="h-5 w-5 text-[#35A853]" />
                <p className="font-semibold text-[#174C32]">Less Waste</p>
                <p>Post-harvest residues find industrial buyers.</p>
              </div>
              <div className="space-y-1">
                <Users className="h-5 w-5 text-[#35A853]" />
                <p className="font-semibold text-[#174C32]">Direct Trade</p>
                <p>Transparent inquiries between sellers and buyers.</p>
              </div>
              <div className="space-y-1">
                <Leaf className="h-5 w-5 text-[#35A853]" />
                <p className="font-semibold text-[#174C32]">Local Focus</p>
                <p>Designed around Tripura&apos;s districts and expandable nationwide.</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <h3 className="text-lg font-bold text-[#174C32] mb-3">
              Browse by Tripura District
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {TRIPURA_DISTRICTS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onNavigate('marketplace', { category: 'waste', district: d })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E2D4] bg-white px-3 py-2.5 text-xs font-semibold text-[#174C32] hover:bg-[#E9F0E5] hover:border-[#174C32] transition-colors cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#35A853] shrink-0" />
                  <span className="truncate">{d}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
