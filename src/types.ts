import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'seller' | 'buyer' | 'driver';
export type MaterialCategory = 'waste' | 'natural' | 'produce';
export type QuantityUnit = 'Kilogram' | 'Quintal' | 'Tonne' | 'Piece' | 'Bag' | 'Other';
export type PriceType = 'fixed' | 'negotiable' | 'contact';
export type ListingStatus = 'draft' | 'active' | 'pending' | 'inactive' | 'completed';
export type InquiryStatus = 'pending' | 'accepted' | 'rejected' | 'closed';
export type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';
export type DeliveryStatus =
  | 'requested'
  | 'available'
  | 'assigned'
  | 'accepted'
  | 'pickup_in_progress'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'cancelled';

export type AppRoute =
  | 'home'
  | 'marketplace'
  | 'product'
  | 'seller'
  | 'driver'
  | 'messages'
  | 'profile'
  | 'admin'
  | 'how-it-works'
  | 'transport'
  | 'about';

export const BRAND_IMAGES = {
  heroTripura: '/src/assets/images/rawloop_hero_tripura_1798199739958.jpg',
  wastePineapple: '/src/assets/images/rawloop_waste_pineapple_1798199740545.jpg',
  wasteBamboo: '/src/assets/images/rawloop_waste_bamboo_1798199742167.jpg',
  wasteBananaRice: '/src/assets/images/rawloop_waste_banana_rice_1798199740357.jpg',
  freshProduce: '/src/assets/images/rawloop_produce_tripura_1798199741272.jpg',
  logisticsTruck: '/src/assets/images/rawloop_logistics_truck_1798199742610.jpg',
} as const;

export const TRIPURA_DISTRICTS = [
  'West Tripura',
  'Gomati',
  'Sepahijala',
  'South Tripura',
  'North Tripura',
  'Unakoti',
  'Khowai',
  'Dhalai',
] as const;

export const INDIAN_STATES = [
  'Tripura',
  'Assam',
  'Meghalaya',
  'Mizoram',
  'Manipur',
  'Nagaland',
  'Arunachal Pradesh',
  'Sikkim',
  'West Bengal',
  'Other',
] as const;

export const DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
  'West Tripura': { lat: 23.8315, lng: 91.2868 },
  Gomati: { lat: 23.5333, lng: 91.4833 },
  Sepahijala: { lat: 23.6889, lng: 91.2756 },
  'South Tripura': { lat: 23.2519, lng: 91.4889 },
  'North Tripura': { lat: 24.3667, lng: 92.1667 },
  Unakoti: { lat: 24.3167, lng: 92.0167 },
  Khowai: { lat: 24.0667, lng: 91.6 },
  Dhalai: { lat: 23.9167, lng: 91.85 },
};

export const WASTE_SUBCATEGORIES = [
  'Pineapple Leaves',
  'Bamboo Residues',
  'Banana Stems',
  'Rice Husk',
  'Jackfruit Waste',
  'Rubberwood Offcuts',
  'Coconut Coir & Shell',
  'Sugarcane Bagasse',
  'Other Agricultural Residue',
] as const;

export const NATURAL_SUBCATEGORIES = [
  'Raw Bamboo Poles',
  'Natural Plant Fibers',
  'Medicinal Herbs',
  'Dried Leaves & Bark',
  'Areca Leaf Sheaths',
  'Other Natural Material',
] as const;

export const PRODUCE_SUBCATEGORIES = [
  'Queen Pineapples',
  'Fresh Bananas',
  'Jackfruit',
  'Fresh Vegetables',
  'Seasonal Fruits',
  'Grains & Rice',
  'Spices & Ginger',
  'Other Fresh Produce',
] as const;

export const QUANTITY_UNITS: QuantityUnit[] = [
  'Kilogram',
  'Quintal',
  'Tonne',
  'Piece',
  'Bag',
  'Other',
];

export const VEHICLE_TYPES = [
  'Pickup Truck',
  'Mini Truck',
  'Tata Ace',
  'Medium Truck',
  'Heavy Truck',
  'Tractor with Trailer',
  'Other Commercial Vehicle',
] as const;

export const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+880', label: 'Bangladesh (+880)' },
  { code: '+977', label: 'Nepal (+977)' },
  { code: '+1', label: 'US/Canada (+1)' },
  { code: '+44', label: 'UK (+44)' },
] as const;

export const CATEGORY_LABELS: Record<MaterialCategory, string> = {
  waste: 'Agricultural Waste',
  natural: 'Natural Raw Materials',
  produce: 'Fresh Produce',
};

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  requested: 'Requested',
  available: 'Available for Assignment',
  assigned: 'Assigned',
  accepted: 'Accepted',
  pickup_in_progress: 'Pickup in Progress',
  picked_up: 'Picked Up',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export interface UserProfile {
  uid: string;
  fullName: string;
  email?: string;
  phone?: string;
  countryCode?: string;
  businessName?: string;
  farmName?: string;
  address?: string;
  district: string;
  state: string;
  preferredLocation?: string;
  photoUrl?: string;
  activeRole: UserRole;
  notificationsEnabled?: boolean;
  suspended?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Listing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerBusinessName?: string;
  title: string;
  category: MaterialCategory;
  subcategory?: string;
  description?: string;
  quantity: number;
  unit: QuantityUnit;
  priceType: PriceType;
  price?: number;
  condition?: string;
  images?: string[];
  primaryImageIndex?: number;
  collectionLocation?: string;
  district: string;
  state: string;
  latitude?: number;
  longitude?: number;
  pickupAvailable?: boolean;
  deliveryAvailable?: boolean;
  status: ListingStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Inquiry {
  id: string;
  listingId: string;
  listingTitle: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  requestedQuantity?: number;
  unit?: string;
  offeredPrice?: number;
  message: string;
  needsTransport?: boolean;
  status: InquiryStatus;
  sellerResponse?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Conversation {
  id: string;
  participantIds: string[];
  participantNames: Record<string, string>;
  listingId?: string;
  listingTitle?: string;
  lastMessage: string;
  lastSenderId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt?: Timestamp;
}

export interface Favourite {
  id: string;
  userId: string;
  listingId: string;
  listingTitle?: string;
  createdAt?: Timestamp;
}

export interface AppNotification {
  id: string;
  userId: string;
  senderId: string;
  title: string;
  body: string;
  type: 'inquiry' | 'message' | 'delivery' | 'system';
  read: boolean;
  linkTab?: string;
  createdAt?: Timestamp;
}

export interface DriverProfile {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  email?: string;
  photoUrl?: string;
  vehicleType: string;
  registrationNumber: string;
  capacityKg: number;
  operatingDistrict: string;
  serviceArea?: string;
  documentUrl?: string;
  licenseNumber?: string;
  verificationStatus: VerificationStatus;
  completedTrips?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DeliveryRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterPhone?: string;
  listingId?: string;
  materialName: string;
  quantity: number;
  unit: string;
  requiredVehicleType?: string;
  pickupLocation: string;
  pickupDistrict?: string;
  pickupLat?: number;
  pickupLng?: number;
  destinationLocation: string;
  destinationDistrict?: string;
  destinationLat?: number;
  destinationLng?: number;
  preferredDate?: string;
  instructions?: string;
  agreedFare?: number;
  driverId?: string;
  driverName?: string;
  status: DeliveryStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  reporterName?: string;
  targetType: 'listing' | 'user' | 'driver';
  targetId: string;
  targetTitle?: string;
  reason: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminLog {
  id: string;
  adminId: string;
  adminEmail?: string;
  action: string;
  targetId?: string;
  notes?: string;
  createdAt?: Timestamp;
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'bawyartripura04@gmail.com';
