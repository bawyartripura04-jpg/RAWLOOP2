import React, { useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { ArrowRight, ExternalLink, MapPin, Package, Store, Truck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';
import {
  BRAND_IMAGES,
  DELIVERY_STATUS_LABELS,
  VEHICLE_TYPES,
  type AppRoute,
  type DeliveryRequest,
  type UserRole,
} from '../types';

export const HowItWorksPage: React.FC<{
  onJoinAsRole: (role: UserRole) => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onJoinAsRole, onNavigate }) => (
  <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8 py-12 pb-24 space-y-12">
    <div className="max-w-2xl">
      <p className="text-xs font-semibold text-[#35A853]">Connect &bull; Trade &bull; Deliver</p>
      <h1 className="mt-2 text-3xl sm:text-4xl font-bold text-[#174C32]">How RawLoop Works</h1>
      <p className="mt-3 text-base text-[#20372A]/80 leading-relaxed">
        RawLoop turns unused agricultural residues and fresh local harvests across Tripura into
        accessible commercial supply — linking farmers, buyers, and commercial drivers in three
        straightforward steps.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[
        {
          step: '01. List Materials',
          role: 'seller' as UserRole,
          icon: Package,
          text: 'A farmer or processing mill photographs pineapple leaves, bamboo residues, banana stems, rice husk, or fresh produce, sets quantity and INR price, and pins a public collection point on Google Maps.',
        },
        {
          step: '02. Discover & Inquire',
          role: 'buyer' as UserRole,
          icon: Store,
          text: 'Buyers, manufacturers, and artisans search by material or Tripura district, review availability and seller locations, and send direct inquiries to agree on bulk volume and pricing.',
        },
        {
          step: '03. Request Delivery',
          role: 'driver' as UserRole,
          icon: Truck,
          text: 'Either party submits a delivery request specifying load size and vehicle type. Verified RawLoop drivers accept the trip, navigate with Google Maps, and update status through delivery.',
        },
      ].map(({ step, role, icon: Icon, text }) => (
        <div
          key={step}
          className="bg-white border border-[#D8E2D4] rounded-2xl p-6 flex flex-col justify-between"
        >
          <div>
            <div className="h-10 w-10 rounded-lg bg-[#E9F0E5] text-[#174C32] flex items-center justify-center mb-4">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-[#174C32]">{step}</h2>
            <p className="mt-2 text-sm text-[#20372A]/80 leading-relaxed">{text}</p>
          </div>
          <button
            type="button"
            onClick={() => onJoinAsRole(role)}
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#174C32] hover:underline cursor-pointer"
          >
            Start as {role} <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>

    <div className="bg-[#174C32] text-[#FAF9F3] rounded-2xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold text-white">Built for real agreements first</h2>
        <p className="text-sm text-[#E9F0E5]/85 mt-1">
          RawLoop connects parties transparently without inventing prices or charging hidden fees.
        </p>
      </div>
      <button
        type="button"
        onClick={() => onNavigate('marketplace')}
        className="rounded-lg bg-[#C6A45B] px-5 py-2.5 text-sm font-bold text-[#064B2F] whitespace-nowrap cursor-pointer"
      >
        Open Marketplace
      </button>
    </div>
  </div>
);

export const TransportPage: React.FC<{
  onOpenDeliveryRequest: () => void;
  onJoinDriver: () => void;
}> = ({ onOpenDeliveryRequest, onJoinDriver }) => {
  const { user } = useAuth();
  const [myRequests, setMyRequests] = useState<DeliveryRequest[]>([]);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'deliveryRequests'),
            where('requesterId', '==', user.uid),
            limit(30)
          )
        );
        setMyRequests(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeliveryRequest, 'id'>) }))
        );
      } catch {
        // ignore quietly
      }
    })();
  }, [user]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 pb-24 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-white border border-[#D8E2D4] rounded-2xl overflow-hidden">
        <div className="lg:col-span-6 p-8 space-y-4">
          <p className="text-xs font-semibold text-[#35A853]">Supporting Logistics Network</p>
          <h1 className="text-3xl font-bold text-[#174C32]">
            Agricultural Transport Across Tripura
          </h1>
          <p className="text-sm text-[#20372A]/80 leading-relaxed">
            Move bundled pineapple leaves, bamboo offcuts, banana stems, rice husk, and fresh
            produce reliably. Submit a delivery request and connect with verified local commercial
            vehicles.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenDeliveryRequest}
              className="rounded-lg bg-[#174C32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer"
            >
              Request Delivery
            </button>
            <button
              type="button"
              onClick={onJoinDriver}
              className="rounded-lg border border-[#174C32] px-5 py-2.5 text-sm font-semibold text-[#174C32] hover:bg-[#E9F0E5] cursor-pointer"
            >
              Register as Driver
            </button>
          </div>
        </div>
        <div className="lg:col-span-6 h-full min-h-[260px]">
          <img
            src={BRAND_IMAGES.logisticsTruck}
            alt="Agricultural mini pickup truck transporting farm raw materials in Tripura"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      <div>
        <h2 className="text-lg font-bold text-[#174C32] mb-3">Supported Commercial Vehicles</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          {VEHICLE_TYPES.map((v) => (
            <div key={v} className="bg-white border border-[#D8E2D4] rounded-xl p-4 flex items-center gap-2.5">
              <Truck className="h-4 w-4 text-[#35A853] shrink-0" />
              <span className="font-medium text-[#20372A]">{v}</span>
            </div>
          ))}
        </div>
      </div>

      {user && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-[#174C32]">My Delivery Requests</h2>
          {myRequests.length === 0 ? (
            <p className="text-sm text-[#20372A]/70 bg-white border border-[#D8E2D4] rounded-xl p-6">
              You haven&apos;t submitted any delivery requests yet.
            </p>
          ) : (
            <div className="space-y-3">
              {myRequests.map((r) => (
                <div
                  key={r.id}
                  className="bg-white border border-[#D8E2D4] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#35A853]">
                      {DELIVERY_STATUS_LABELS[r.status]}
                    </p>
                    <p className="font-bold text-[#174C32]">{r.materialName}</p>
                    <p className="text-xs text-[#20372A]/70 flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {r.pickupLocation} &rarr; {r.destinationLocation}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-semibold text-[#174C32] tabular-nums">
                      {r.quantity} {r.unit}
                    </p>
                    {r.driverName && <p className="text-[#20372A]/70">Driver: {r.driverName}</p>}
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                        `${r.destinationLocation}, ${r.destinationDistrict || 'Tripura'}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#174C32] mt-1 hover:underline"
                    >
                      Route <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const AboutPage: React.FC = () => (
  <div className="mx-auto max-w-[900px] px-4 sm:px-6 lg:px-8 py-12 pb-24 space-y-6">
    <p className="text-xs font-semibold text-[#35A853]">About RawLoop</p>
    <h1 className="text-3xl font-bold text-[#174C32]">
      Building a greener and more connected Tripura.
    </h1>
    <p className="text-base text-[#20372A]/85 leading-relaxed">
      RawLoop is a Tripura-focused agricultural and natural raw-material marketplace built around a
      simple mission: <strong>Waste to Worth</strong>. Across Tripura&apos;s pineapple hills,
      bamboo clusters, banana groves, and rice mills, valuable post-harvest biomass is often left
      unused.
    </p>
    <p className="text-base text-[#20372A]/85 leading-relaxed">
      We prioritize agricultural waste and natural raw materials first — connecting farmers and
      collectives directly with fiber units, biomass manufacturers, and artisan enterprises — while
      also supporting fresh produce trading and local commercial transportation across West Tripura,
      Gomati, Sepahijala, South Tripura, North Tripura, Unakoti, Khowai, and Dhalai.
    </p>
    <div className="pt-4 border-t border-[#D8E2D4] text-sm text-[#20372A]/75">
      <p className="font-semibold text-[#174C32]">Brand Priority</p>
      <ol className="mt-2 space-y-1 list-decimal list-inside">
        <li>Agricultural waste and natural raw materials (Primary)</li>
        <li>Fresh agricultural produce (Secondary)</li>
        <li>Commercial transportation and delivery network (Supporting Service)</li>
      </ol>
    </div>
  </div>
);
