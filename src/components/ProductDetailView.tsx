import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  Calendar,
  Flag,
  Heart,
  MapPin,
  MessageSquare,
  Truck,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';
import {
  categoryBadgeLabel,
  clampString,
  formatPriceLabel,
  formatTimestamp,
  getListingFallbackImage,
} from '../lib/validation';
import type { Listing } from '../types';
import { SingleLocationMap } from './GoogleMapsPanel';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  listing: Listing;
  similarListings: Listing[];
  isFavourite: boolean;
  onBack: () => void;
  onToggleFavourite: (listing: Listing) => void;
  onSendInquiry: (listing: Listing) => void;
  onRequestDelivery: (listing: Listing) => void;
  onSelectListing: (listing: Listing) => void;
  onRequireAuth: () => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  listing,
  similarListings,
  isFavourite,
  onBack,
  onToggleFavourite,
  onSendInquiry,
  onRequestDelivery,
  onSelectListing,
  onRequireAuth,
}) => {
  const { user, profile, isVerified } = useAuth();
  const gallery =
    listing.images && listing.images.length > 0
      ? listing.images
      : [getListingFallbackImage(listing)];
  const [selectedIdx, setSelectedIdx] = useState(
    Math.min(listing.primaryImageIndex ?? 0, gallery.length - 1)
  );
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDone, setReportDone] = useState(false);

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified || reportReason.trim().length < 5) return;
    await addDoc(collection(db, 'reports'), {
      reporterId: user.uid,
      reporterName: clampString(profile?.fullName || user.displayName || 'User', 120),
      targetType: 'listing',
      targetId: listing.id,
      targetTitle: clampString(listing.title, 140),
      reason: clampString(reportReason, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setReportDone(true);
    setReporting(false);
    setReportReason('');
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Image Gallery + Description + Map */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#D8E2D4] rounded-2xl overflow-hidden">
            <div className="aspect-[4/3] w-full bg-[#E9F0E5]">
              <img
                src={gallery[selectedIdx] || getListingFallbackImage(listing)}
                alt={listing.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            {gallery.length > 1 && (
              <div className="p-3 flex items-center gap-2 overflow-x-auto border-t border-[#E9F0E5]">
                {gallery.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`h-16 w-20 rounded-lg overflow-hidden border shrink-0 cursor-pointer ${
                      idx === selectedIdx
                        ? 'border-[#174C32] ring-2 ring-[#35A853]/40'
                        : 'border-[#D8E2D4] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img}
                      alt={`View ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <section className="bg-white border border-[#D8E2D4] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#174C32]">Material Details</h2>
            <p className="text-sm text-[#20372A]/85 leading-relaxed whitespace-pre-line">
              {listing.description ||
                'No additional description provided by the seller. Send an inquiry to ask about quality, packing, and availability.'}
            </p>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E9F0E5] text-sm">
              <div>
                <dt className="text-xs text-[#20372A]/60">Category</dt>
                <dd className="font-semibold text-[#174C32]">
                  {categoryBadgeLabel(listing.category)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#20372A]/60">Subcategory</dt>
                <dd className="font-semibold text-[#20372A]">
                  {listing.subcategory || 'General'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#20372A]/60">Condition</dt>
                <dd className="font-semibold text-[#20372A]">
                  {listing.condition || 'Standard'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#20372A]/60">Quantity Available</dt>
                <dd className="font-semibold text-[#20372A] tabular-nums">
                  {listing.quantity} {listing.unit}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#20372A]/60">Pickup Option</dt>
                <dd className="font-semibold text-[#20372A]">
                  {listing.pickupAvailable ? 'Available' : 'Ask Seller'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#20372A]/60">Delivery Option</dt>
                <dd className="font-semibold text-[#20372A]">
                  {listing.deliveryAvailable ? 'Seller / RawLoop' : 'Buyer Pickup / RawLoop'}
                </dd>
              </div>
            </dl>
          </section>

          <section className="bg-white border border-[#D8E2D4] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#174C32]">Collection Point Location</h2>
            <SingleLocationMap
              lat={listing.latitude}
              lng={listing.longitude}
              district={listing.district}
              label={listing.collectionLocation || listing.district}
            />
          </section>
        </div>

        {/* Right: Contiguous Purchase & Contact Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white border border-[#D8E2D4] rounded-2xl p-6 space-y-5">
            <div>
              <p className="text-xs text-[#20372A]/65">
                <span className="font-semibold text-[#174C32]">
                  {categoryBadgeLabel(listing.category)}
                </span>
                {' · '}
                <span className="capitalize">{listing.status}</span>
              </p>
              <h1 className="mt-1.5 text-2xl font-bold text-[#064B2F] leading-tight">
                {listing.title}
              </h1>
              <p className="mt-3 text-2xl font-extrabold text-[#174C32] tabular-nums">
                {formatPriceLabel(listing)}
              </p>
              <p className="text-xs text-[#20372A]/70 mt-1 tabular-nums">
                {listing.quantity} {listing.unit} available in {listing.district}, {listing.state}
              </p>
            </div>

            <div className="pt-4 border-t border-[#E9F0E5] space-y-2 text-sm">
              <p className="font-semibold text-[#174C32]">
                {listing.sellerBusinessName || listing.sellerName}
              </p>
              {listing.sellerBusinessName && (
                <p className="text-xs text-[#20372A]/70">Supplier: {listing.sellerName}</p>
              )}
              <p className="text-xs text-[#20372A]/70 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#35A853]" />
                {listing.collectionLocation || `${listing.district}, ${listing.state}`}
              </p>
              <p className="text-xs text-[#20372A]/60 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                Listed {formatTimestamp(listing.createdAt)}
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => (user ? onSendInquiry(listing) : onRequireAuth())}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#174C32] py-3 text-sm font-semibold text-white hover:bg-[#064B2F] transition-colors cursor-pointer"
              >
                <MessageSquare className="h-4 w-4" />
                Contact Seller &amp; Send Inquiry
              </button>

              <button
                type="button"
                onClick={() => (user ? onRequestDelivery(listing) : onRequireAuth())}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#174C32] bg-[#E9F0E5]/60 py-2.5 text-sm font-semibold text-[#174C32] hover:bg-[#E9F0E5] transition-colors cursor-pointer"
              >
                <Truck className="h-4 w-4" />
                Request Delivery Transport
              </button>

              <button
                type="button"
                onClick={() => (user ? onToggleFavourite(listing) : onRequireAuth())}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#D8E2D4] bg-white py-2.5 text-sm font-semibold text-[#20372A] hover:bg-[#FAF9F3] transition-colors cursor-pointer"
              >
                <Heart
                  className={`h-4 w-4 ${isFavourite ? 'fill-[#174C32] text-[#174C32]' : ''}`}
                />
                {isFavourite ? 'Saved in Favourites' : 'Save to Favourites'}
              </button>
            </div>

            <div className="pt-3 border-t border-[#E9F0E5] flex items-center justify-between text-xs">
              <span className="text-[#20372A]/60 inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#35A853]" />
                Direct agreement · No hidden fee
              </span>
              {reportDone ? (
                <span className="text-[#174C32] font-semibold">Report submitted</span>
              ) : (
                <button
                  type="button"
                  onClick={() => (user ? setReporting((v) => !v) : onRequireAuth())}
                  className="inline-flex items-center gap-1 text-[#20372A]/60 hover:text-red-700 cursor-pointer"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Report
                </button>
              )}
            </div>

            {reporting && (
              <form onSubmit={handleReport} className="space-y-2 pt-2">
                <textarea
                  required
                  minLength={5}
                  rows={2}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Describe the issue with this listing..."
                  className="w-full rounded-lg border border-[#D8E2D4] bg-[#FAF9F3] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-red-700 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Submit Report
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>

      {/* Similar materials */}
      {similarListings.length > 0 && (
        <section className="mt-14 pt-8 border-t border-[#D8E2D4]">
          <h2 className="text-xl font-bold text-[#174C32] mb-5">Similar Materials in Tripura</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {similarListings.slice(0, 3).map((item) => (
              <ProductCard
                key={item.id}
                listing={item}
                onViewDetails={onSelectListing}
                onContactSeller={(l) => (user ? onSendInquiry(l) : onRequireAuth())}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
