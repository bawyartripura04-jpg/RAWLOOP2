import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';
import {
  clampString,
  formatTimestamp,
  humanizeFirestoreError,
  stripUndefined,
} from '../lib/validation';
import { INDIAN_STATES, TRIPURA_DISTRICTS, type UserRole } from '../types';
import { ImageUploader } from '../components/ImageUploader';
import { PWAInstallButton } from '../components/PWAControls';

export const ProfilePage: React.FC<{
  onRoleChanged: (role: UserRole) => void;
}> = ({ onRoleChanged }) => {
  const { user, profile, isVerified, refreshProfile, resendVerificationEmail, reloadAuthUser } =
    useAuth();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('West Tripura');
  const [stateName, setStateName] = useState('Tripura');
  const [preferredLocation, setPreferredLocation] = useState('');
  const [activeRole, setActiveRole] = useState<UserRole>('buyer');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [avatarUrls, setAvatarUrls] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setPhone(profile.phone || '');
    setBusinessName(profile.businessName || '');
    setFarmName(profile.farmName || '');
    setAddress(profile.address || '');
    setDistrict(profile.district || 'West Tripura');
    setStateName(profile.state || 'Tripura');
    setPreferredLocation(profile.preferredLocation || '');
    setActiveRole(profile.activeRole || 'buyer');
    setNotificationsEnabled(profile.notificationsEnabled ?? true);
    setAvatarUrls(profile.photoUrl ? [profile.photoUrl] : []);
  }, [profile]);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    if (!isVerified) {
      setMessage('Verify your email first to persist profile updates.');
      return;
    }
    setSaving(true);
    try {
      await updateDoc(
        doc(db, 'users', user.uid),
        stripUndefined({
          fullName: clampString(fullName, 120),
          phone: phone.trim() ? clampString(phone, 30) : undefined,
          businessName: businessName.trim() ? clampString(businessName, 120) : undefined,
          farmName: farmName.trim() ? clampString(farmName, 120) : undefined,
          address: address.trim() ? clampString(address, 300) : undefined,
          district,
          state: stateName,
          preferredLocation: preferredLocation.trim()
            ? clampString(preferredLocation, 160)
            : undefined,
          photoUrl: avatarUrls[0] || undefined,
          activeRole,
          notificationsEnabled,
          updatedAt: serverTimestamp(),
        })
      );
      await refreshProfile();
      setMessage('Profile saved successfully.');
      onRoleChanged(activeRole);
    } catch (err) {
      setMessage(humanizeFirestoreError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[900px] px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-14 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#35A853]">Account &amp; Preferences</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#174C32]">My Profile</h1>
          <p className="text-xs text-[#20372A]/65 mt-1">
            Member since {formatTimestamp(profile?.createdAt)} &middot; {user.email || user.phoneNumber}
          </p>
        </div>
        <PWAInstallButton compact />
      </div>

      {!isVerified && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
          <span>Email verification is required before saving profile updates or publishing listings.</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void resendVerificationEmail()}
              className="font-semibold underline cursor-pointer"
            >
              Resend email
            </button>
            <button
              type="button"
              onClick={() => void reloadAuthUser()}
              className="rounded-md bg-amber-900 text-white px-2.5 py-1 font-semibold cursor-pointer"
            >
              Refresh status
            </button>
          </div>
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-[#35A853]/35 bg-[#E9F0E5] px-4 py-2.5 text-xs text-[#174C32]">
          {message}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white border border-[#D8E2D4] rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center gap-4 pb-4 border-b border-[#E9F0E5]">
          <div className="h-16 w-16 rounded-full overflow-hidden border border-[#D8E2D4] bg-[#E9F0E5] shrink-0 flex items-center justify-center text-xl font-bold text-[#174C32]">
            {avatarUrls[0] ? (
              <img
                src={avatarUrls[0]}
                alt={fullName}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              (fullName || 'R').slice(0, 1).toUpperCase()
            )}
          </div>
          <div className="text-sm">
            <p className="font-bold text-[#174C32]">{fullName || 'RawLoop Member'}</p>
            <p className="text-xs text-[#20372A]/65 capitalize">Active Role: {activeRole}</p>
          </div>
        </div>

        <ImageUploader
          label="Profile Picture"
          folderPath={`avatars/${user.uid}`}
          images={avatarUrls}
          primaryIndex={0}
          maxImages={1}
          onChange={(urls) => setAvatarUrls(urls)}
        />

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
            <label className="block text-xs font-semibold text-[#174C32] mb-1">Phone Number</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 ..."
              className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#174C32] mb-1">Business Name</label>
            <input
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Company or collective"
              className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#174C32] mb-1">Farm Name</label>
            <input
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              placeholder="Optional farm name"
              className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#174C32] mb-1">District *</label>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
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
              className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
            >
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#174C32] mb-1">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Private account address (only visible to you and admins)"
              className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#174C32] mb-1">
              Preferred Collection / Market Location
            </label>
            <input
              value={preferredLocation}
              onChange={(e) => setPreferredLocation(e.target.value)}
              placeholder="Default public pickup point for new listings"
              className="w-full rounded-lg border border-[#D8E2D4] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#E9F0E5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#174C32] mb-1">Active Role</label>
            <div className="flex items-center gap-1 p-1 bg-[#E9F0E5] rounded-lg w-fit">
              {(['seller', 'buyer', 'driver'] as UserRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setActiveRole(r)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                    activeRole === r ? 'bg-white text-[#174C32] shadow-sm' : 'text-[#20372A]/75'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#20372A] cursor-pointer">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#174C32]"
            />
            Receive inquiry &amp; delivery notifications
          </label>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#174C32] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save Profile Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
