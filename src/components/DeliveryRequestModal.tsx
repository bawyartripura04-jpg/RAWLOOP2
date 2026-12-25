import React, { useEffect, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { clampString, humanizeFirestoreError, stripUndefined } from '../lib/validation';
import {
  DISTRICT_COORDS,
  QUANTITY_UNITS,
  TRIPURA_DISTRICTS,
  VEHICLE_TYPES,
  type Listing,
} from '../types';

interface DeliveryRequestModalProps {
  open: boolean;
  listing?: Listing | null;
  onClose: () => void;
  onCreated: () => void;
}

export const DeliveryRequestModal: React.FC<DeliveryRequestModalProps> = ({
  open,
  listing,
  onClose,
  onCreated,
}) => {
  const { user, profile, isVerified } = useAuth();
  const [materialName, setMaterialName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('Kilogram');
  const [vehicleType, setVehicleType] = useState<string>(VEHICLE_TYPES[2]);
  const [pickupLocation, setPickupLocation] = useState('');
  const [pickupDistrict, setPickupDistrict] = useState<string>('West Tripura');
  const [destinationLocation, setDestinationLocation] = useState('');
  const [destinationDistrict, setDestinationDistrict] = useState<string>('West Tripura');
  const [preferredDate, setPreferredDate] = useState('');
  const [requesterPhone, setRequesterPhone] = useState('');
  const [instructions, setInstructions] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setMaterialName(listing?.title || '');
    setQuantity(listing ? String(listing.quantity) : '');
    setUnit(listing?.unit || 'Kilogram');
    setPickupLocation(listing?.collectionLocation || '');
    setPickupDistrict(listing?.district || profile?.district || 'West Tripura');
    setDestinationLocation(profile?.preferredLocation || profile?.address || '');
    setDestinationDistrict(profile?.district || 'West Tripura');
    setRequesterPhone(profile?.phone || user?.phoneNumber || '');
    setPreferredDate(new Date().toISOString().slice(0, 10));
    setInstructions('');
  }, [open, listing, profile, user]);

  if (!open || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isVerified) {
      setError('Please verify your email address before requesting transport.');
      return;
    }
    const qty = Number(quantity);
    if (!materialName.trim() || Number.isNaN(qty) || qty <= 0) {
      setError('Please provide the material name and a valid quantity.');
      return;
    }

    setSaving(true);
    try {
      const pCoords =
        listing?.latitude !== undefined && listing?.longitude !== undefined
          ? { lat: listing.latitude, lng: listing.longitude }
          : DISTRICT_COORDS[pickupDistrict];
      const dCoords = DISTRICT_COORDS[destinationDistrict];

      await addDoc(
        collection(db, 'deliveryRequests'),
        stripUndefined({
          requesterId: user.uid,
          requesterName: clampString(profile?.fullName || user.displayName || 'RawLoop Member', 120),
          requesterPhone: requesterPhone.trim() ? clampString(requesterPhone, 30) : undefined,
          listingId: listing?.id,
          materialName: clampString(materialName, 140),
          quantity: qty,
          unit: clampString(unit, 40),
          requiredVehicleType: clampString(vehicleType, 80),
          pickupLocation: clampString(pickupLocation, 240),
          pickupDistrict,
          pickupLat: pCoords?.lat,
          pickupLng: pCoords?.lng,
          destinationLocation: clampString(destinationLocation, 240),
          destinationDistrict,
          destinationLat: dCoords?.lat,
          destinationLng: dCoords?.lng,
          preferredDate: preferredDate || undefined,
          instructions: instructions.trim() ? clampString(instructions, 1000) : undefined,
          status: 'available',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      onCreated();
      onClose();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'deliveryRequests');
      } catch (wrapped) {
        setError(humanizeFirestoreError(wrapped));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl rounded-2xl bg-[#FAF9F3] border border-[#D8E2D4] p-6 shadow-xl my-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close delivery request form"
          className="absolute right-4 top-4 p-1.5 text-[#20372A]/60 hover:text-[#174C32] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-xl font-bold text-[#174C32]">Request Delivery Transport</h2>
        <p className="text-xs text-[#20372A]/70 mt-1">
          Submit pickup and destination details. Verified RawLoop drivers will review and accept,
          and fares are agreed directly (no invented quotes).
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#174C32] mb-1">
              Material Name *
            </label>
            <input
              required
              type="text"
              value={materialName}
              onChange={(e) => setMaterialName(e.target.value)}
              placeholder="e.g. Pineapple leaf fiber bundles"
              className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Quantity *</label>
              <input
                required
                type="number"
                min="0"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-2.5 py-2 text-sm"
              >
                {QUANTITY_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Vehicle Type</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-2 py-2 text-xs"
              >
                {VEHICLE_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Pickup Location *
              </label>
              <input
                required
                type="text"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                placeholder="Collection point or farm road"
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">District</label>
              <select
                value={pickupDistrict}
                onChange={(e) => setPickupDistrict(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-2 py-2 text-sm"
              >
                {TRIPURA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Destination *
              </label>
              <input
                required
                type="text"
                value={destinationLocation}
                onChange={(e) => setDestinationLocation(e.target.value)}
                placeholder="Processing unit, market, or warehouse"
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">District</label>
              <select
                value={destinationDistrict}
                onChange={(e) => setDestinationDistrict(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-2 py-2 text-sm"
              >
                {TRIPURA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Preferred Date
              </label>
              <input
                type="date"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Contact Phone (for driver)
              </label>
              <input
                type="tel"
                value={requesterPhone}
                onChange={(e) => setRequesterPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#174C32] mb-1">
              Loading / Delivery Instructions
            </label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Loading helpers available, road access notes, preferred time..."
              className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D8E2D4] bg-white px-4 py-2 text-sm font-semibold text-[#20372A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#174C32] px-5 py-2 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Submitting…' : 'Submit Delivery Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
