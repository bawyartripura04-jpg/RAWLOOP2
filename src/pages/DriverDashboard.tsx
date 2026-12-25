import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ExternalLink, ShieldCheck, Truck, Clock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';
import { clampString, formatINR, humanizeFirestoreError, stripUndefined } from '../lib/validation';
import {
  DELIVERY_STATUS_LABELS,
  TRIPURA_DISTRICTS,
  VEHICLE_TYPES,
  type DeliveryRequest,
  type DeliveryStatus,
} from '../types';
import { ImageUploader } from '../components/ImageUploader';

export const DriverDashboard: React.FC<{ onOpenDeliveryRequest: () => void }> = ({
  onOpenDeliveryRequest,
}) => {
  const { user, profile, driverProfile, isVerified, refreshDriverProfile } = useAuth();
  const [tab, setTab] = useState<'available' | 'assigned' | 'history' | 'profile'>('available');
  const [availableReqs, setAvailableReqs] = useState<DeliveryRequest[]>([]);
  const [myTrips, setMyTrips] = useState<DeliveryRequest[]>([]);
  const [fareDraft, setFareDraft] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  // Driver registration form state
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [vehicleType, setVehicleType] = useState<string>(VEHICLE_TYPES[2]);
  const [regNumber, setRegNumber] = useState('');
  const [capacityKg, setCapacityKg] = useState('1000');
  const [operatingDistrict, setOperatingDistrict] = useState<string>(
    profile?.district || 'West Tripura'
  );
  const [serviceArea, setServiceArea] = useState('Agartala and nearby districts');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [docUrls, setDocUrls] = useState<string[]>([]);

  useEffect(() => {
    if (driverProfile) {
      setFullName(driverProfile.fullName);
      setPhone(driverProfile.phone);
      setVehicleType(driverProfile.vehicleType);
      setRegNumber(driverProfile.registrationNumber);
      setCapacityKg(String(driverProfile.capacityKg));
      setOperatingDistrict(driverProfile.operatingDistrict);
      setServiceArea(driverProfile.serviceArea || '');
      setLicenseNumber(driverProfile.licenseNumber || '');
      setDocUrls(driverProfile.documentUrl ? [driverProfile.documentUrl] : []);
    } else if (profile) {
      setFullName(profile.fullName || '');
      setPhone(profile.phone || '');
      setOperatingDistrict(profile.district || 'West Tripura');
    }
  }, [driverProfile, profile]);

  const loadDeliveries = useCallback(async () => {
    if (!user) return;
    try {
      const assignedSnap = await getDocs(
        query(collection(db, 'deliveryRequests'), where('driverId', '==', user.uid), limit(50))
      );
      setMyTrips(
        assignedSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DeliveryRequest, 'id'>),
        }))
      );

      if (driverProfile?.verificationStatus === 'verified') {
        const openSnap = await getDocs(
          query(
            collection(db, 'deliveryRequests'),
            where('status', 'in', ['requested', 'available']),
            limit(50)
          )
        );
        setAvailableReqs(
          openSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DeliveryRequest, 'id'>),
          }))
        );
      } else {
        setAvailableReqs([]);
      }
    } catch {
      // Quietly handle unverified driver list restriction
    }
  }, [user, driverProfile?.verificationStatus]);

  useEffect(() => {
    void loadDeliveries();
  }, [loadDeliveries]);

  const handleSaveDriverProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFeedback('');
    if (!isVerified) {
      setFeedback('Please verify your email address before registering as a driver.');
      return;
    }
    const cap = Number(capacityKg);
    if (!regNumber.trim() || Number.isNaN(cap) || cap <= 0) {
      setFeedback('Enter a valid vehicle registration number and capacity (kg).');
      return;
    }
    setSaving(true);
    try {
      const payload = stripUndefined({
        userId: user.uid,
        fullName: clampString(fullName, 120),
        phone: clampString(phone, 30),
        email: user.email ? clampString(user.email, 200) : undefined,
        vehicleType: clampString(vehicleType, 80),
        registrationNumber: clampString(regNumber.toUpperCase(), 40),
        capacityKg: cap,
        operatingDistrict,
        serviceArea: serviceArea.trim() ? clampString(serviceArea, 240) : undefined,
        licenseNumber: licenseNumber.trim() ? clampString(licenseNumber, 60) : undefined,
        documentUrl: docUrls[0] || undefined,
        updatedAt: serverTimestamp(),
      });

      if (driverProfile) {
        await updateDoc(doc(db, 'drivers', user.uid), payload);
        setFeedback('Driver profile updated.');
      } else {
        await setDoc(doc(db, 'drivers', user.uid), {
          ...payload,
          verificationStatus: 'pending',
          completedTrips: 0,
          createdAt: serverTimestamp(),
        });
        setFeedback('Driver application submitted for admin verification.');
      }
      await refreshDriverProfile();
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAccept = async (req: DeliveryRequest) => {
    if (!user || !driverProfile || driverProfile.verificationStatus !== 'verified') return;
    const agreed = fareDraft[req.id] ? Number(fareDraft[req.id]) : undefined;
    try {
      await updateDoc(doc(db, 'deliveryRequests', req.id), stripUndefined({
        driverId: user.uid,
        driverName: clampString(driverProfile.fullName, 120),
        status: 'accepted',
        agreedFare: agreed && !Number.isNaN(agreed) ? agreed : undefined,
        updatedAt: serverTimestamp(),
      }));
      setFeedback('Delivery accepted. It is now in your Assigned Deliveries tab.');
      await loadDeliveries();
      setTab('assigned');
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    }
  };

  const handleStatusUpdate = async (req: DeliveryRequest, next: DeliveryStatus) => {
    try {
      await updateDoc(doc(db, 'deliveryRequests', req.id), {
        status: next,
        updatedAt: serverTimestamp(),
      });
      await loadDeliveries();
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    }
  };

  const activeTrips = myTrips.filter((t) => !['delivered', 'cancelled'].includes(t.status));
  const completedTrips = myTrips.filter((t) => t.status === 'delivered');
  const totalEarnings = completedTrips.reduce((sum, t) => sum + (t.agreedFare ?? 0), 0);

  const navUrl = (req: DeliveryRequest) =>
    req.pickupLat && req.pickupLng && req.destinationLat && req.destinationLng
      ? `https://www.google.com/maps/dir/?api=1&origin=${req.pickupLat},${req.pickupLng}&destination=${req.destinationLat},${req.destinationLng}`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
          `${req.destinationLocation}, ${req.destinationDistrict || 'Tripura'}`
        )}`;

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-14 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#35A853]">Driver Workspace · Earn with RawLoop</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#174C32]">Driver Dashboard</h1>
          <p className="text-sm text-[#20372A]/70 mt-1">
            Status:{' '}
            <strong className="capitalize text-[#174C32]">
              {driverProfile ? driverProfile.verificationStatus : 'Not registered yet'}
            </strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenDeliveryRequest}
          className="rounded-lg border border-[#174C32]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#174C32] hover:bg-[#E9F0E5] cursor-pointer"
        >
          Request Transport Instead
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[#35A853]/35 bg-[#E9F0E5] px-4 py-2.5 text-xs text-[#174C32]">
          {feedback}
        </div>
      )}

      {/* Driver Verification Banner */}
      {!driverProfile && (
        <div className="bg-white border border-[#D8E2D4] rounded-xl p-5 flex items-start gap-3">
          <Truck className="h-5 w-5 text-[#174C32] shrink-0 mt-0.5" />
          <div className="text-sm text-[#20372A]/85">
            <p className="font-bold text-[#174C32]">Complete driver registration to accept loads</p>
            <p className="text-xs mt-1">
              Submit your vehicle details and license document under <strong>Vehicle &amp; Profile</strong>.
              Unverified drivers are never shown as verified or granted access to private pickup
              requests.
            </p>
          </div>
        </div>
      )}

      {driverProfile?.verificationStatus === 'pending' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-950">
          <Clock className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Your driver application ({driverProfile.registrationNumber}) is pending admin review.
            Once verified, available delivery requests will appear here.
          </span>
        </div>
      )}

      {driverProfile?.verificationStatus === 'verified' && (
        <div className="bg-[#E9F0E5] border border-[#35A853]/35 rounded-xl p-4 flex items-center gap-2.5 text-xs font-semibold text-[#174C32]">
          <ShieldCheck className="h-4 w-4 text-[#35A853]" />
          Verified RawLoop Driver &middot; {driverProfile.vehicleType} ({driverProfile.registrationNumber})
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white border border-[#D8E2D4] rounded-xl p-4">
          <p className="text-xs text-[#20372A]/65">Available Requests</p>
          <p className="mt-1 text-2xl font-bold text-[#174C32] tabular-nums">{availableReqs.length}</p>
        </div>
        <div className="bg-white border border-[#D8E2D4] rounded-xl p-4">
          <p className="text-xs text-[#20372A]/65">Assigned Deliveries</p>
          <p className="mt-1 text-2xl font-bold text-[#174C32] tabular-nums">{activeTrips.length}</p>
        </div>
        <div className="bg-white border border-[#D8E2D4] rounded-xl p-4">
          <p className="text-xs text-[#20372A]/65">Completed Trips</p>
          <p className="mt-1 text-2xl font-bold text-[#174C32] tabular-nums">{completedTrips.length}</p>
        </div>
        <div className="bg-white border border-[#D8E2D4] rounded-xl p-4">
          <p className="text-xs text-[#20372A]/65">Agreed Earnings</p>
          <p className="mt-1 text-2xl font-bold text-[#174C32] tabular-nums">
            {formatINR(totalEarnings)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#E9F0E5] rounded-xl overflow-x-auto w-fit max-w-full">
        {(
          [
            { id: 'available', label: `Available (${availableReqs.length})` },
            { id: 'assigned', label: `Assigned (${activeTrips.length})` },
            { id: 'history', label: `History (${completedTrips.length})` },
            { id: 'profile', label: 'Vehicle & Profile' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === t.id ? 'bg-white text-[#174C32] shadow-sm' : 'text-[#20372A]/75'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' ? (
        <form
          onSubmit={handleSaveDriverProfile}
          className="bg-white border border-[#D8E2D4] rounded-2xl p-6 space-y-4 max-w-2xl"
        >
          <h2 className="text-lg font-bold text-[#174C32]">
            {driverProfile ? 'Update Vehicle Details' : 'Driver & Vehicle Registration'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Full Name *</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Phone Number *</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Vehicle Type *</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
              >
                {VEHICLE_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Vehicle Registration No. *
              </label>
              <input
                required
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                placeholder="TR 01 A 1234"
                className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Vehicle Capacity (kg) *
              </label>
              <input
                required
                type="number"
                min="100"
                value={capacityKg}
                onChange={(e) => setCapacityKg(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Operating District *
              </label>
              <select
                value={operatingDistrict}
                onChange={(e) => setOperatingDistrict(e.target.value)}
                className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
              >
                {TRIPURA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">Service Area</label>
              <input
                value={serviceArea}
                onChange={(e) => setServiceArea(e.target.value)}
                placeholder="Districts or highways covered"
                className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Driving License Number
              </label>
              <input
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                placeholder="Optional reference"
                className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {user && (
            <ImageUploader
              label="Driving License / Vehicle RC Photo"
              folderPath={`driverDocs/${user.uid}`}
              images={docUrls}
              primaryIndex={0}
              maxImages={1}
              onChange={(urls) => setDocUrls(urls)}
            />
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#174C32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer disabled:opacity-60"
          >
            {saving
              ? 'Saving…'
              : driverProfile
              ? 'Update Driver Profile'
              : 'Submit for Verification'}
          </button>
        </form>
      ) : tab === 'available' ? (
        availableReqs.length === 0 ? (
          <div className="bg-white border border-[#D8E2D4] rounded-2xl p-10 text-center text-sm text-[#20372A]/75">
            {driverProfile?.verificationStatus === 'verified'
              ? 'No open delivery requests right now. New requests from buyers and sellers will appear here.'
              : 'Only verified drivers can view and accept open delivery requests.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {availableReqs.map((r) => (
              <div key={r.id} className="bg-white border border-[#D8E2D4] rounded-xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#20372A]/60">
                      {r.requiredVehicleType || 'Any commercial vehicle'} &middot;{' '}
                      {r.preferredDate || 'Flexible date'}
                    </p>
                    <h3 className="text-base font-bold text-[#174C32]">{r.materialName}</h3>
                  </div>
                  <span className="text-xs font-semibold text-[#174C32] tabular-nums">
                    {r.quantity} {r.unit}
                  </span>
                </div>
                <div className="text-xs text-[#20372A]/80 space-y-1">
                  <p>
                    <strong>Pickup:</strong> {r.pickupLocation} ({r.pickupDistrict})
                  </p>
                  <p>
                    <strong>Drop:</strong> {r.destinationLocation} ({r.destinationDistrict})
                  </p>
                  {r.instructions && <p className="text-[#20372A]/65">{r.instructions}</p>}
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="number"
                    min="0"
                    placeholder="Agreed fare ₹ (opt.)"
                    value={fareDraft[r.id] || ''}
                    onChange={(e) =>
                      setFareDraft((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    className="flex-1 rounded-lg border border-[#D8E2D4] px-3 py-2 text-xs tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAccept(r)}
                    className="rounded-lg bg-[#174C32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#064B2F] cursor-pointer"
                  >
                    Accept Trip
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-4">
          {(tab === 'assigned' ? activeTrips : completedTrips).length === 0 ? (
            <div className="bg-white border border-[#D8E2D4] rounded-2xl p-10 text-center text-sm text-[#20372A]/75">
              {tab === 'assigned' ? 'No assigned deliveries right now.' : 'No completed deliveries yet.'}
            </div>
          ) : (
            (tab === 'assigned' ? activeTrips : completedTrips).map((r) => (
              <div key={r.id} className="bg-white border border-[#D8E2D4] rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#35A853]">
                      {DELIVERY_STATUS_LABELS[r.status]}
                    </p>
                    <h3 className="text-base font-bold text-[#174C32]">{r.materialName}</h3>
                    <p className="text-xs text-[#20372A]/70 mt-0.5">
                      {r.pickupLocation} &rarr; {r.destinationLocation}
                    </p>
                  </div>
                  <div className="text-right text-xs tabular-nums">
                    <p className="font-semibold text-[#174C32]">
                      {r.quantity} {r.unit}
                    </p>
                    {r.agreedFare !== undefined && <p>{formatINR(r.agreedFare)}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E9F0E5]">
                  <a
                    href={navUrl(r)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#174C32]/25 bg-[#E9F0E5]/60 px-3 py-1.5 text-xs font-semibold text-[#174C32]"
                  >
                    Navigate in Google Maps
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  {tab === 'assigned' && (
                    <select
                      value={r.status}
                      onChange={(e) =>
                        void handleStatusUpdate(r, e.target.value as DeliveryStatus)
                      }
                      className="rounded-lg border border-[#D8E2D4] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="accepted">Accepted</option>
                      <option value="pickup_in_progress">Pickup in Progress</option>
                      <option value="picked_up">Picked Up</option>
                      <option value="in_transit">In Transit</option>
                      <option value="delivered">Delivered</option>
                    </select>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
