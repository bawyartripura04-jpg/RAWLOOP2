import React, { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { ArrowLeft, Mail, RefreshCw } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { db } from './lib/firebase';
import { clampString, humanizeFirestoreError } from './lib/validation';
import type { AppRoute, Listing, UserRole } from './types';

interface NavEntry {
  route: AppRoute;
  category: 'all' | 'waste' | 'natural' | 'produce';
  district: string;
  listingId?: string;
}

const ROUTE_LABELS: Record<AppRoute, string> = {
  home: 'Home',
  marketplace: 'Marketplace',
  product: 'Listing Details',
  seller: 'Seller Dashboard',
  driver: 'Driver Dashboard',
  messages: 'Messages',
  profile: 'Profile',
  admin: 'Admin Console',
  'how-it-works': 'How It Works',
  transport: 'Transport',
  about: 'About Us',
};
import { AuthModal } from './components/AuthModal';
import { DeliveryRequestModal } from './components/DeliveryRequestModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { MAPS_API_KEY } from './components/GoogleMapsPanel';
import { InquiryModal } from './components/InquiryModal';
import { ListingFormModal } from './components/ListingFormModal';
import { Navbar } from './components/Navbar';
import { ProductDetailView } from './components/ProductDetailView';
import { OfflineBanner } from './components/PWAControls';
import { RawLoopLogo } from './components/RawLoopLogo';
import { RolePickerModal } from './components/RolePickerModal';
import { AdminDashboard } from './pages/AdminDashboard';
import { DriverDashboard } from './pages/DriverDashboard';
import { HomePage } from './pages/HomePage';
import { AboutPage, HowItWorksPage, TransportPage } from './pages/InfoPages';
import { MarketplacePage } from './pages/MarketplacePage';
import { MessagesPage } from './pages/MessagesPage';
import { ProfilePage } from './pages/ProfilePage';
import { SellerDashboard } from './pages/SellerDashboard';

function RawLoopShell() {
  const {
    authReady,
    user,
    profile,
    isVerified,
    needsRoleSelection,
    clearNeedsRoleSelection,
    updateActiveRole,
    resendVerificationEmail,
    reloadAuthUser,
  } = useAuth();

  const [route, setRoute] = useState<AppRoute>('home');
  const [marketCategory, setMarketCategory] = useState<'all' | 'waste' | 'natural' | 'produce'>('waste');
  const [marketDistrict, setMarketDistrict] = useState<string>('All');
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string>('');
  const [historyStack, setHistoryStack] = useState<NavEntry[]>([]);

  const [listings, setListings] = useState<Listing[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [favouriteIds, setFavouriteIds] = useState<Set<string>>(new Set());
  const [sellerRefresh, setSellerRefresh] = useState(0);

  const [authOpen, setAuthOpen] = useState(false);
  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [listingFormOpen, setListingFormOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [inquiryListing, setInquiryListing] = useState<Listing | null>(null);
  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [deliveryListing, setDeliveryListing] = useState<Listing | null>(null);

  const [toast, setToast] = useState('');
  const [mapsQuotaHit, setMapsQuotaHit] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 4000);
  }, []);

  useEffect(() => {
    const onQuota = () => setMapsQuotaHit(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const loadActiveListings = useCallback(async () => {
    setListingsLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'listings'), where('status', '==', 'active'), limit(80))
      );
      const data = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Listing, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setListings(data);
    } catch {
      setListings([]);
    } finally {
      setListingsLoading(false);
    }
  }, []);

  const loadFavourites = useCallback(async () => {
    if (!user) {
      setFavouriteIds(new Set());
      return;
    }
    try {
      const snap = await getDocs(
        query(collection(db, 'favourites'), where('userId', '==', user.uid), limit(100))
      );
      setFavouriteIds(new Set(snap.docs.map((d) => String(d.data().listingId))));
    } catch {
      setFavouriteIds(new Set());
    }
  }, [user]);

  useEffect(() => {
    void loadActiveListings();
  }, [loadActiveListings]);

  useEffect(() => {
    if (authReady) void loadFavourites();
  }, [authReady, loadFavourites]);

  const applyNavEntry = useCallback(
    (entry: NavEntry) => {
      setRoute(entry.route);
      setMarketCategory(entry.category);
      setMarketDistrict(entry.district);
      if (entry.listingId) {
        const match = listings.find((l) => l.id === entry.listingId);
        if (match) setSelectedListing(match);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [listings]
  );

  const navigate = useCallback(
    (
      next: AppRoute,
      options?: {
        category?: 'all' | 'waste' | 'natural' | 'produce';
        district?: string;
        listing?: Listing;
      }
    ) => {
      const nextCategory = options?.category ?? marketCategory;
      const nextDistrict =
        options?.district !== undefined
          ? options.district
          : next === 'marketplace' && !options?.district
          ? 'All'
          : marketDistrict;

      const isSame =
        next === route &&
        nextCategory === marketCategory &&
        nextDistrict === marketDistrict &&
        (!options?.listing || options.listing.id === selectedListing?.id);

      if (!isSame) {
        const prevEntry: NavEntry = {
          route,
          category: marketCategory,
          district: marketDistrict,
          listingId: selectedListing?.id,
        };
        setHistoryStack((prev) => [...prev.slice(-20), prevEntry]);
        try {
          window.history.pushState(
            {
              rawloop: true,
              route: next,
              category: nextCategory,
              district: nextDistrict,
              listingId: options?.listing?.id ?? selectedListing?.id,
            },
            ''
          );
        } catch {
          // ignore restricted history environments
        }
      }

      if (options?.listing) setSelectedListing(options.listing);
      setMarketCategory(nextCategory);
      setMarketDistrict(nextDistrict);
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [marketCategory, marketDistrict, route, selectedListing?.id]
  );

  const goBack = useCallback(() => {
    setHistoryStack((prev) => {
      if (prev.length === 0) {
        setRoute('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return [];
      }
      const nextStack = prev.slice(0, -1);
      const target = prev[prev.length - 1];
      applyNavEntry(target);
      return nextStack;
    });
  }, [applyNavEntry]);

  useEffect(() => {
    const onPopState = () => {
      setHistoryStack((prev) => {
        if (prev.length === 0) {
          setRoute('home');
          return [];
        }
        const nextStack = prev.slice(0, -1);
        const target = prev[prev.length - 1];
        applyNavEntry(target);
        return nextStack;
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyNavEntry]);

  const handleToggleFavourite = async (listing: Listing) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    if (!isVerified) {
      showToast('Please verify your email to save favourites.');
      return;
    }
    const favId = `${user.uid}_${listing.id}`;
    const already = favouriteIds.has(listing.id);
    try {
      if (already) {
        await deleteDoc(doc(db, 'favourites', favId));
        setFavouriteIds((prev) => {
          const next = new Set(prev);
          next.delete(listing.id);
          return next;
        });
        showToast('Removed from saved favourites.');
      } else {
        await setDoc(doc(db, 'favourites', favId), {
          userId: user.uid,
          listingId: listing.id,
          listingTitle: clampString(listing.title, 140),
          createdAt: serverTimestamp(),
        });
        setFavouriteIds((prev) => new Set(prev).add(listing.id));
        showToast('Saved to favourites.');
      }
    } catch (err) {
      showToast(humanizeFirestoreError(err));
    }
  };

  const handleRoleSelected = async (role: UserRole) => {
    clearNeedsRoleSelection();
    setRolePickerOpen(false);
    if (!user) {
      setAuthOpen(true);
      return;
    }
    await updateActiveRole(role);
    if (role === 'seller') navigate('seller');
    else if (role === 'driver') navigate('driver');
    else navigate('marketplace', { category: 'waste' });
  };

  const openProtectedAdd = () => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setEditingListing(null);
    setListingFormOpen(true);
  };

  const openProtectedDelivery = (listing?: Listing) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setDeliveryListing(listing || null);
    setDeliveryModalOpen(true);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF9F3] flex flex-col items-center justify-center p-6">
        <RawLoopLogo size="lg" showTagline />
        <p className="mt-4 text-xs text-[#20372A]/65">Loading Tripura&apos;s agricultural marketplace…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F3] text-[#20372A]">
      {mapsQuotaHit && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar
        route={route}
        onNavigate={navigate}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenAddListing={openProtectedAdd}
        onOpenRolePicker={() => setRolePickerOpen(true)}
      />

      {user && !isVerified && (
        <div className="border-b border-[#C6A45B]/50 bg-[#FFF9EC] text-[#20372A]">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start sm:items-center gap-2">
              <Mail className="h-4 w-4 text-[#9B7A2C] shrink-0 mt-0.5 sm:mt-0" />
              <span>
                Verify your email{user.email ? ` (${user.email})` : ''} to publish listings, send
                inquiries, save favourites, and request delivery. Check your spam folder too.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={verifyBusy}
                onClick={() => {
                  setVerifyBusy(true);
                  void resendVerificationEmail()
                    .then(() => {
                      showToast('Verification email sent. Check your inbox and spam folder.');
                    })
                    .catch((err: unknown) => {
                      const msg = err instanceof Error ? err.message : String(err);
                      showToast(
                        msg.includes('too-many-requests')
                          ? 'Please wait a minute before requesting another verification email.'
                          : 'Could not send verification email right now. Please try again.'
                      );
                    })
                    .finally(() => setVerifyBusy(false));
                }}
                className="rounded-md border border-[#C6A45B]/70 bg-white px-2.5 py-1.5 font-semibold text-[#174C32] hover:bg-[#E9F0E5]/60 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                Resend email
              </button>
              <button
                type="button"
                disabled={verifyBusy}
                onClick={() => {
                  setVerifyBusy(true);
                  void reloadAuthUser()
                    .then((ok) => {
                      if (ok) {
                        showToast('Email verified! Your RawLoop account is now unlocked.');
                      } else {
                        showToast('Not verified yet. Open the link in your email and retry.');
                      }
                    })
                    .catch(() => {
                      showToast('Could not check verification status right now.');
                    })
                    .finally(() => setVerifyBusy(false));
                }}
                className="inline-flex items-center gap-1 rounded-md bg-[#174C32] px-2.5 py-1.5 font-semibold text-white hover:bg-[#064B2F] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${verifyBusy ? 'animate-spin' : ''}`} />
                I&apos;ve verified — Refresh
              </button>
            </div>
          </div>
        </div>
      )}

      {route !== 'home' && (
        <div className="border-b border-[#E9F0E5] bg-[#FAF9F3]">
          <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 h-11 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#174C32] hover:text-[#064B2F] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174C32] rounded-md py-1 pr-2"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>
                Back
                {historyStack.length > 0
                  ? ` to ${ROUTE_LABELS[historyStack[historyStack.length - 1].route]}`
                  : ' to Home'}
              </span>
            </button>
            <span className="text-xs text-[#20372A]/60 truncate">
              {ROUTE_LABELS[route]}
            </span>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed top-20 right-4 z-50 max-w-sm rounded-lg bg-[#174C32] text-[#FAF9F3] px-4 py-2.5 text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      <main className="flex-1">
        {route === 'home' && (
          <HomePage
            listings={listings}
            onNavigate={navigate}
            onSelectListing={(l) => {
              navigate('product', { listing: l });
            }}
            onContactSeller={(l) => {
              if (!user) setAuthOpen(true);
              else setInquiryListing(l);
            }}
            onJoinAsRole={(role) => void handleRoleSelected(role)}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {route === 'marketplace' && (
          <MarketplacePage
            key={`${marketCategory}-${marketDistrict}`}
            listings={listings}
            loading={listingsLoading}
            favouriteIds={favouriteIds}
            initialCategory={marketCategory}
            initialDistrict={marketDistrict}
            onToggleFavourite={(l) => void handleToggleFavourite(l)}
            onSelectListing={(l) => {
              navigate('product', { listing: l });
            }}
            onContactSeller={(l) => {
              if (!user) setAuthOpen(true);
              else setInquiryListing(l);
            }}
            onOpenAddListing={openProtectedAdd}
          />
        )}

        {route === 'product' && selectedListing && (
          <ProductDetailView
            listing={selectedListing}
            similarListings={listings.filter(
              (l) => l.id !== selectedListing.id && l.category === selectedListing.category
            )}
            isFavourite={favouriteIds.has(selectedListing.id)}
            onBack={goBack}
            onToggleFavourite={(l) => void handleToggleFavourite(l)}
            onSendInquiry={(l) => setInquiryListing(l)}
            onRequestDelivery={(l) => openProtectedDelivery(l)}
            onSelectListing={(l) => {
              setSelectedListing(l);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRequireAuth={() => setAuthOpen(true)}
          />
        )}

        {route === 'seller' &&
          (user ? (
            <SellerDashboard
              refreshSignal={sellerRefresh}
              onOpenAddListing={openProtectedAdd}
              onEditListing={(l) => {
                setEditingListing(l);
                setListingFormOpen(true);
              }}
              onViewListing={(l) => {
                navigate('product', { listing: l });
              }}
              onOpenMessages={() => navigate('messages')}
              onListingMutated={() => void loadActiveListings()}
            />
          ) : (
            <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
              <h1 className="text-2xl font-bold text-[#174C32]">Sign in to access Seller Dashboard</h1>
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="rounded-lg bg-[#174C32] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                Login / Join RawLoop
              </button>
            </div>
          ))}

        {route === 'driver' &&
          (user ? (
            <DriverDashboard onOpenDeliveryRequest={() => openProtectedDelivery()} />
          ) : (
            <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
              <h1 className="text-2xl font-bold text-[#174C32]">Sign in to access Driver Dashboard</h1>
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="rounded-lg bg-[#174C32] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                Login / Join RawLoop
              </button>
            </div>
          ))}

        {route === 'messages' &&
          (user ? (
            <MessagesPage initialConversationId={activeConversationId} />
          ) : (
            <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
              <h1 className="text-2xl font-bold text-[#174C32]">Sign in to view Messages</h1>
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="rounded-lg bg-[#174C32] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                Login / Join RawLoop
              </button>
            </div>
          ))}

        {route === 'profile' &&
          (user ? (
            <ProfilePage
              onRoleChanged={(role) => {
                showToast(`Active role set to ${role}.`);
              }}
            />
          ) : (
            <div className="mx-auto max-w-md px-4 py-20 text-center space-y-4">
              <h1 className="text-2xl font-bold text-[#174C32]">Sign in to manage your profile</h1>
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="rounded-lg bg-[#174C32] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                Login / Join RawLoop
              </button>
            </div>
          ))}

        {route === 'admin' && <AdminDashboard />}

        {route === 'how-it-works' && (
          <HowItWorksPage
            onJoinAsRole={(role) => void handleRoleSelected(role)}
            onNavigate={(r) => navigate(r)}
          />
        )}

        {route === 'transport' && (
          <TransportPage
            onOpenDeliveryRequest={() => openProtectedDelivery()}
            onJoinDriver={() => void handleRoleSelected('driver')}
          />
        )}

        {route === 'about' && <AboutPage />}
      </main>

      <Footer
        onNavigate={navigate}
        onOpenRolePicker={() => setRolePickerOpen(true)}
      />

      <OfflineBanner />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => {
          showToast('Signed in to RawLoop.');
        }}
      />

      <RolePickerModal
        open={rolePickerOpen || (Boolean(user) && isVerified && needsRoleSelection && !authOpen)}
        currentRole={profile?.activeRole}
        onSelect={(role) => void handleRoleSelected(role)}
        onClose={() => {
          setRolePickerOpen(false);
          clearNeedsRoleSelection();
        }}
      />

      <ListingFormModal
        open={listingFormOpen}
        editing={editingListing}
        onClose={() => {
          setListingFormOpen(false);
          setEditingListing(null);
        }}
        onSaved={() => {
          showToast('Listing saved to Firestore.');
          void loadActiveListings();
          setSellerRefresh((n) => n + 1);
          if (route !== 'seller') navigate('seller');
        }}
      />

      <InquiryModal
        listing={inquiryListing}
        onClose={() => setInquiryListing(null)}
        onSent={(convId) => {
          if (convId) setActiveConversationId(convId);
          showToast('Inquiry sent! Conversation started.');
          navigate('messages');
        }}
      />

      <DeliveryRequestModal
        open={deliveryModalOpen}
        listing={deliveryListing}
        onClose={() => setDeliveryModalOpen(false)}
        onCreated={() => {
          showToast('Delivery request submitted for verified drivers.');
          navigate('transport');
        }}
      />
    </div>
  );
}

export default function App() {
  const inner = (
    <ErrorBoundary>
      <AuthProvider>
        <RawLoopShell />
      </AuthProvider>
    </ErrorBoundary>
  );

  if (!MAPS_API_KEY) {
    return inner;
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
      {inner}
    </APIProvider>
  );
}
