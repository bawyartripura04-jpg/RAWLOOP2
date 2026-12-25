import React, { useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clampString,
  humanizeFirestoreError,
  makeConversationId,
  stripUndefined,
} from '../lib/validation';
import type { Listing } from '../types';

interface InquiryModalProps {
  listing: Listing | null;
  onClose: () => void;
  onSent: (conversationId?: string) => void;
}

export const InquiryModal: React.FC<InquiryModalProps> = ({ listing, onClose, onSent }) => {
  const { user, profile, isVerified } = useAuth();
  const [requestedQuantity, setRequestedQuantity] = useState('');
  const [offeredPrice, setOfferedPrice] = useState('');
  const [message, setMessage] = useState('');
  const [needsTransport, setNeedsTransport] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  if (!listing || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isVerified) {
      setError('Please verify your email address before sending inquiries.');
      return;
    }
    if (user.uid === listing.sellerId) {
      setError('You cannot send an inquiry to your own listing.');
      return;
    }
    if (!message.trim()) {
      setError('Please enter your inquiry message.');
      return;
    }

    setSending(true);
    try {
      const buyerName = clampString(profile?.fullName || user.displayName || 'RawLoop Buyer', 120);
      const sellerName = clampString(listing.sellerName, 120);

      await addDoc(
        collection(db, 'inquiries'),
        stripUndefined({
          listingId: listing.id,
          listingTitle: clampString(listing.title, 140),
          buyerId: user.uid,
          buyerName,
          sellerId: listing.sellerId,
          sellerName,
          requestedQuantity: requestedQuantity ? Number(requestedQuantity) : undefined,
          unit: listing.unit,
          offeredPrice: offeredPrice ? Number(offeredPrice) : undefined,
          message: clampString(message, 1500),
          needsTransport,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      // Also start/update private conversation thread with first message
      const convId = makeConversationId(user.uid, listing.sellerId, listing.id);
      const convRef = doc(db, 'conversations', convId);
      const existing = await getDoc(convRef);
      const shortMsg = clampString(message, 500);
      if (!existing.exists()) {
        await setDoc(convRef, {
          participantIds: [user.uid, listing.sellerId].sort(),
          participantNames: {
            [user.uid]: buyerName,
            [listing.sellerId]: sellerName,
          },
          listingId: listing.id,
          listingTitle: clampString(listing.title, 140),
          lastMessage: shortMsg,
          lastSenderId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(convRef, {
          lastMessage: shortMsg,
          lastSenderId: user.uid,
          updatedAt: serverTimestamp(),
        });
      }

      await addDoc(collection(db, 'conversations', convId, 'messages'), {
        senderId: user.uid,
        senderName: buyerName,
        text: clampString(message, 2000),
        createdAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: listing.sellerId,
        senderId: user.uid,
        title: `New inquiry: ${clampString(listing.title, 80)}`,
        body: clampString(`${buyerName}: ${message}`, 400),
        type: 'inquiry',
        read: false,
        linkTab: 'seller',
        createdAt: serverTimestamp(),
      });

      onSent(convId);
      onClose();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'inquiries');
      } catch (wrapped) {
        setError(humanizeFirestoreError(wrapped));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg rounded-2xl bg-[#FAF9F3] border border-[#D8E2D4] p-6 shadow-xl my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inquiry modal"
          className="absolute right-4 top-4 p-1.5 text-[#20372A]/60 hover:text-[#174C32] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-xl font-bold text-[#174C32]">Send Inquiry</h2>
        <p className="text-xs text-[#20372A]/75 mt-1">
          Regarding <strong className="text-[#174C32]">{listing.title}</strong> ({listing.sellerBusinessName || listing.sellerName}, {listing.district})
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Quantity Needed ({listing.unit})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={requestedQuantity}
                onChange={(e) => setRequestedQuantity(e.target.value)}
                placeholder={`Up to ${listing.quantity}`}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#174C32] mb-1">
                Offer Price (₹ / {listing.unit})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={offeredPrice}
                onChange={(e) => setOfferedPrice(e.target.value)}
                placeholder={listing.price !== undefined ? String(listing.price) : 'Optional'}
                className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#174C32] mb-1">
              Message to Seller *
            </label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={1500}
              placeholder="Ask about availability, moisture/quality, bulk pricing, or collection timing..."
              className="w-full rounded-lg border border-[#D8E2D4] bg-white px-3 py-2 text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#20372A] cursor-pointer">
            <input
              type="checkbox"
              checked={needsTransport}
              onChange={(e) => setNeedsTransport(e.target.checked)}
              className="h-4 w-4 accent-[#174C32]"
            />
            <span>I will need RawLoop transportation for this order</span>
          </label>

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
              disabled={sending}
              className="rounded-lg bg-[#174C32] px-5 py-2 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer disabled:opacity-60"
            >
              {sending ? 'Sending…' : 'Send Inquiry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
