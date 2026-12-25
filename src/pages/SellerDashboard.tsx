import React, { useCallback, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Edit2, Eye, MessageSquare, Plus, Trash2, Check, X as XIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  categoryBadgeLabel,
  clampString,
  formatINR,
  formatPriceLabel,
  formatTimestamp,
  humanizeFirestoreError,
} from '../lib/validation';
import type { Inquiry, Listing, ListingStatus } from '../types';

interface SellerDashboardProps {
  onOpenAddListing: () => void;
  onEditListing: (listing: Listing) => void;
  onViewListing: (listing: Listing) => void;
  onOpenMessages: () => void;
  onListingMutated: () => void;
  refreshSignal: number;
}

export const SellerDashboard: React.FC<SellerDashboardProps> = ({
  onOpenAddListing,
  onEditListing,
  onViewListing,
  onOpenMessages,
  onListingMutated,
  refreshSignal,
}) => {
  const { user, profile, isVerified } = useAuth();
  const [tab, setTab] = useState<'listings' | 'inquiries'>('listings');
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [responseDraft, setResponseDraft] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [listSnap, inqSnap] = await Promise.all([
        getDocs(
          query(collection(db, 'listings'), where('sellerId', '==', user.uid), limit(100))
        ),
        getDocs(
          query(collection(db, 'inquiries'), where('sellerId', '==', user.uid), limit(100))
        ),
      ]);
      const loadedListings = listSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Listing, 'id'>) }))
        .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      const loadedInq = inqSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Inquiry, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setMyListings(loadedListings);
      setInquiries(loadedInq);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'listings');
      } catch (wrapped) {
        setFeedback(humanizeFirestoreError(wrapped));
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshSignal]);

  const handleStatusChange = async (listing: Listing, nextStatus: ListingStatus) => {
    if (!isVerified) {
      setFeedback('Verify your email to update listings.');
      return;
    }
    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await loadData();
      onListingMutated();
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    }
  };

  const handleDelete = async (listing: Listing) => {
    try {
      await deleteDoc(doc(db, 'listings', listing.id));
      await loadData();
      onListingMutated();
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    }
  };

  const handleInquiryDecision = async (inq: Inquiry, status: 'accepted' | 'rejected') => {
    if (!user) return;
    const reply = clampString(responseDraft[inq.id] || '', 1000);
    try {
      await updateDoc(doc(db, 'inquiries', inq.id), {
        status,
        ...(reply ? { sellerResponse: reply } : {}),
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        userId: inq.buyerId,
        senderId: user.uid,
        title: `Inquiry ${status}: ${clampString(inq.listingTitle, 80)}`,
        body: clampString(
          reply || `Seller has ${status} your inquiry.`,
          400
        ),
        type: 'inquiry',
        read: false,
        linkTab: 'messages',
        createdAt: serverTimestamp(),
      });
      setFeedback(`Inquiry ${status}. Buyer has been notified.`);
      await loadData();
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    }
  };

  const stats = {
    total: myListings.length,
    active: myListings.filter((l) => l.status === 'active').length,
    pending: myListings.filter((l) => l.status === 'pending' || l.status === 'draft').length,
    completed: myListings.filter((l) => l.status === 'completed').length,
    inquiries: inquiries.length,
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-14 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#35A853]">Seller Workspace · Turn Waste into Value</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#174C32]">
            Welcome, {profile?.fullName?.split(' ')[0] || 'Seller'}
          </h1>
          <p className="text-sm text-[#20372A]/70 mt-1">
            {profile?.businessName || profile?.farmName || 'RawLoop Supplier'} &middot;{' '}
            {profile?.district || 'West Tripura'}, {profile?.state || 'Tripura'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMessages}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#174C32]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#174C32] hover:bg-[#E9F0E5] cursor-pointer"
          >
            <MessageSquare className="h-4 w-4" />
            Messages
          </button>
          <button
            type="button"
            onClick={onOpenAddListing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#174C32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add New Material
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[#35A853]/35 bg-[#E9F0E5] px-4 py-2.5 text-xs text-[#174C32] flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Real Firestore KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Total Listings', value: stats.total },
          { label: 'Active', value: stats.active },
          { label: 'Draft / Pending', value: stats.pending },
          { label: 'Completed', value: stats.completed },
          { label: 'Buyer Inquiries', value: stats.inquiries },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-[#D8E2D4] rounded-xl p-4">
            <p className="text-xs text-[#20372A]/65">{k.label}</p>
            <p className="mt-1.5 text-2xl font-bold text-[#174C32] tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#E9F0E5] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setTab('listings')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
            tab === 'listings' ? 'bg-white text-[#174C32] shadow-sm' : 'text-[#20372A]/75'
          }`}
        >
          My Listings ({myListings.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('inquiries')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
            tab === 'inquiries' ? 'bg-white text-[#174C32] shadow-sm' : 'text-[#20372A]/75'
          }`}
        >
          Buyer Inquiries ({inquiries.length})
        </button>
      </div>

      {loading ? (
        <div className="h-40 rounded-xl border border-[#D8E2D4] bg-white animate-pulse" />
      ) : tab === 'listings' ? (
        myListings.length === 0 ? (
          <div className="bg-white border border-[#D8E2D4] rounded-2xl p-10 text-center">
            <h2 className="text-lg font-bold text-[#174C32]">No listings yet</h2>
            <p className="mt-1 text-sm text-[#20372A]/75">
              Publish pineapple leaves, bamboo residues, banana stems, or fresh produce to reach
              buyers in Tripura.
            </p>
            <button
              type="button"
              onClick={onOpenAddListing}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#174C32] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create First Listing
            </button>
          </div>
        ) : (
          <div className="bg-white border border-[#D8E2D4] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#E9F0E5] text-xs text-[#20372A]/65">
                <tr>
                  <th className="py-3 px-4 font-semibold">Material</th>
                  <th className="py-3 px-4 font-semibold">Quantity</th>
                  <th className="py-3 px-4 font-semibold">Price</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9F0E5]">
                {myListings.map((l) => (
                  <tr key={l.id} className="hover:bg-[#FAF9F3]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#174C32]">{l.title}</p>
                      <p className="text-xs text-[#20372A]/65">
                        {categoryBadgeLabel(l.category)} &middot; {l.district}
                      </p>
                    </td>
                    <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                      {l.quantity} {l.unit}
                    </td>
                    <td className="py-3 px-4 tabular-nums whitespace-nowrap">
                      {formatPriceLabel(l)}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={l.status}
                        onChange={(e) => void handleStatusChange(l, e.target.value as ListingStatus)}
                        className="rounded-md border border-[#D8E2D4] bg-white px-2 py-1 text-xs capitalize"
                      >
                        <option value="draft">Draft</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="completed">Completed</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onViewListing(l)}
                          title="View"
                          className="p-1.5 text-[#174C32] hover:bg-[#E9F0E5] rounded-md cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditListing(l)}
                          title="Edit"
                          className="p-1.5 text-[#174C32] hover:bg-[#E9F0E5] rounded-md cursor-pointer"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(l)}
                          title="Delete"
                          className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : inquiries.length === 0 ? (
        <div className="bg-white border border-[#D8E2D4] rounded-2xl p-10 text-center text-sm text-[#20372A]/75">
          No buyer inquiries yet. When buyers contact you about a listing, they will appear here.
        </div>
      ) : (
        <div className="space-y-4">
          {inquiries.map((inq) => (
            <div key={inq.id} className="bg-white border border-[#D8E2D4] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-[#20372A]/65">
                    {inq.buyerName} &middot; {formatTimestamp(inq.createdAt)} &middot;{' '}
                    <span className="capitalize font-semibold text-[#174C32]">{inq.status}</span>
                  </p>
                  <h3 className="text-base font-bold text-[#174C32] mt-0.5">{inq.listingTitle}</h3>
                </div>
                <div className="text-right text-xs text-[#20372A]/75 tabular-nums">
                  {inq.requestedQuantity !== undefined && (
                    <p>Qty: {inq.requestedQuantity} {inq.unit}</p>
                  )}
                  {inq.offeredPrice !== undefined && <p>Offer: {formatINR(inq.offeredPrice)}</p>}
                  {inq.needsTransport && (
                    <p className="font-semibold text-[#35A853]">Needs transport</p>
                  )}
                </div>
              </div>
              <p className="text-sm text-[#20372A]/85 bg-[#FAF9F3] rounded-lg p-3">{inq.message}</p>

              {inq.status === 'pending' && (
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={responseDraft[inq.id] || ''}
                    onChange={(e) =>
                      setResponseDraft((prev) => ({ ...prev, [inq.id]: e.target.value }))
                    }
                    placeholder="Optional response note (pickup time, price counter, contact timing)..."
                    className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleInquiryDecision(inq, 'accepted')}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#174C32] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#064B2F] cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Accept Inquiry
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleInquiryDecision(inq, 'rejected')}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <XIcon className="h-3.5 w-3.5" />
                      Decline
                    </button>
                  </div>
                </div>
              )}

              {inq.sellerResponse && (
                <p className="text-xs text-[#174C32]">
                  <strong>Your response:</strong> {inq.sellerResponse}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
