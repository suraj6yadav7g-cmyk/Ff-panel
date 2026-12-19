import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileArchive,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { MediaImage, PrivateImage } from '../components/MediaImage';
import { useAuth } from '../context/AuthContext';
import {
  AdminCustomer,
  AdminOrder,
  AdminProduct,
  AdminStats,
  AvailabilityStatus,
  StoreSettings,
  StoredFileItem,
} from '../types/store';

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function readJsonResponse<T = Record<string, any>>(res: Response): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  if (!contentType.includes('application/json')) {
    throw new Error(
      res.status === 404
        ? 'Backend API (/api) not found on this deployment. Publish this full-stack app from AI Studio / Cloud Run (a static Vercel deploy does not run the Express backend or Cloud SQL).'
        : 'Server returned an unexpected non-JSON response. Please check that the backend API is running.'
    );
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Could not parse server response. Please verify the backend API is running.');
  }
}

interface AdminDashboardViewProps {
  onStoreDataChanged: () => void;
  ordersNavTrigger?: number;
}

type AdminTab = 'orders' | 'products' | 'files' | 'customers' | 'settings';

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  onStoreDataChanged,
  ordersNavTrigger = 0,
}) => {
  const { isAdmin, setAdminToken, apiFetch } = useAuth();
  const [authStatus, setAuthStatus] = useState<{
    isEnvConfigured: boolean;
    isClaimed: boolean;
    isCurrentAdmin: boolean;
  } | null>(null);
  const [backendUnavailable, setBackendUnavailable] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [storedFiles, setStoredFiles] = useState<StoredFileItem[]>([]);
  const [settingsForm, setSettingsForm] = useState<Partial<StoreSettings>>({});
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [adminAccount, setAdminAccount] = useState<{
    email: string;
    isEnvConfigured: boolean;
  } | null>(null);
  const [credEmail, setCredEmail] = useState('');
  const [credCurrentPassword, setCredCurrentPassword] = useState('');
  const [credNewPassword, setCredNewPassword] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);
  const [credFeedback, setCredFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [inspectingOrder, setInspectingOrder] = useState<AdminOrder | null>(null);
  const [adminNoteInput, setAdminNoteInput] = useState('');
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<number | null>(null);

  // Product editor modal
  const [editingProduct, setEditingProduct] = useState<Partial<AdminProduct> | null>(null);
  const [featuresText, setFeaturesText] = useState('');
  const [platformsText, setPlatformsText] = useState('');
  const [screenshotsText, setScreenshotsText] = useState('');
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [uploadingApk, setUploadingApk] = useState(false);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  useEffect(() => {
    if (ordersNavTrigger > 0) {
      setActiveTab('orders');
    }
  }, [ordersNavTrigger]);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await apiFetch('/api/admin/auth/status');
      const data = await readJsonResponse(res);
      if (res.ok) {
        setAuthStatus(data as {
          isEnvConfigured: boolean;
          isClaimed: boolean;
          isCurrentAdmin: boolean;
        });
        setBackendUnavailable(null);
      } else {
        setBackendUnavailable(data.error || 'Could not reach admin auth service.');
      }
    } catch (err) {
      setBackendUnavailable(
        err instanceof Error
          ? err.message
          : 'Backend API (/api) is unavailable on this deployment.'
      );
    }
  }, [apiFetch]);

  const refreshFilesOnly = useCallback(async () => {
    try {
      const filesRes = await apiFetch('/api/admin/files');
      if (filesRes.ok) {
        const filesData = await readJsonResponse(filesRes);
        setStoredFiles(filesData.files || []);
      }
    } catch {
      // Ignore file list refresh failure
    }
  }, [apiFetch]);

  const fetchDashboard = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [dashRes, filesRes] = await Promise.all([
        apiFetch('/api/admin/dashboard'),
        apiFetch('/api/admin/files'),
      ]);
      const data = await readJsonResponse(dashRes);
      if (!dashRes.ok) throw new Error(data.error || 'Failed to load admin dashboard.');
      setStats(data.stats);
      setOrders(data.orders || []);
      setProducts(data.products || []);
      setCustomers(data.customers || []);
      if (data.settings) setSettingsForm(data.settings);
      if (data.adminAccount) {
        setAdminAccount(data.adminAccount);
        setCredEmail(data.adminAccount.email || '');
      }

      if (filesRes.ok) {
        const filesData = await readJsonResponse(filesRes);
        setStoredFiles(filesData.files || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin data error.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, apiFetch]);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus, isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      fetchDashboard();
    }
  }, [isAdmin, fetchDashboard]);

  const handleClaimCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const normalizedEmail = emailInput.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setAuthError('Please enter a valid admin email address.');
      return;
    }
    if (passwordInput.length < 6) {
      setAuthError('Admin password must be at least 6 characters.');
      return;
    }
    if (passwordInput !== passwordConfirm) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          password: passwordInput,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Failed to set up admin login.');
      setAdminToken(data.adminToken);
      setEmailInput('');
      setPasswordInput('');
      setPasswordConfirm('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleVerifyCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const normalizedEmail = emailInput.trim().toLowerCase();
    if (!normalizedEmail || !passwordInput) {
      setAuthError('Enter both admin email and password.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          password: passwordInput,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Invalid admin email or password.');
      setAdminToken(data.adminToken);
      setEmailInput('');
      setPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleOrderDecision = async (
    orderId: number,
    status: 'approved' | 'rejected' | 'pending'
  ) => {
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, adminNote: adminNoteInput.trim() || null }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Failed to update order.');
      setInspectingOrder(null);
      setAdminNoteInput('');
      setConfirmDeleteOrderId(null);
      showNotice(
        status === 'pending'
          ? 'Approval revoked and order moved back to pending.'
          : `Order marked as ${status}.`
      );
      await fetchDashboard();
      onStoreDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order update failed.');
    }
  };

  const handleDeleteOrder = async (orderId: number) => {
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/orders/${orderId}`, {
        method: 'DELETE',
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Failed to delete order.');
      setInspectingOrder(null);
      setConfirmDeleteOrderId(null);
      showNotice(`Order ${data.orderCode || ''} removed.`);
      await fetchDashboard();
      onStoreDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete order.');
    }
  };

  const openNewProductModal = () => {
    setEditingProduct({
      name: '',
      category: 'Tournament Panels',
      shortDescription: '',
      fullDescription: '',
      priceInr: 799,
      availability: 'in_stock',
      isFeatured: false,
      isLatest: true,
      thumbnailUrl: '/src/assets/images/panel_tournament_pro_1796636863592.jpg',
      accessUrl: 'https://portal.ffpanelstore.app',
      accessInstructions:
        '1. Open the portal link.\n2. Enter your License Key to activate.',
    });
    setFeaturesText(
      'Automated lobby slot allocation\nLive points table & tie-breaker engine'
    );
    setPlatformsText('Android Mobile Web, Desktop Browser');
    setScreenshotsText('/src/assets/images/panel_tournament_pro_1796636863592.jpg');
  };

  const openEditProductModal = (p: AdminProduct) => {
    setEditingProduct(p);
    setFeaturesText((p.features || []).join('\n'));
    setPlatformsText((p.supportedPlatforms || []).join(', '));
    setScreenshotsText((p.screenshots || []).join('\n'));
  };

  const handleUploadAsset = async (
    file: File,
    onDone: (url: string) => void
  ) => {
    setUploadingAsset(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch('/api/admin/upload-asset', {
        method: 'POST',
        body: fd,
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      onDone(data.url);
      await refreshFilesOnly();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleUploadApk = async (
    file: File,
    onDone?: (apkInfo: { apkFile: string; apkFileName: string; apkFileSize: number }) => void
  ) => {
    setUploadingApk(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch('/api/admin/upload-apk', {
        method: 'POST',
        body: fd,
      });
      const data = await readJsonResponse<{ apkFile: string; apkFileName: string; apkFileSize: number; error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'APK upload failed.');
      if (onDone) {
        onDone(data);
      }
      showNotice(`APK "${data.apkFileName}" uploaded.`);
      await fetchDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'APK upload failed.');
    } finally {
      setUploadingApk(false);
    }
  };

  const handleDeleteStoredFile = async (type: 'apk' | 'public', filename: string) => {
    setError(null);
    try {
      const res = await apiFetch(
        `/api/admin/files/${type}/${encodeURIComponent(filename)}`,
        { method: 'DELETE' }
      );
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Failed to delete file.');
      if (editingProduct) {
        if (type === 'apk' && editingProduct.apkFile === filename) {
          setEditingProduct({
            ...editingProduct,
            apkFile: null,
            apkFileName: null,
            apkFileSize: null,
          });
        }
        if (type === 'public') {
          const url = `/api/uploads/public/${filename}`;
          if (editingProduct.thumbnailUrl === url) {
            setEditingProduct({
              ...editingProduct,
              thumbnailUrl: '/src/assets/images/panel_tournament_pro_1796636863592.jpg',
            });
          }
        }
      }
      showNotice(`Deleted old file "${filename}".`);
      await fetchDashboard();
      onStoreDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete file.');
    }
  };

  const handleDownloadAdminApk = async (filename: string) => {
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/files/apk/${encodeURIComponent(filename)}`);
      if (!res.ok) throw new Error('Failed to download APK.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setError(null);

    const payload = {
      ...editingProduct,
      features: featuresText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      supportedPlatforms: platformsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      screenshots: screenshotsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      const isEdit = Boolean(editingProduct.id);
      const res = await apiFetch(
        isEdit ? `/api/admin/products/${editingProduct.id}` : '/api/admin/products',
        {
          method: isEdit ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Failed to save product.');
      setEditingProduct(null);
      showNotice(isEdit ? 'Panel updated.' : 'New panel published.');
      await fetchDashboard();
      onStoreDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save panel.');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Failed to delete panel.');
      showNotice('Panel deleted.');
      await fetchDashboard();
      onStoreDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleQuickAvailability = async (
    productId: number,
    availability: AvailabilityStatus
  ) => {
    try {
      const res = await apiFetch(`/api/admin/products/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ availability }),
      });
      if (!res.ok) throw new Error('Update failed');
      await fetchDashboard();
      onStoreDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update availability.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSettingsFeedback(null);
    setSavingSettings(true);
    try {
      const res = await apiFetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settingsForm),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Failed to update settings.');
      setSettingsForm(data.settings);
      setSettingsFeedback({
        type: 'success',
        text: 'Store settings, UPI & WhatsApp configuration saved successfully.',
      });
      showNotice('Store payment & WhatsApp settings saved.');
      onStoreDataChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save settings.';
      setSettingsFeedback({ type: 'error', text: msg });
      setError(msg);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredFeedback(null);
    setSavingCreds(true);
    try {
      const res = await apiFetch('/api/admin/auth/credentials', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: credCurrentPassword,
          newEmail: credEmail.trim().toLowerCase(),
          newPassword: credNewPassword.trim() || undefined,
        }),
      });
      const data = await readJsonResponse(res);
      if (!res.ok) throw new Error(data.error || 'Failed to update admin login credentials.');
      if (data.adminToken) {
        setAdminToken(data.adminToken);
      }
      setAdminAccount((prev) =>
        prev ? { ...prev, email: data.adminEmail || credEmail } : prev
      );
      setCredCurrentPassword('');
      setCredNewPassword('');
      setCredFeedback({
        type: 'success',
        text: 'Admin email & password updated. Future logins require the new credentials.',
      });
      showNotice('Admin credentials updated.');
    } catch (err) {
      setCredFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update credentials.',
      });
    } finally {
      setSavingCreds(false);
    }
  };

  // Admin Access Gate — Strictly Email & Password Only
  if (!isAdmin) {
    const needsFirstRunClaim =
      authStatus && !authStatus.isEnvConfigured && !authStatus.isClaimed;

    return (
      <div className="max-w-md mx-auto my-8 p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-6">
        <div className="text-center space-y-2">
          <ShieldCheck className="w-10 h-10 text-orange-600 dark:text-orange-400 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-zinc-900 dark:text-white">
            Admin Panel Login
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {needsFirstRunClaim
              ? 'Configure the dedicated Admin Email and Password to lock Admin Panel access.'
              : 'Sign in strictly with your configured Admin Email and Password to manage orders, APKs, and store settings.'}
          </p>
        </div>

        {(authError || backendUnavailable) && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-xs text-red-800 dark:text-red-200 leading-relaxed">
            {authError || backendUnavailable}
          </div>
        )}

        {needsFirstRunClaim ? (
          <form onSubmit={handleClaimCredentials} className="space-y-3.5">
            <div className="p-3 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-500/30 text-xs text-orange-900 dark:text-orange-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-orange-600 dark:text-orange-400" />
              <span>
                One-time setup: enter your Admin Email and create an Admin Password. Only this email and password will be allowed to unlock the Admin Panel.
              </span>
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter admin email"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.12] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Create Admin Password (min 6 chars)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.12] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="Confirm admin password"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.12] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              <span>{authSubmitting ? 'Saving Credentials...' : 'Set Admin Email & Password'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyCredentials} className="space-y-3.5">
            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter admin email"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.12] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Admin Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.12] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              <span>{authSubmitting ? 'Verifying...' : 'Login to Admin Panel'}</span>
            </button>
          </form>
        )}
      </div>
    );
  }

  const visibleOrders = orders.filter(
    (o) => orderFilter === 'all' || o.status === orderFilter
  );

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-orange-600 dark:text-orange-400">
            Operations & Verification {adminAccount?.email ? `· ${adminAccount.email}` : ''}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            FF Panel Store Admin
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchDashboard}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.1] text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Data</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminToken(null)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/60 dark:hover:bg-red-900/70 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-200 inline-flex items-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Lock Admin</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-500/40 text-sm text-emerald-800 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {/* Sales Dashboard KPIs */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="p-4 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none col-span-2 lg:col-span-1">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Approved Revenue</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-orange-600 dark:text-orange-400">
              ₹{stats.totalRevenueInr.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Pending Review</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400">
              {stats.pendingCount}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Approved Orders</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {stats.approvedCount}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Customers</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white">
              {stats.totalCustomers}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Active Panels</p>
            <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-zinc-900 dark:text-white">
              {stats.totalProducts}
            </p>
          </div>
        </div>
      )}

      {/* Admin Sub-Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'orders', label: 'Orders & Verification' },
            { id: 'products', label: 'Panels & APKs' },
            { id: 'files', label: `Uploaded Files (${storedFiles.length})` },
            { id: 'customers', label: 'Customers' },
            { id: 'settings', label: 'Payment & WhatsApp' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-red-700 to-orange-600 text-white'
                : 'bg-white text-zinc-700 hover:bg-zinc-100 border border-zinc-200 dark:bg-[#121216] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:border-white/[0.08]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setOrderFilter(f)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium capitalize whitespace-nowrap ${
                  orderFilter === f
                    ? 'bg-zinc-900 text-white dark:bg-zinc-800 border border-orange-500/50'
                    : 'bg-white text-zinc-600 hover:bg-zinc-100 border border-zinc-200 dark:bg-zinc-950 dark:text-zinc-400 dark:border-white/[0.06]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {visibleOrders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] text-center text-sm text-zinc-500 dark:text-zinc-400">
              No orders in this queue.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleOrders.map((order) => (
                <div
                  key={order.id}
                  className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="font-mono font-bold text-zinc-900 dark:text-white">
                        {order.orderCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-orange-600 dark:text-orange-400 font-semibold">
                        ₹{order.amountInr.toLocaleString('en-IN')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold capitalize ${
                          order.status === 'approved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : order.status === 'rejected'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>

                    <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                      {order.productNameSnapshot}
                    </h3>

                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {order.customerName} · {order.customerPhone}
                      {order.customerEmail ? ` · ${order.customerEmail}` : ''}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      UTR:{' '}
                      <span className="font-mono text-zinc-800 dark:text-zinc-200">
                        {order.upiReference || 'None'}
                      </span>
                      {' · '}
                      Screenshot:{' '}
                      <span className="text-zinc-800 dark:text-zinc-200">
                        {order.hasScreenshot ? 'Attached' : 'Missing'}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setInspectingOrder(order);
                        setAdminNoteInput(order.adminNote || '');
                      }}
                      className="min-h-[42px] px-3.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.1] text-xs font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                      <span>Inspect & Verify</span>
                    </button>

                    {order.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleOrderDecision(order.id, 'approved')}
                        className="min-h-[42px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                    )}

                    {order.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleOrderDecision(order.id, 'pending')}
                        className="min-h-[42px] px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/70 dark:hover:bg-amber-900 border border-amber-300 dark:border-amber-500/30 text-xs font-semibold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Revoke Approval</span>
                      </button>
                    )}

                    {order.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleOrderDecision(order.id, 'rejected')}
                        className="min-h-[42px] px-3.5 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-900/70 dark:hover:bg-red-800 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-100 inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    )}

                    {confirmDeleteOrderId === order.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteOrder(order.id)}
                          className="min-h-[42px] px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Confirm Remove</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOrderId(null)}
                          className="min-h-[42px] px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 border border-zinc-300 dark:border-white/[0.1] text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOrderId(order.id)}
                        className="min-h-[42px] px-3.5 rounded-xl bg-zinc-100 hover:bg-red-50 dark:bg-zinc-900 dark:hover:bg-red-950/70 border border-zinc-300 dark:border-white/[0.1] hover:border-red-300 dark:hover:border-red-500/30 text-xs font-semibold text-zinc-700 hover:text-red-700 dark:text-zinc-300 dark:hover:text-red-200 inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PRODUCTS */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewProductModal}
              className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 text-xs font-semibold text-white inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Panel</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {products.map((product) => (
              <div
                key={product.id}
                className="p-4 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none flex gap-4 items-start"
              >
                <div className="w-24 h-20 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.06] shrink-0">
                  <MediaImage src={product.thumbnailUrl} alt={product.name} />
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-zinc-900 dark:text-white truncate">
                      {product.name}
                    </h3>
                    <span className="font-mono tabular-nums text-sm font-bold text-orange-600 dark:text-orange-400 shrink-0">
                      ₹{product.priceInr.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                    {product.category}
                    {' · '}
                    <span
                      className={
                        product.apkFile
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-500'
                      }
                    >
                      {product.apkFile
                        ? `APK: ${product.apkFileName || product.apkFile}`
                        : 'Web / Kit Only'}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <select
                      aria-label={`Availability for ${product.name}`}
                      value={product.availability}
                      onChange={(e) =>
                        handleQuickAvailability(
                          product.id,
                          e.target.value as AvailabilityStatus
                        )
                      }
                      className="min-h-[36px] px-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-xs text-zinc-800 dark:text-zinc-200"
                    >
                      <option value="in_stock">In Stock</option>
                      <option value="limited">Limited</option>
                      <option value="out_of_stock">Out of Stock</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => openEditProductModal(product)}
                      className="min-h-[36px] px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-medium text-white inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(product.id)}
                      className="min-h-[36px] px-3 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/70 dark:hover:bg-red-900 border border-red-200 dark:border-red-500/30 text-xs font-medium text-red-700 dark:text-red-200 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: UPLOADED FILES & APKS */}
      {activeTab === 'files' && (
        <div className="space-y-5">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                APK Packages & Thumbnail File Manager
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                Upload new Android APK utility builds or thumbnail images, or delete old files from server storage.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{uploadingApk ? 'Uploading APK...' : 'Upload .apk File'}</span>
                <input
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  className="sr-only"
                  disabled={uploadingApk}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleUploadApk(file);
                      e.target.value = '';
                    }
                  }}
                />
              </label>

              <label className="min-h-[42px] px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-800 dark:border-white/[0.1] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer">
                <ImageIcon className="w-4 h-4 text-orange-400" />
                <span>{uploadingAsset ? 'Uploading...' : 'Upload Thumbnail'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={uploadingAsset}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleUploadAsset(file, () => {
                        showNotice('Thumbnail image uploaded.');
                      });
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          </div>

          {storedFiles.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] text-center text-sm text-zinc-500 dark:text-zinc-400">
              No uploaded APKs or custom image files yet. Upload an .apk file or thumbnail above.
            </div>
          ) : (
            <div className="space-y-3">
              {storedFiles.map((file) => (
                <div
                  key={`${file.type}-${file.filename}`}
                  className="p-4 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] overflow-hidden flex items-center justify-center shrink-0">
                      {file.type === 'public' && file.url ? (
                        <MediaImage src={file.url} alt={file.filename} />
                      ) : (
                        <FileArchive className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-semibold text-orange-600 dark:text-orange-400 uppercase">
                          {file.type === 'apk' ? 'Android APK' : 'Image Asset'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatBytes(file.sizeBytes)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {new Date(file.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="font-mono text-xs sm:text-sm font-semibold text-zinc-900 dark:text-white truncate mt-0.5">
                        {file.filename}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                        {file.linkedProducts.length > 0
                          ? `Linked to: ${file.linkedProducts.map((p) => p.name).join(', ')}`
                          : 'Not linked to any panel (safe to delete)'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {file.type === 'apk' && (
                      <button
                        type="button"
                        onClick={() => handleDownloadAdminApk(file.filename)}
                        className="min-h-[38px] px-3.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.1] text-xs font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteStoredFile(file.type, file.filename)}
                      className="min-h-[38px] px-3.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/70 dark:hover:bg-red-900 border border-red-200 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-200 inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Old File</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CUSTOMERS */}
      {activeTab === 'customers' && (
        <div className="overflow-x-auto rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-500 dark:text-zinc-400">
                <th className="py-3.5 px-4 font-semibold">Customer</th>
                <th className="py-3.5 px-4 font-semibold">Phone / IGN</th>
                <th className="py-3.5 px-4 font-semibold">Orders</th>
                <th className="py-3.5 px-4 font-semibold">Approved Spend</th>
                <th className="py-3.5 px-4 font-semibold text-right">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.06] text-xs">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02]">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {c.displayName || 'User'}
                    </p>
                    <p className="text-zinc-500 dark:text-zinc-400">{c.email}</p>
                  </td>
                  <td className="py-3.5 px-4 text-zinc-700 dark:text-zinc-300">
                    <p>{c.phone || '—'}</p>
                    <p className="text-zinc-500">{c.ign || '—'}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                    {c.orderCount}
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-orange-600 dark:text-orange-400 font-semibold">
                    ₹{c.approvedSpentInr.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: PAYMENT & WHATSAPP SETTINGS */}
      {activeTab === 'settings' && (
        <div className="space-y-6 max-w-3xl">
          <form
            onSubmit={handleSaveSettings}
            className="p-6 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-5"
          >
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              Store Profile, UPI Payment & WhatsApp Configuration
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Store Name
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.storeName || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, storeName: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Seller Name
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.sellerName || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, sellerName: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Seller Title
                </label>
                <input
                  type="text"
                  value={settingsForm.sellerTitle || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, sellerTitle: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  WhatsApp Support Number (e.g. 9984807369 or 919984807369)
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.whatsappNumber || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Support Email (optional)
                </label>
                <input
                  type="email"
                  value={settingsForm.supportEmail || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, supportEmail: e.target.value })
                  }
                  placeholder="Optional support email"
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  UPI ID
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.upiId || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, upiId: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  UPI Merchant Display Name
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.upiMerchantName || ''}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, upiMerchantName: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Seller Bio
              </label>
              <textarea
                rows={3}
                value={settingsForm.sellerBio || ''}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, sellerBio: e.target.value })
                }
                className="w-full p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs text-zinc-600 dark:text-zinc-400">
                  Custom Static QR (optional — dynamic UPI QR is always available)
                </label>
                <div className="flex items-center gap-3">
                  {settingsForm.customQrUrl && (
                    <div className="w-11 h-11 rounded-lg bg-white border border-zinc-200 dark:border-transparent p-0.5 overflow-hidden shrink-0">
                      <MediaImage
                        src={settingsForm.customQrUrl}
                        alt="Custom QR preview"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}
                  <label className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-950 dark:hover:bg-zinc-900 border border-dashed border-zinc-300 dark:border-white/[0.2] flex items-center justify-between cursor-pointer text-xs text-zinc-700 dark:text-zinc-300">
                    <span>
                      {uploadingAsset
                        ? 'Uploading...'
                        : settingsForm.customQrUrl
                        ? 'Replace Custom QR'
                        : 'Upload QR Image'}
                    </span>
                    <Upload className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleUploadAsset(file, (url) =>
                            setSettingsForm((prev) => ({ ...prev, customQrUrl: url }))
                          );
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>
                {settingsForm.customQrUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsForm((prev) => ({ ...prev, customQrUrl: null }))
                    }
                    className="text-xs text-red-600 dark:text-red-400 hover:underline"
                  >
                    Remove custom QR
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-zinc-600 dark:text-zinc-400">
                  Seller Avatar Photo
                </label>
                <div className="flex items-center gap-3">
                  {settingsForm.sellerAvatarUrl && (
                    <div className="w-11 h-11 rounded-lg bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.1] overflow-hidden shrink-0">
                      <MediaImage
                        src={settingsForm.sellerAvatarUrl}
                        alt="Seller avatar preview"
                      />
                    </div>
                  )}
                  <label className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-950 dark:hover:bg-zinc-900 border border-dashed border-zinc-300 dark:border-white/[0.2] flex items-center justify-between cursor-pointer text-xs text-zinc-700 dark:text-zinc-300">
                    <span>{uploadingAsset ? 'Uploading...' : 'Upload Avatar Photo'}</span>
                    <Upload className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleUploadAsset(file, (url) =>
                            setSettingsForm((prev) => ({ ...prev, sellerAvatarUrl: url }))
                          );
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Approved Order Unlock Password (shown to customers ONLY after order approval)
              </label>
              <input
                type="text"
                required
                value={settingsForm.accessPassword || ''}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, accessPassword: e.target.value })
                }
                placeholder="MSTXZALORN"
                className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
              />
            </div>

            {settingsFeedback && (
              <div
                className={`p-3 rounded-xl text-xs border ${
                  settingsFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
                    : 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-500/40 text-red-800 dark:text-red-200'
                }`}
              >
                {settingsFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[46px] px-6 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? 'Saving Settings...' : 'Save Store Settings'}</span>
            </button>
          </form>

          {/* Admin Email & Password Credentials Manager */}
          <form
            onSubmit={handleUpdateCredentials}
            className="p-6 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-4"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                Admin Login Email & Password
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                Only this email and password can unlock the Admin Panel and view all orders.
              </p>
            </div>

            {adminAccount?.isEnvConfigured ? (
              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] text-xs text-zinc-700 dark:text-zinc-300">
                Admin login email (
                <span className="font-mono text-orange-600 dark:text-orange-400">
                  {adminAccount.email}
                </span>
                ) and password are locked via server environment configuration.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                      Admin Login Email
                    </label>
                    <input
                      type="email"
                      required
                      value={credEmail}
                      onChange={(e) => setCredEmail(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                      Current Admin Password
                    </label>
                    <input
                      type="password"
                      required
                      value={credCurrentPassword}
                      onChange={(e) => setCredCurrentPassword(e.target.value)}
                      placeholder="Verify current password"
                      className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                      New Password (leave blank to keep current)
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      value={credNewPassword}
                      onChange={(e) => setCredNewPassword(e.target.value)}
                      placeholder="New password (min 6 chars)"
                      className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                {credFeedback && (
                  <div
                    className={`p-3 rounded-xl text-xs border ${
                      credFeedback.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
                        : 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-500/40 text-red-800 dark:text-red-200'
                    }`}
                  >
                    {credFeedback.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingCreds}
                  className="min-h-[44px] px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-800 dark:border-white/[0.1] disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-2"
                >
                  <KeyRound className="w-4 h-4 text-orange-400" />
                  <span>{savingCreds ? 'Updating...' : 'Update Admin Login'}</span>
                </button>
              </>
            )}
          </form>
        </div>
      )}

      {/* Inspect Order Screenshot Modal */}
      {inspectingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.1] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-orange-600 dark:text-orange-400">
                  {inspectingOrder.orderCode}
                </p>
                <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                  Manual Payment Verification
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingOrder(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] text-xs space-y-1">
              <p className="text-zinc-900 dark:text-zinc-200 font-semibold">
                {inspectingOrder.productNameSnapshot} — ₹
                {inspectingOrder.amountInr.toLocaleString('en-IN')}
              </p>
              <p className="text-zinc-600 dark:text-zinc-400">
                Customer: {inspectingOrder.customerName} ({inspectingOrder.customerPhone})
              </p>
              <p className="text-zinc-600 dark:text-zinc-400">
                UTR Reference:{' '}
                <span className="font-mono text-zinc-900 dark:text-zinc-200">
                  {inspectingOrder.upiReference || 'Not provided'}
                </span>
              </p>
            </div>

            {inspectingOrder.hasScreenshot ? (
              <PrivateImage
                orderCode={inspectingOrder.orderCode}
                alt={`Payment screenshot for ${inspectingOrder.orderCode}`}
              />
            ) : (
              <div className="p-6 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] text-center text-xs text-zinc-500 dark:text-zinc-400">
                Customer has not uploaded a payment screenshot yet.
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Admin Note (optional — visible to customer)
              </label>
              <input
                type="text"
                value={adminNoteInput}
                onChange={(e) => setAdminNoteInput(e.target.value)}
                placeholder="e.g. Verified UTR / Mismatched amount"
                className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleOrderDecision(inspectingOrder.id, 'rejected')}
                className="min-h-[44px] rounded-xl bg-red-600 hover:bg-red-500 dark:bg-red-900/80 dark:hover:bg-red-800 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
              >
                <XCircle className="w-4 h-4" />
                <span>Reject Order</span>
              </button>
              {inspectingOrder.status === 'approved' ? (
                <button
                  type="button"
                  onClick={() => handleOrderDecision(inspectingOrder.id, 'pending')}
                  className="min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-500 dark:bg-amber-900/80 dark:hover:bg-amber-800 text-xs font-semibold text-white dark:text-amber-100 inline-flex items-center justify-center gap-1.5"
                >
                  <Lock className="w-4 h-4" />
                  <span>Revoke Approval</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOrderDecision(inspectingOrder.id, 'approved')}
                  className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve & Unlock</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleDeleteOrder(inspectingOrder.id)}
              className="w-full min-h-[42px] rounded-xl bg-red-50 hover:bg-red-100 dark:bg-zinc-900 dark:hover:bg-red-950/70 border border-red-200 dark:border-white/[0.1] hover:border-red-300 dark:hover:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 inline-flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Order Permanently</span>
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.1] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                {editingProduct.id ? 'Edit Panel' : 'Create New Panel'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Panel Name
                </label>
                <input
                  type="text"
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Category
                </label>
                <select
                  value={editingProduct.category || 'Tournament Panels'}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, category: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100"
                >
                  <option value="Tournament Panels">Tournament Panels</option>
                  <option value="Guild Tools">Guild Tools</option>
                  <option value="Player Analytics">Player Analytics</option>
                  <option value="Esports Services">Esports Services</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Price (INR · 0 = Free)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={editingProduct.priceInr ?? 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      priceInr: Number(e.target.value),
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm font-mono text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Availability
                </label>
                <select
                  value={editingProduct.availability || 'in_stock'}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      availability: e.target.value as AvailabilityStatus,
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100"
                >
                  <option value="in_stock">In Stock</option>
                  <option value="limited">Limited Slots</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>
              </div>

              <div className="flex items-center gap-4 pt-5">
                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isFeatured)}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        isFeatured: e.target.checked,
                      })
                    }
                  />
                  <span>Featured</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isLatest)}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        isLatest: e.target.checked,
                      })
                    }
                  />
                  <span>Latest Release</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Short Description
              </label>
              <input
                type="text"
                required
                value={editingProduct.shortDescription || ''}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    shortDescription: e.target.value,
                  })
                }
                className="w-full min-h-[42px] px-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                Full Description
              </label>
              <textarea
                rows={3}
                value={editingProduct.fullDescription || ''}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    fullDescription: e.target.value,
                  })
                }
                className="w-full p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>

            {/* Thumbnail Preview + Upload + Screenshot Manager */}
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Thumbnail & Preview Screenshots
                </p>
                {editingProduct.thumbnailUrl?.startsWith('/api/uploads/public/') && (
                  <button
                    type="button"
                    onClick={() =>
                      handleDeleteStoredFile(
                        'public',
                        editingProduct.thumbnailUrl!.split('/').pop()!
                      )
                    }
                    className="text-xs text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Old Thumbnail</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                <div className="w-28 h-20 rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.1] shrink-0">
                  <MediaImage
                    src={editingProduct.thumbnailUrl}
                    alt="Thumbnail preview"
                  />
                </div>

                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                  <label className="min-h-[42px] px-3 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-dashed border-zinc-300 dark:border-white/[0.2] flex items-center justify-between cursor-pointer text-xs text-zinc-800 dark:text-zinc-200">
                    <span className="truncate">
                      {uploadingAsset ? 'Uploading...' : 'Upload Thumbnail'}
                    </span>
                    <Upload className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleUploadAsset(file, (url) => {
                            setEditingProduct({
                              ...editingProduct,
                              thumbnailUrl: url,
                            });
                            setScreenshotsText((prev) =>
                              prev ? `${url}\n${prev}` : url
                            );
                          });
                        }
                      }}
                    />
                  </label>

                  <label className="min-h-[42px] px-3 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-dashed border-zinc-300 dark:border-white/[0.2] flex items-center justify-between cursor-pointer text-xs text-zinc-800 dark:text-zinc-200">
                    <span className="truncate">
                      {uploadingAsset ? 'Uploading...' : 'Add Screenshot'}
                    </span>
                    <Upload className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleUploadAsset(file, (url) => {
                            setScreenshotsText((prev) =>
                              prev ? `${prev}\n${url}` : url
                            );
                          });
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Android APK Utility Package Upload / Replace / Delete */}
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-orange-300 dark:border-orange-500/25 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-orange-600 dark:text-orange-400">
                  <Smartphone className="w-4 h-4" />
                  <span>Android APK Package (.apk — Unlocked after Approval)</span>
                </div>
                {editingProduct.apkFile && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProduct({
                        ...editingProduct,
                        apkFile: null,
                        apkFileName: null,
                        apkFileSize: null,
                      })
                    }
                    className="text-xs text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Unlink APK</span>
                  </button>
                )}
              </div>

              {editingProduct.apkFile ? (
                <div className="p-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono text-zinc-900 dark:text-zinc-100 font-semibold truncate">
                      {editingProduct.apkFileName || editingProduct.apkFile}
                    </p>
                    <p className="text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                      Size: {formatBytes(editingProduct.apkFileSize)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadAdminApk(editingProduct.apkFile!)}
                      className="px-2.5 py-1.5 rounded bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Test</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteStoredFile('apk', editingProduct.apkFile!)
                      }
                      className="px-2.5 py-1.5 rounded bg-red-50 hover:bg-red-100 dark:bg-red-950 dark:hover:bg-red-900 text-red-700 dark:text-red-200 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete File</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  No APK attached yet. Upload a legitimate utility .apk below or choose a previously uploaded APK.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="min-h-[42px] px-3 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-dashed border-orange-400 dark:border-orange-500/40 flex items-center justify-between cursor-pointer text-xs text-zinc-900 dark:text-zinc-100">
                  <span className="truncate">
                    {uploadingApk
                      ? 'Uploading .apk...'
                      : editingProduct.apkFile
                      ? 'Upload Replacement .apk'
                      : 'Upload .apk File'}
                  </span>
                  <Upload className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
                  <input
                    type="file"
                    accept=".apk,application/vnd.android.package-archive"
                    className="sr-only"
                    disabled={uploadingApk}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleUploadApk(file, (info) => {
                          setEditingProduct((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  apkFile: info.apkFile,
                                  apkFileName: info.apkFileName,
                                  apkFileSize: info.apkFileSize,
                                }
                              : prev
                          );
                        });
                        e.target.value = '';
                      }
                    }}
                  />
                </label>

                <select
                  aria-label="Select existing APK"
                  value={editingProduct.apkFile || ''}
                  onChange={(e) => {
                    const selectedName = e.target.value;
                    if (!selectedName) {
                      setEditingProduct({
                        ...editingProduct,
                        apkFile: null,
                        apkFileName: null,
                        apkFileSize: null,
                      });
                      return;
                    }
                    const found = storedFiles.find(
                      (f) => f.type === 'apk' && f.filename === selectedName
                    );
                    setEditingProduct({
                      ...editingProduct,
                      apkFile: selectedName,
                      apkFileName: selectedName,
                      apkFileSize: found?.sizeBytes ?? null,
                    });
                  }}
                  className="min-h-[42px] px-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-white/[0.1] text-xs text-zinc-800 dark:text-zinc-200"
                >
                  <option value="">-- Or select uploaded APK --</option>
                  {storedFiles
                    .filter((f) => f.type === 'apk')
                    .map((f) => (
                      <option key={f.filename} value={f.filename}>
                        {f.filename} ({formatBytes(f.sizeBytes)})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Features (one per line)
                </label>
                <textarea
                  rows={3}
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Supported Platforms (comma-separated)
                </label>
                <textarea
                  rows={3}
                  value={platformsText}
                  onChange={(e) => setPlatformsText(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.1] text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] space-y-3">
              <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                Private Delivery Config (Unlocked ONLY after order approval)
              </p>
              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Private Portal Access URL
                </label>
                <input
                  type="url"
                  required
                  value={editingProduct.accessUrl || ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      accessUrl: e.target.value,
                    })
                  }
                  className="w-full min-h-[40px] px-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-white/[0.1] text-xs font-mono text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                  Access & Onboarding Instructions
                </label>
                <textarea
                  rows={3}
                  required
                  value={editingProduct.accessInstructions || ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      accessInstructions: e.target.value,
                    })
                  }
                  className="w-full p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-white/[0.1] text-xs text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="min-h-[44px] px-4 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 text-xs font-semibold text-white"
              >
                Save Panel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
