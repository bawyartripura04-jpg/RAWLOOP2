import React, { useState } from 'react';
import { Heart, MapPin, MessageSquare } from 'lucide-react';
import type { Listing } from '../types';
import {
  categoryBadgeLabel,
  formatPriceLabel,
  getListingFallbackImage,
  getPrimaryListingImage,
} from '../lib/validation';

interface ProductCardProps {
  listing: Listing;
  isFavourite?: boolean;
  onToggleFavourite?: (listing: Listing) => void;
  onViewDetails: (listing: Listing) => void;
  onContactSeller: (listing: Listing) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  listing,
  isFavourite = false,
  onToggleFavourite,
  onViewDetails,
  onContactSeller,
}) => {
  const [imgSrc, setImgSrc] = useState(getPrimaryListingImage(listing));
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group bg-white border border-[#D8E2D4] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div
        onClick={() => onViewDetails(listing)}
        className="relative aspect-[4/3] w-full bg-[#E9F0E5] overflow-hidden cursor-pointer"
      >
        {!imgFailed ? (
          <img
            src={imgSrc}
            alt={listing.title}
            referrerPolicy="no-referrer"
            onError={() => {
              const fb = getListingFallbackImage(listing);
              if (imgSrc !== fb) {
                setImgSrc(fb);
              } else {
                setImgFailed(true);
              }
            }}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-[#E9F0E5] to-[#d6e4d0] p-4 text-center">
            <span className="text-sm font-semibold text-[#174C32]">{listing.title}</span>
          </div>
        )}

        {onToggleFavourite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavourite(listing);
            }}
            aria-label={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
            className="absolute top-3 right-3 h-8 w-8 rounded-full bg-white/95 border border-[#D8E2D4] flex items-center justify-center text-[#174C32] hover:bg-white cursor-pointer"
          >
            <Heart
              className={`h-4 w-4 ${isFavourite ? 'fill-[#174C32] text-[#174C32]' : ''}`}
            />
          </button>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1">
        {/* Zero-pill quiet metadata kicker */}
        <p className="text-xs text-[#20372A]/65 truncate">
          <span className="font-semibold text-[#174C32]">
            {categoryBadgeLabel(listing.category)}
          </span>
          {listing.subcategory ? ` · ${listing.subcategory}` : ''}
        </p>

        <h3
          onClick={() => onViewDetails(listing)}
          className="mt-1.5 text-base font-bold text-[#20372A] leading-snug line-clamp-1 cursor-pointer hover:text-[#174C32]"
        >
          {listing.title}
        </h3>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="text-sm font-bold text-[#064B2F] tabular-nums">
            {formatPriceLabel(listing)}
          </span>
          <span className="text-xs text-[#20372A]/70 tabular-nums whitespace-nowrap shrink-0">
            {listing.quantity} {listing.unit}
          </span>
        </div>

        <div className="mt-3 pt-3 border-t border-[#E9F0E5] flex items-center justify-between gap-2 text-xs text-[#20372A]/70">
          <span className="truncate font-medium">
            {listing.sellerBusinessName || listing.sellerName}
          </span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
            <MapPin className="h-3.5 w-3.5 text-[#35A853]" />
            {listing.district}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(listing)}
            className="rounded-lg border border-[#174C32]/25 bg-white py-2 text-xs font-semibold text-[#174C32] hover:bg-[#E9F0E5] transition-colors whitespace-nowrap cursor-pointer"
          >
            View Details
          </button>
          <button
            type="button"
            onClick={() => onContactSeller(listing)}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#174C32] py-2 text-xs font-semibold text-white hover:bg-[#064B2F] transition-colors whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0" />
            Contact
          </button>
        </div>
      </div>
    </article>
  );
};
