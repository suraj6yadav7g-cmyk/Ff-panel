import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  Lock,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  Smartphone,
  Upload,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PrivateImage } from '../components/MediaImage';
import { useAuth } from '../context/AuthContext';
import { buildWhatsappUrl } from '../lib/whatsapp';
import { CustomerOrder, OrderStatus, StoreSettings } from '../types/store';

interface CustomerDashboardViewProps {
  settings: StoreSettings | null;
  onBrowseStore: () => void;
  onResumeCheckout: (order: CustomerOrder) => void;
}

export const CustomerDashboardView: React.FC<CustomerDashboardViewProps> = ({
  settings,
  onBrowseStore,
  onResumeCheckout,
}) => {
  const { firebaseUser, dbUser, signInWithGoogle, apiFetch, refreshAccount } = useAuth();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [expandedScreenshot, setExpandedScreenshot] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloadingCode, setDownloadingCode] = useState<string | null>(null);
  const [downloadingApkCode, setDownloadingApkCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Profile edit state
  const [displayName, setDisplayName] = useState(dbUser?.displayName || '');
  const [phone, setPhone] = useState(dbUser?.phone || '');
  const [ign, setIgn] = useState(dbUser?.ign || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (dbUser) {
      setDisplayName(dbUser.displayName || '');
      setPhone(dbUser.phone || '');
      setIgn(dbUser.ign || '');
    }
  }, [dbUser]);

  const fetchOrders = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/orders/mine');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load orders.');
      setOrders(data.orders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, apiFetch]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    const rank: Record<OrderStatus, number> = {
      approved: 0,
      pending: 1,
      rejected: 2,
    };
    const base =
      statusFilter === 'all'
        ? orders
        : orders.filter((o) => o.status === statusFilter);
    return [...base].sort((a, b) => rank[a.status] - rank[b.status]);
  }, [orders, statusFilter]);

  const approvedCount = orders.filter((o) => o.status === 'approved').length;
  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSaved(false);
    try {
      const res = await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, phone, ign }),
      });
      if (!res.ok) throw new Error('Failed to save profile.');
      await refreshAccount();
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDownloadPackage = async (orderCode: string) => {
    setDownloadingCode(orderCode);
    setError(null);
    try {
      const res = await apiFetch(
        `/api/private/deliverables/${encodeURIComponent(orderCode)}`
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Access denied.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${orderCode}-panel-access-kit.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download access package.');
    } finally {
      setDownloadingCode(null);
    }
  };

  const handleDownloadApk = async (orderCode: string, apkFileName?: string | null) => {
    setDownloadingApkCode(orderCode);
    setError(null);
    try {
      const res = await apiFetch(`/api/private/apk/${encodeURIComponent(orderCode)}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'APK download denied.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = apkFileName || `${orderCode}-utility.apk`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download APK package.');
    } finally {
      setDownloadingApkCode(null);
    }
  };

  const handleCopyKey = async (key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const supportWhatsappUrl = buildWhatsappUrl(
    settings?.whatsappNumber,
    `Hello ${settings?.storeName || 'FF Panel Store'} Support, I need help with my account (${
      dbUser?.email || ''
    }).`
  );

  if (!firebaseUser) {
    return (
      <div className="max-w-lg mx-auto my-8 p-8 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none text-center space-y-4">
        <PackageCheck className="w-11 h-11 text-orange-600 dark:text-orange-400 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
          Customer Dashboard
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Sign in with your Google account to view your orders, track manual UPI verification status, and access approved panel downloads.
        </p>
        <button
          type="button"
          onClick={() => signInWithGoogle()}
          className="min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 text-sm font-semibold text-white transition-all"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-orange-600 dark:text-orange-400">
            Customer Account
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            My Orders & Panel Access
          </h1>
        </div>
        <button
          type="button"
          onClick={fetchOrders}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.1] text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Status</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Total Orders</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white">
            {orders.length}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Unlocked Panels</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {approvedCount}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Pending Review</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-orange-600 dark:text-orange-400">
            {pendingCount}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none flex flex-col justify-between">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Need Verification Help?</p>
          <a
            href={supportWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 inline-flex items-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp Support</span>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Orders Column */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === tab
                    ? 'bg-orange-600 text-white'
                    : 'bg-white text-zinc-700 hover:bg-zinc-100 border border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:border-white/[0.06]'
                }`}
              >
                {tab === 'all' ? 'All Orders' : tab}
              </button>
            ))}
          </div>

          {loading && orders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] text-center text-sm text-zinc-500 dark:text-zinc-400">
              Loading your orders...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] text-center space-y-3">
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
                No orders found under this filter.
              </p>
              <button
                type="button"
                onClick={onBrowseStore}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 text-xs font-semibold text-white"
              >
                Browse Panels
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => {
                const isApproved = order.status === 'approved';
                const isRejected = order.status === 'rejected';
                return (
                  <div
                    key={order.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-white/[0.06]">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                          <span className="font-mono text-zinc-800 dark:text-zinc-200 font-semibold">
                            {order.orderCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {new Date(order.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white mt-0.5">
                          {order.productName}
                        </h3>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <span className="font-mono tabular-nums text-base font-bold text-orange-600 dark:text-orange-400">
                          ₹{order.amountInr.toLocaleString('en-IN')}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            isApproved
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isRejected
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-orange-600 dark:text-orange-400'
                          }`}
                        >
                          {isApproved ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : isRejected ? (
                            <XCircle className="w-4 h-4" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                          <span className="capitalize">{order.status}</span>
                        </span>
                      </div>
                    </div>

                    {/* Payment Proof Metadata */}
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                      <div className="space-x-2">
                        <span>
                          UTR:{' '}
                          <strong className="font-mono text-zinc-800 dark:text-zinc-200">
                            {order.upiReference || 'Not entered'}
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Screenshot:{' '}
                          <strong className="text-zinc-800 dark:text-zinc-200">
                            {order.hasScreenshot ? 'Uploaded' : 'Not uploaded'}
                          </strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {order.hasScreenshot && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedScreenshot(
                                expandedScreenshot === order.orderCode
                                  ? null
                                  : order.orderCode
                              )
                            }
                            className="min-h-[36px] px-3 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.08] text-xs font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>
                              {expandedScreenshot === order.orderCode
                                ? 'Hide Proof'
                                : 'View Proof'}
                            </span>
                          </button>
                        )}

                        {order.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => onResumeCheckout(order)}
                            className="min-h-[36px] px-3 rounded-lg bg-orange-50 hover:bg-orange-100 dark:bg-orange-600/20 dark:hover:bg-orange-600/30 border border-orange-300 dark:border-orange-500/40 text-xs font-semibold text-orange-700 dark:text-orange-300 inline-flex items-center gap-1.5"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Submit / Update Proof</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {expandedScreenshot === order.orderCode && order.hasScreenshot && (
                      <div className="pt-2">
                        <PrivateImage
                          orderCode={order.orderCode}
                          alt={`Payment screenshot for ${order.orderCode}`}
                        />
                      </div>
                    )}

                    {order.adminNote && (
                      <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-700 dark:text-zinc-300">
                        <span className="text-zinc-500 dark:text-zinc-400">Admin Note: </span>
                        {order.adminNote}
                      </div>
                    )}

                    {/* Approved Panel Access Section */}
                    {isApproved ? (
                      <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-zinc-950 border border-emerald-300 dark:border-emerald-500/30 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <KeyRound className="w-4 h-4" />
                            <span>Purchased Panel Access Unlocked</span>
                          </div>
                          {order.licenseKey && (
                            <button
                              type="button"
                              onClick={() => handleCopyKey(order.licenseKey!)}
                              className="px-2.5 py-1 rounded bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.1] text-xs font-mono text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5"
                            >
                              <span>{order.licenseKey}</span>
                              {copiedKey === order.licenseKey ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>

                        {order.accessPassword && (
                          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-emerald-100/70 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-500/30">
                            <div>
                              <p className="text-[11px] uppercase tracking-wider text-emerald-800 dark:text-emerald-300 font-semibold">
                                Panel Access Password
                              </p>
                              <p className="font-mono text-sm font-bold text-zinc-950 dark:text-white mt-0.5 select-all">
                                {order.accessPassword}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyKey(order.accessPassword!)}
                              className="min-h-[36px] px-3 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-emerald-300 dark:border-white/[0.1] text-xs font-semibold text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5"
                            >
                              {copiedKey === order.accessPassword ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy Password</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}

                        {order.accessInstructions && (
                          <div className="text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-line leading-relaxed bg-white dark:bg-zinc-900/70 p-3 rounded-lg border border-zinc-200 dark:border-white/[0.06]">
                            {order.accessInstructions}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2.5 pt-1">
                          {order.accessUrl && (
                            <a
                              href={order.accessUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[42px] px-4 py-2 rounded-lg bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                            >
                              <span>Open Panel Portal</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}

                          {order.hasApk && (
                            <button
                              type="button"
                              disabled={downloadingApkCode === order.orderCode}
                              onClick={() =>
                                handleDownloadApk(order.orderCode, order.apkFileName)
                              }
                              className="min-h-[42px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                            >
                              <Smartphone className="w-3.5 h-3.5" />
                              <span>
                                {downloadingApkCode === order.orderCode
                                  ? 'Downloading APK...'
                                  : `Download APK${
                                      order.apkFileSize
                                        ? ` (${(order.apkFileSize / (1024 * 1024)).toFixed(1)} MB)`
                                        : ''
                                    }`}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={downloadingCode === order.orderCode}
                            onClick={() => handleDownloadPackage(order.orderCode)}
                            className="min-h-[42px] px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-800 dark:border-white/[0.1] text-xs font-semibold text-white inline-flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              {downloadingCode === order.orderCode
                                ? 'Preparing Kit...'
                                : 'Download Setup Kit'}
                            </span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-white/[0.06] flex items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                        <Lock className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0" />
                        <span>
                          {isRejected
                            ? 'This order was rejected. Please contact WhatsApp support with a valid receipt.'
                            : 'Access instructions & setup files will unlock automatically once an admin manually approves your payment.'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Profile & Support Column */}
        <div className="lg:col-span-4 space-y-5">
          <form
            onSubmit={handleSaveProfile}
            className="p-5 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <UserIcon className="w-4 h-4 text-orange-600 dark:text-orange-400" />
              <h2 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                Player & Contact Profile
              </h2>
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Email
              </label>
              <input
                type="text"
                disabled
                value={dbUser?.email || ''}
                className="w-full min-h-[40px] px-3 rounded-lg bg-zinc-100 dark:bg-zinc-950/60 border border-zinc-200 dark:border-white/[0.06] text-xs text-zinc-500 dark:text-zinc-400"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                WhatsApp Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Free Fire IGN / Guild Name
              </label>
              <input
                type="text"
                value={ign}
                onChange={(e) => setIgn(e.target.value)}
                placeholder="e.g. TEAM_NOVA_IGL"
                className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full min-h-[44px] rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-800 dark:border-white/[0.1] text-xs font-semibold text-white transition-colors"
            >
              {savingProfile
                ? 'Saving...'
                : profileSaved
                ? 'Profile Updated'
                : 'Save Profile'}
            </button>
          </form>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-3">
            <h2 className="font-display text-base font-bold text-zinc-900 dark:text-white">
              Customer Support
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Need help configuring your bracket panel or checking a UPI verification? Reach our operations desk directly.
            </p>
            <div className="space-y-2">
              <a
                href={supportWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat on WhatsApp</span>
              </a>
              {settings?.supportEmail && (
                <p className="text-xs text-center text-zinc-500 dark:text-zinc-400 pt-1">
                  Email: {settings.supportEmail}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
