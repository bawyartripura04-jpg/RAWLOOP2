import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
} from 'firebase/firestore';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';
import { categoryBadgeLabel, formatTimestamp, humanizeFirestoreError } from '../lib/validation';
import type {
  AdminLog,
  DeliveryRequest,
  DriverProfile,
  Listing,
  ReportRecord,
  UserProfile,
  VerificationStatus,
} from '../types';

export const AdminDashboard: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [tab, setTab] = useState<'analytics' | 'users' | 'listings' | 'drivers' | 'reports' | 'logs'>('analytics');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [drivers, setDrivers] = useState<DriverProfile[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRequest[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [uSnap, lSnap, dSnap, delSnap, rSnap, logSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(200))),
        getDocs(query(collection(db, 'listings'), limit(200))),
        getDocs(query(collection(db, 'drivers'), limit(200))),
        getDocs(query(collection(db, 'deliveryRequests'), limit(200))),
        getDocs(query(collection(db, 'reports'), limit(100))),
        getDocs(query(collection(db, 'adminLogs'), limit(100))),
      ]);
      setUsers(uSnap.docs.map((d) => d.data() as UserProfile));
      setListings(lSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Listing, 'id'>) })));
      setDrivers(dSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DriverProfile, 'id'>) })));
      setDeliveries(
        delSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeliveryRequest, 'id'>) }))
      );
      setReports(rSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportRecord, 'id'>) })));
      setLogs(
        logSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminLog, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
      );
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const recordLog = async (action: string, targetId?: string, notes?: string) => {
    if (!user) return;
    await addDoc(collection(db, 'adminLogs'), {
      adminId: user.uid,
      adminEmail: user.email || undefined,
      action,
      ...(targetId ? { targetId } : {}),
      ...(notes ? { notes } : {}),
      createdAt: serverTimestamp(),
    });
  };

  const categoryData = useMemo(() => {
    const waste = listings.filter((l) => l.category === 'waste').length;
    const natural = listings.filter((l) => l.category === 'natural').length;
    const produce = listings.filter((l) => l.category === 'produce').length;
    return [
      { name: 'Agri Waste', value: waste, fill: '#174C32' },
      { name: 'Natural Raw', value: natural, fill: '#35A853' },
      { name: 'Fresh Produce', value: produce, fill: '#C6A45B' },
    ];
  }, [listings]);

  const districtData = useMemo(() => {
    const counts: Record<string, number> = {};
    listings.forEach((l) => {
      counts[l.district] = (counts[l.district] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([district, count]) => ({ district, count }))
      .sort((a, b) => b.count - a.count);
  }, [listings]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <ShieldCheck className="h-10 w-10 text-[#174C32] mx-auto mb-3" />
        <h1 className="text-xl font-bold text-[#174C32]">Administrator access required</h1>
        <p className="text-sm text-[#20372A]/75 mt-2">
          Sign in with an authorized RawLoop administrator account to view platform analytics and
          moderation controls.
        </p>
      </div>
    );
  }

  const updateDriverVerification = async (driver: DriverProfile, status: VerificationStatus) => {
    try {
      await updateDoc(doc(db, 'drivers', driver.id), {
        verificationStatus: status,
        updatedAt: serverTimestamp(),
      });
      await recordLog(`Driver ${status}`, driver.id, driver.fullName);
      setFeedback(`Driver ${driver.fullName} updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    }
  };

  const toggleUserSuspend = async (u: UserProfile) => {
    try {
      const next = !u.suspended;
      await updateDoc(doc(db, 'users', u.uid), {
        suspended: next,
        updatedAt: serverTimestamp(),
      });
      await recordLog(next ? 'User suspended' : 'User restored', u.uid, u.fullName);
      await loadAll();
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    }
  };

  const removeListing = async (l: Listing) => {
    try {
      await deleteDoc(doc(db, 'listings', l.id));
      await recordLog('Listing deleted', l.id, l.title);
      await loadAll();
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    }
  };

  const updateReportStatus = async (r: ReportRecord, status: ReportRecord['status']) => {
    try {
      await updateDoc(doc(db, 'reports', r.id), { status, updatedAt: serverTimestamp() });
      await recordLog(`Report ${status}`, r.id, r.targetTitle);
      await loadAll();
    } catch (err) {
      setFeedback(humanizeFirestoreError(err));
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-14 space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#35A853]">Platform Administration</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#174C32]">
          RawLoop Admin Console
        </h1>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[#35A853]/35 bg-[#E9F0E5] px-4 py-2.5 text-xs text-[#174C32]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Users', value: users.length },
          { label: 'Active Sellers', value: users.filter((u) => u.activeRole === 'seller').length },
          { label: 'Registered Drivers', value: drivers.length },
          { label: 'Waste Listings', value: listings.filter((l) => l.category !== 'produce').length },
          { label: 'Fresh Produce', value: listings.filter((l) => l.category === 'produce').length },
          { label: 'Deliveries', value: deliveries.length },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-[#D8E2D4] rounded-xl p-4">
            <p className="text-xs text-[#20372A]/65">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-[#174C32] tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#E9F0E5] rounded-xl overflow-x-auto w-fit max-w-full">
        {(
          [
            { id: 'analytics', label: 'Analytics' },
            { id: 'drivers', label: `Drivers (${drivers.length})` },
            { id: 'listings', label: `Listings (${listings.length})` },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'reports', label: `Reports (${reports.length})` },
            { id: 'logs', label: 'Logs' },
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

      {loading ? (
        <div className="h-48 rounded-xl border border-[#D8E2D4] bg-white animate-pulse" />
      ) : tab === 'analytics' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#D8E2D4] rounded-2xl p-6">
            <h2 className="text-base font-bold text-[#174C32] mb-4">Listings by Category</h2>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {categoryData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-white border border-[#D8E2D4] rounded-2xl p-6">
            <h2 className="text-base font-bold text-[#174C32] mb-4">Listings by Tripura District</h2>
            <div className="h-[260px]">
              {districtData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-[#20372A]/60">
                  District chart populates as listings are added.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={districtData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9F0E5" />
                    <XAxis dataKey="district" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#174C32" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      ) : tab === 'drivers' ? (
        <div className="bg-white border border-[#D8E2D4] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E9F0E5] text-xs text-[#20372A]/65">
              <tr>
                <th className="py-3 px-4 font-semibold">Driver</th>
                <th className="py-3 px-4 font-semibold">Vehicle</th>
                <th className="py-3 px-4 font-semibold">District</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9F0E5]">
              {drivers.map((d) => (
                <tr key={d.id}>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#174C32]">{d.fullName}</p>
                    <p className="text-xs text-[#20372A]/65">{d.phone}</p>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {d.vehicleType} &middot; <span className="font-mono">{d.registrationNumber}</span> ({d.capacityKg} kg)
                  </td>
                  <td className="py-3 px-4 text-xs">{d.operatingDistrict}</td>
                  <td className="py-3 px-4 text-xs capitalize font-semibold">{d.verificationStatus}</td>
                  <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void updateDriverVerification(d, 'verified')}
                      className="rounded-md bg-[#174C32] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateDriverVerification(d, 'rejected')}
                      className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 cursor-pointer"
                    >
                      Reject
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'listings' ? (
        <div className="bg-white border border-[#D8E2D4] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E9F0E5] text-xs text-[#20372A]/65">
              <tr>
                <th className="py-3 px-4 font-semibold">Material</th>
                <th className="py-3 px-4 font-semibold">Seller</th>
                <th className="py-3 px-4 font-semibold">District</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9F0E5]">
              {listings.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#174C32]">{l.title}</p>
                    <p className="text-xs text-[#20372A]/65">{categoryBadgeLabel(l.category)}</p>
                  </td>
                  <td className="py-3 px-4 text-xs">{l.sellerName}</td>
                  <td className="py-3 px-4 text-xs">{l.district}</td>
                  <td className="py-3 px-4 text-xs capitalize">{l.status}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => void removeListing(l)}
                      className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'users' ? (
        <div className="bg-white border border-[#D8E2D4] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E9F0E5] text-xs text-[#20372A]/65">
              <tr>
                <th className="py-3 px-4 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">District</th>
                <th className="py-3 px-4 font-semibold">State</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9F0E5]">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#174C32]">{u.fullName}</p>
                    <p className="text-xs text-[#20372A]/65">{u.email || u.phone}</p>
                  </td>
                  <td className="py-3 px-4 text-xs capitalize">{u.activeRole}</td>
                  <td className="py-3 px-4 text-xs">{u.district}</td>
                  <td className="py-3 px-4 text-xs">{u.suspended ? 'Suspended' : 'Active'}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => void toggleUserSuspend(u)}
                      className="rounded-md border border-[#D8E2D4] px-2.5 py-1 text-xs font-semibold cursor-pointer hover:bg-[#E9F0E5]"
                    >
                      {u.suspended ? 'Restore' : 'Suspend'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'reports' ? (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="bg-white border border-[#D8E2D4] rounded-xl p-8 text-center text-xs text-[#20372A]/65">
              No reports submitted.
            </div>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="bg-white border border-[#D8E2D4] rounded-xl p-4 flex flex-wrap justify-between gap-3">
                <div>
                  <p className="text-xs text-[#20372A]/60">
                    {r.targetType} &middot; {r.status} &middot; {formatTimestamp(r.createdAt)}
                  </p>
                  <p className="font-semibold text-[#174C32]">{r.targetTitle || r.targetId}</p>
                  <p className="text-xs text-[#20372A]/80 mt-1">{r.reason}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void updateReportStatus(r, 'resolved')}
                    className="rounded-md bg-[#174C32] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => void updateReportStatus(r, 'dismissed')}
                    className="rounded-md border border-[#D8E2D4] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#D8E2D4] rounded-xl divide-y divide-[#E9F0E5]">
          {logs.length === 0 ? (
            <p className="p-6 text-xs text-[#20372A]/65">No admin activity logged yet.</p>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="p-4 flex justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#174C32]">{log.action}</p>
                  <p className="text-[#20372A]/65">{log.notes || log.targetId}</p>
                </div>
                <span className="text-[#20372A]/55">{formatTimestamp(log.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
