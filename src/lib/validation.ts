import type { Timestamp } from 'firebase/firestore';
import { BRAND_IMAGES, type Listing, type MaterialCategory } from '../types';

export function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function formatINR(amount?: number | null): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) return 'Contact';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatPriceLabel(listing: Pick<Listing, 'priceType' | 'price' | 'unit'>): string {
  if (listing.priceType === 'contact' || listing.price === undefined || listing.price === null) {
    return 'Contact for price';
  }
  const base = `${formatINR(listing.price)} / ${listing.unit}`;
  return listing.priceType === 'negotiable' ? `${base} (Neg.)` : base;
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return 'Recently';
  try {
    const date = ts.toDate();
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}

export function formatRelativeTime(ts?: Timestamp | null): string {
  if (!ts) return 'Now';
  try {
    const diffMs = Date.now() - ts.toDate().getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return formatTimestamp(ts);
  } catch {
    return 'Recently';
  }
}

export function getListingFallbackImage(listing: Pick<Listing, 'category' | 'subcategory' | 'title'>): string {
  const key = `${listing.subcategory ?? ''} ${listing.title}`.toLowerCase();
  if (listing.category === 'produce') return BRAND_IMAGES.freshProduce;
  if (key.includes('bamboo')) return BRAND_IMAGES.wasteBamboo;
  if (key.includes('banana') || key.includes('rice') || key.includes('husk')) {
    return BRAND_IMAGES.wasteBananaRice;
  }
  return BRAND_IMAGES.wastePineapple;
}

export function getPrimaryListingImage(listing: Listing): string {
  const imgs = listing.images;
  if (imgs && imgs.length > 0) {
    const idx = Math.min(Math.max(listing.primaryImageIndex ?? 0, 0), imgs.length - 1);
    return imgs[idx];
  }
  return getListingFallbackImage(listing);
}

export function categoryBadgeLabel(category: MaterialCategory): string {
  switch (category) {
    case 'waste':
      return 'Agricultural Waste';
    case 'natural':
      return 'Natural Raw Material';
    case 'produce':
      return 'Fresh Produce';
  }
}

export function makeConversationId(uidA: string, uidB: string, listingId?: string): string {
  const sorted = [uidA, uidB].sort();
  const base = `${sorted[0]}_${sorted[1]}`;
  return listingId ? `${base}_${listingId.slice(0, 20)}`.replace(/[^a-zA-Z0-9_-]/g, '') : base;
}

export function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      result[k] = v;
    }
  }
  return result as Partial<T>;
}

export function humanizeFirestoreError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return 'Daily database quota reached. Quotas reset at midnight Pacific time.';
  }
  if (raw.includes('email_verified') || raw.includes('Missing or insufficient permissions')) {
    return 'Action blocked by security permissions. Please make sure your email is verified and you have access to this record.';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // not JSON
  }
  return raw;
}
