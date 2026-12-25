import React, { useEffect, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { clampString, humanizeFirestoreError, stripUndefined } from '../lib/validation';
import {
  DISTRICT_COORDS,
  INDIAN_STATES,
  NATURAL_SUBCATEGORIES,
  PRODUCE_SUBCATEGORIES,
  QUANTITY_UNITS,
  TRIPURA_DISTRICTS,
  WASTE_SUBCATEGORIES,
  type Listing,
  type ListingStatus,
  type MaterialCategory,
  type PriceType,
  type QuantityUnit,
} from '../types';
import { LocationPickerMap } from './GoogleMapsPanel';
import { ImageUploader } from './ImageUploader';

interface ListingFormModalProps {
  open: boolean;
  editing?: Listing | null;
  onClose: () => void;
  onSaved: (listingId?: string) => void;
}

export const ListingFormModal: React.FC<ListingFormModalProps> = ({
  open,
  editing,
  onClose,
  onSaved,
}) => {
  const { user, profile, isVerified, resendVerificationEmail, reloadAuthUser } = useAuth();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('waste');
  const [subcategory, setSubcategory] = useState<string>(WASTE_SUBCATEGORIES[0]);
  const [customSubcategory, setCustomSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<QuantityUnit>('Kilogram');
  const [priceType, setPriceType] = useState<PriceType>('negotiable');
  const [price, setPrice] = useState('');
  const [condition, setCondition] = useState('Freshly Harvested / Clean');
  const [images, setImages] = useState<string[]>([]);
  const [primaryImageIndex, setPrimaryImageIndex] = useState(0);
  const [collectionLocation, setCollectionLocation] = useState('');
  const [district, setDistrict] = useState<string>(profile?.district || 'West Tripura');
  const [stateName, setStateName] = useState<string>(profile?.state || 'Tripura');
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [pickupAvailable, setPickupAvailable] = useState(true);
  const [deliveryAvailable, setDeliveryAvailable] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [verifySent, setVerifySent] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setVerifySent(false);
    if (editing) {
      setTitle(editing.title || '');
      setCategory(editing.category || 'waste');
      setSubcategory(editing.subcategory || '');
      setCustomSubcategory('');
      setDescription(editing.description || '');
      setQuantity(String(editing.quantity ?? ''));
      setUnit(editing.unit || 'Kilogram');
      setPriceType(editing.priceType || 'negotiable');
      setPrice(editing.price !== undefined ? String(editing.price) : '');
      setCondition(editing.condition || 'Clean');
      setImages(editing.images || []);
      setPrimaryImageIndex(editing.primaryImageIndex ?? 0);
      setCollectionLocation(editing.collectionLocation || '');
      setDistrict(editing.district || 'West Tripura');
      setStateName(editing.state || 'Tripura');
      setLatitude(editing.latitude);
      setLongitude(editing.longitude);
      setPickupAvailable(Boolean(editing.pickupAvailable ?? true));
      setDeliveryAvailable(Boolean(editing.deliveryAvailable ?? false));
    } else {
      setTitle('');
      setCategory('waste');
      setSubcategory(WASTE_SUBCATEGORIES[0]);
      setCustomSubcategory('');
      setDescription('');
      setQuantity('');
      setUnit('Kilogram');
      setPriceType('negotiable');
      setPrice('');
      setCondition('Freshly Harvested / Clean');
      setImages([]);
      setPrimaryImageIndex(0);
      setCollectionLocation(profile?.preferredLocation || '');
      setDistrict(profile?.district || 'West Tripura');
      setStateName(profile?.state || 'Tripura');
      const d = DISTRICT_COORDS[profile?.district || 'West Tripura'];
      setLatitude(d?.lat);
      setLongitude(d?.lng);
      setPickupAvailable(true);
      setDeliveryAvailable(false);
    }
  }, [open, editing, profile]);

  if (!open || !user) return null;

  const subOptions =
    category === 'waste'
      ? WASTE_SUBCATEGORIES
      : category === 'natural'
      ? NATURAL_SUBCATEGORIES
      : PRODUCE_SUBCATEGORIES;

  const handleSave = async (status: ListingStatus) => {
    setError('');
    if (!isVerified) {
      setError('Please verify your email address before publishing listings.');
      return;
    }
    const cleanTitle = clampString(title, 140);
    if (cleanTitle.length < 2) {
      setError('Please enter a material name (at least 2 characters).');
      return;
    }
    const qtyNum = Number(quantity);
    if (Number.isNaN(qtyNum) || qtyNum <= 0) {
      setError('Please enter a valid positive quantity available.');
      return;
    }
    const priceNum = priceType === 'contact' ? undefined : Number(price);
    if (priceType !== 'contact' && (price === '' || Number.isNaN(priceNum) || (priceNum ?? 0) < 0)) {
      setError('Please enter a valid price in INR, or select "Contact for price".');
      return;
    }

    const finalSub = clampString(customSubcategory || subcategory, 80);

    setSaving(true);
    try {
      const baseData = stripUndefined({
        sellerName: clampString(profile?.fullName || user.displayName || 'RawLoop Seller', 120),
        sellerBusinessName: profile?.businessName
          ? clampString(profile.businessName, 120)
          : profile?.farmName
          ? clampString(profile.farmName, 120)
          : undefined,
        title: cleanTitle,
        category,
        subcategory: finalSub || undefined,
        description: description.trim() ? clampString(description, 2000) : undefined,
        quantity: qtyNum,
        unit,
        priceType,
        price: priceNum,
        condition: condition.trim() ? clampString(condition, 80) : undefined,
        images: images.slice(0, 8),
        primaryImageIndex: Math.max(0, Math.min(primaryImageIndex, Math.max(0, images.length - 1))),
        collectionLocation: collectionLocation.trim()
          ? clampString(collectionLocation, 240)
          : undefined,
        district: clampString(district, 60),
        state: clampString(stateName, 60),
        latitude: typeof latitude === 'number' ? latitude : DISTRICT_COORDS[district]?.lat,
        longitude: typeof longitude === 'number' ? longitude : DISTRICT_COORDS[district]?.lng,
        pickupAvailable,
        deliveryAvailable,
        status,
        updatedAt: serverTimestamp(),
      });

      if (editing) {
        await updateDoc(doc(db, 'listings', editing.id), baseData);
        onSaved(editing.id);
      } else {
        const ref = await addDoc(collection(db, 'listings'), {
          ...baseData,
          sellerId: user.uid,
          createdAt: serverTimestamp(),
        });
        onSaved(ref.id);
      }
      onClose();
    } catch (err) {
      try {
        handleFirestoreError(err, editing ? OperationType.UPDATE : OperationType.CREATE, 'listings');
      } catch (wrapped) {
        setError(humanizeFirestoreError(wrapped));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-3 sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#FAF9F3] border border-[#D8E2D4] p-5 sm:p-7 my-4 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close listing form"
          className="absolute right-4 top-4 p-1.5 text-[#20372A]/60 hover:text-[#174C32] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-xl font-bold text-[#174C32]">
          {editing ? 'Edit Material Listing' : 'Add New Material Listing'}
        </h2>
        <p className="text-xs text-[#20372A]/70 mt-1">
          Prioritize agricultural waste and natural raw materials, or list fresh Tripura produce.
        </p>

        {!isVerified && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              Your email is not yet verified. Verify it before publishing to Firestore.
              {verifySent ? ' Verification email sent!' : ''}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await resendVerificationEmail();
                  setVerifySent(true);
                }}
                className="font-semibold underline cursor-pointer"
              >
                Resend
              </button>
              <button
                type="button"
                onClick={() => void reloadAuthUser()}
                className="rounded-md bg-amber-900 text-white px-2.5 py-1 font-semibold cursor-pointer"
              >
                I verified
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="mt-5 space-y-5">
          {/* Category selector */}
          <div>
            <label className="block text-sm font-semibold text-[#174C32] mb-2">
              Material Category
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'waste', label: 'Agricultural Waste', hint: 'Primary' },
                  { id: 'natural', label: 'Natural Raw Materials', hint: 'Primary' },
                  { id: 'produce', label: 'Fresh Produce', hint: 'Secondary' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategory(c.id);
                    const nextSubs =
                      c.id === 'waste'
                        ? WASTE_SUBCATEGORIES
                        : c.id === 'natural'
                        ? NATURAL_SUBCATEGORIES
                        : PRODUCE_SUBCATEGORIES;
                    setSubcategory(nextSubs[0]);
                  }}
                  className={`rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    category === c.id
                      ? 'bg-[#174C32] border-[#064B2F] text-white'
                      : 'bg-white border-[#D8E2D4] text-[#20372A] hover:border-[#174C32]'
                  }`}
                >
                  <p className="text-xs font-bold">{c.label}</p>
                  <p
                    className={`text-[11px] ${
                      category === c.id ? 'text-[#C6A45B]' : 'text-[#20372A]/60'
                    }`}
                  >
                    {c.hint}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Material Name *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sun-dried Pineapple Leaf Fiber"
                maxLength={140}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Material Subcategory
              </label>
              <select
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
              >
                {subOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#174C32] mb-1">
              Custom Material / Subcategory Name (Optional)
            </label>
            <input
              type="text"
              value={customSubcategory}
              onChange={(e) => setCustomSubcategory(e.target.value)}
              placeholder="Override subcategory if listing a unique regional material"
              maxLength={80}
              className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#174C32] mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              placeholder="Describe moisture level, processing state, packaging, harvest date, or intended industrial use."
              className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Quantity *
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="500"
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Unit *</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as QuantityUnit)}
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
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Pricing</label>
              <select
                value={priceType}
                onChange={(e) => setPriceType(e.target.value as PriceType)}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-2.5 py-2 text-sm"
              >
                <option value="fixed">Fixed Price</option>
                <option value="negotiable">Negotiable</option>
                <option value="contact">Contact for Price</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Price (₹ / {unit})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                disabled={priceType === 'contact'}
                value={priceType === 'contact' ? '' : price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder={priceType === 'contact' ? 'On request' : '120'}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm tabular-nums disabled:bg-[#E9F0E5]/50"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Material Condition
              </label>
              <input
                type="text"
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                placeholder="Dry, bundled, fresh..."
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">District *</label>
              <select
                value={district}
                onChange={(e) => {
                  const next = e.target.value;
                  setDistrict(next);
                  const d = DISTRICT_COORDS[next];
                  if (d) {
                    setLatitude(d.lat);
                    setLongitude(d.lng);
                  }
                }}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-2.5 py-2 text-sm"
              >
                {TRIPURA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">State *</label>
              <select
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-2.5 py-2 text-sm"
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Image Uploader */}
          <ImageUploader
            folderPath={`listings/${user.uid}`}
            images={images}
            primaryIndex={primaryImageIndex}
            onChange={(nextImgs, nextIdx) => {
              setImages(nextImgs);
              setPrimaryImageIndex(nextIdx);
            }}
          />

          {/* Collection point & Google Maps */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-[#174C32]">
              Public Collection Point Address
            </label>
            <input
              type="text"
              value={collectionLocation}
              onChange={(e) => setCollectionLocation(e.target.value)}
              placeholder="e.g. Near Mohanpur Weekly Mandi, West Tripura"
              maxLength={240}
              className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
            />
            <LocationPickerMap
              lat={latitude}
              lng={longitude}
              district={district}
              address={collectionLocation}
              onChange={(val) => {
                setLatitude(val.lat);
                setLongitude(val.lng);
                if (val.address) setCollectionLocation(val.address);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-[#20372A]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={pickupAvailable}
                onChange={(e) => setPickupAvailable(e.target.checked)}
                className="h-4 w-4 accent-[#174C32]"
              />
              <span>Pickup available at collection point</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={deliveryAvailable}
                onChange={(e) => setDeliveryAvailable(e.target.checked)}
                className="h-4 w-4 accent-[#174C32]"
              />
              <span>Seller can arrange delivery / RawLoop transport</span>
            </label>
          </div>

          <div className="pt-4 border-t border-[#D8E2D4] flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D8E2D4] bg-white px-4 py-2.5 text-sm font-semibold text-[#20372A] hover:bg-[#E9F0E5]/50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('draft')}
              className="rounded-lg border border-[#174C32] bg-white px-4 py-2.5 text-sm font-semibold text-[#174C32] hover:bg-[#E9F0E5] cursor-pointer disabled:opacity-60"
            >
              Save as Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave('active')}
              className="rounded-lg bg-[#174C32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving…' : editing ? 'Save & Publish' : 'Publish Listing'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
