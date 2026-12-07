import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { CustomerOrder, PublicProduct, StoreSettings } from '../types/store';
import { buildWhatsappUrl } from '../lib/whatsapp';
import { MediaImage } from './MediaImage';

interface CheckoutModalProps {
  product: PublicProduct | null;
  settings: StoreSettings | null;
  existingOrder?: CustomerOrder | null;
  onClose: () => void;
  onOrderUpdated: (order: CustomerOrder) => void;
  onGoToOrders: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  product,
  settings,
  existingOrder = null,
  onClose,
  onOrderUpdated,
  onGoToOrders,
}) => {
  const { firebaseUser, dbUser, signInWithGoogle, apiFetch, refreshAccount } = useAuth();
  const [customerName, setCustomerName] = useState(
    dbUser?.displayName || firebaseUser?.displayName || ''
  );
  const [customerPhone, setCustomerPhone] = useState(dbUser?.phone || '');
  const [customerEmail, setCustomerEmail] = useState('');
  const [order, setOrder] = useState<CustomerOrder | null>(existingOrder);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [useCustomQr, setUseCustomQr] = useState(false);

  const [upiReference, setUpiReference] = useState(existingOrder?.upiReference || '');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [copiedField, setCopiedField] = useState<'order' | 'upi' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [proofSaved, setProofSaved] = useState(Boolean(existingOrder?.hasScreenshot));

  useEffect(() => {
    setOrder(existingOrder);
    setUpiReference(existingOrder?.upiReference || '');
    setProofSaved(Boolean(existingOrder?.hasScreenshot));
  }, [existingOrder]);

  useEffect(() => {
    if (dbUser) {
      setCustomerName((prev) => prev || dbUser.displayName || '');
      setCustomerPhone((prev) => prev || dbUser.phone || '');
    }
  }, [dbUser]);

  const activeAmount = order?.amountInr ?? product?.priceInr ?? 0;
  const activeProductName = order?.productName ?? product?.name ?? '';
  const activeUpiId = settings?.upiId || '9984807369@ybl';

  useEffect(() => {
    if (!order || !activeUpiId) return;
    const upiUri = `upi://pay?pa=${encodeURIComponent(
      activeUpiId
    )}&pn=${encodeURIComponent(settings?.upiMerchantName || 'FF Panel Store')}&am=${activeAmount}&tn=${encodeURIComponent(
      `FFPanelStore ${order.orderCode}`
    )}&cu=INR`;

    QRCode.toDataURL(upiUri, {
      width: 280,
      margin: 2,
      color: {
        dark: '#09090B',
        light: '#FFFFFF',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(null));
  }, [order, activeUpiId, settings?.upiMerchantName, activeAmount]);

  const whatsappUrl = useMemo(() => {
    if (!order) return '#';
    const message = [
      `Hello ${settings?.storeName || 'FF Panel Store'} Team,`,
      `I have placed an order and completed UPI payment:`,
      `Order ID: ${order.orderCode}`,
      `Panel: ${activeProductName}`,
      `Amount: INR ${activeAmount}`,
      `Name: ${order.customerName}`,
      `WhatsApp: ${order.customerPhone}`,
      upiReference ? `UPI Ref / UTR: ${upiReference}` : '',
      `Please verify my payment screenshot and unlock panel access.`,
    ]
      .filter(Boolean)
      .join('\n');

    return buildWhatsappUrl(settings?.whatsappNumber, message);
  }, [order, settings, activeProductName, activeAmount, upiReference]);

  if (!product && !order) return null;

  const copyValue = async (value: string, field: 'order' | 'upi') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setError(null);
    setSubmittingOrder(true);

    try {
      const res = await apiFetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          customerName,
          customerPhone,
          customerEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not create order.');
      }
      setOrder(data.order);
      onOrderUpdated(data.order);
      await refreshAccount();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order creation failed.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setError(null);
    setUploadingProof(true);

    try {
      const formData = new FormData();
      if (upiReference.trim()) {
        formData.append('upiReference', upiReference.trim());
      }
      if (screenshotFile) {
        formData.append('screenshot', screenshotFile);
      }

      const res = await apiFetch(
        `/api/orders/${encodeURIComponent(order.orderCode)}/screenshot`,
        {
          method: 'POST',
          body: formData,
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload payment proof.');
      }
      setOrder(data.order);
      setProofSaved(true);
      onOrderUpdated(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleMarkWhatsapp = async () => {
    if (!order) return;
    try {
      await apiFetch(
        `/api/orders/${encodeURIComponent(order.orderCode)}/whatsapp-confirm`,
        { method: 'POST' }
      );
    } catch {
      // Non-blocking audit log
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 dark:bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Panel Purchase Checkout"
    >
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.1] rounded-t-2xl sm:rounded-2xl shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white/95 dark:bg-[#121216]/95 backdrop-blur-md border-b border-zinc-200 dark:border-white/[0.08]">
          <div>
            <p className="text-xs font-medium text-orange-600 dark:text-orange-400">
              {order ? `Order ${order.orderCode}` : 'Step 1 of 2 · Order Setup'}
            </p>
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100 line-clamp-1">
              {activeProductName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-sm text-red-800 dark:text-red-200">
              {error}
            </div>
          )}

          {!firebaseUser ? (
            <div className="p-6 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] text-center space-y-4">
              <ShieldCheck className="w-10 h-10 text-orange-600 dark:text-orange-400 mx-auto" />
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  Sign in to generate your Order ID
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-sm mx-auto">
                  Your purchased panel access, license key, and private setup files are tied securely to your verified account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 text-sm font-semibold text-white transition-all"
              >
                Continue with Google
              </button>
            </div>
          ) : !order ? (
            <form onSubmit={handleCreateOrder} className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08]">
                <span className="text-sm text-zinc-600 dark:text-zinc-400">
                  Total Payable Amount
                </span>
                <span className="font-mono tabular-nums text-xl font-bold text-orange-600 dark:text-orange-400">
                  ₹{activeAmount.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full min-h-[44px] px-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.12] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    WhatsApp Number (for order updates & verification)
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full min-h-[44px] px-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.12] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Delivery Email (optional)
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Enter email (optional)"
                    className="w-full min-h-[44px] px-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-white/[0.12] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingOrder}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 disabled:opacity-50 text-sm font-semibold text-white transition-all"
              >
                {submittingOrder
                  ? 'Generating Order ID...'
                  : 'Generate Order ID & Show UPI QR'}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Order ID + Pending Notice */}
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Unique Order ID</p>
                    <p className="font-mono tabular-nums text-lg font-bold text-zinc-900 dark:text-white">
                      {order.orderCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue(order.orderCode, 'order')}
                    className="min-h-[40px] px-3 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-white/[0.1] text-xs font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5"
                  >
                    {copiedField === 'order' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy ID</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-zinc-200 dark:border-white/[0.06] text-xs">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Status:{' '}
                    <strong className="text-orange-600 dark:text-orange-400 uppercase">
                      {order.status}
                    </strong>
                  </span>
                  <span className="font-mono tabular-nums text-base font-bold text-orange-600 dark:text-orange-400">
                    ₹{activeAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* UPI Payment QR & Details */}
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-center">
                <div className="mx-auto w-[180px] h-[180px] rounded-xl bg-white border border-zinc-200 dark:border-transparent p-2 flex items-center justify-center overflow-hidden">
                  {useCustomQr && settings?.customQrUrl ? (
                    <MediaImage
                      src={settings.customQrUrl}
                      alt="Merchant UPI QR Code"
                      className="w-full h-full object-contain"
                    />
                  ) : qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`UPI QR code for ₹${activeAmount}`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <QrCode className="w-16 h-16 text-zinc-900" />
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">Pay via any UPI App</p>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {settings?.upiMerchantName || 'FF Panel Store'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-white/[0.08]">
                    <span className="font-mono text-xs text-zinc-800 dark:text-zinc-200 truncate">
                      {activeUpiId}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyValue(activeUpiId, 'upi')}
                      className="shrink-0 px-2.5 py-1.5 rounded bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-100 inline-flex items-center gap-1"
                    >
                      {copiedField === 'upi' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedField === 'upi' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  {settings?.customQrUrl && (
                    <button
                      type="button"
                      onClick={() => setUseCustomQr((v) => !v)}
                      className="text-xs text-orange-600 hover:text-orange-700 dark:text-orange-400 dark:hover:text-orange-300 underline"
                    >
                      {useCustomQr ? 'Use Order-Specific QR' : 'Use Store Static QR'}
                    </button>
                  )}

                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Scan with GPay, PhonePe, or Paytm. Your order remains{' '}
                    <span className="text-zinc-900 dark:text-zinc-200 font-medium">Pending</span> until manually verified by an admin.
                  </p>
                </div>
              </div>

              {/* Payment Screenshot & UTR Upload */}
              <form
                onSubmit={handleUploadProof}
                className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Submit Payment Verification Proof
                  </h3>
                  {proofSaved && (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Submitted
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                    UTR / UPI Transaction ID (optional if screenshot attached)
                  </label>
                  <input
                    type="text"
                    value={upiReference}
                    onChange={(e) => setUpiReference(e.target.value)}
                    placeholder="e.g. 432819048219"
                    className="w-full min-h-[42px] px-3 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-white/[0.1] text-sm font-mono text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                    Payment Screenshot (PNG, JPG, WEBP · Max 5MB)
                  </label>
                  <label className="min-h-[52px] px-3.5 py-2.5 rounded-lg border border-dashed border-zinc-300 dark:border-white/[0.2] bg-white hover:bg-zinc-100 dark:bg-zinc-900/70 dark:hover:bg-zinc-900 cursor-pointer flex items-center justify-between gap-3">
                    <span className="text-xs text-zinc-700 dark:text-zinc-300 truncate">
                      {screenshotFile
                        ? screenshotFile.name
                        : proofSaved
                        ? 'Upload replacement screenshot'
                        : 'Select payment screenshot from device'}
                    </span>
                    <Upload className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={uploadingProof}
                  className="w-full min-h-[44px] rounded-lg bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-white/[0.1] text-xs font-semibold text-zinc-900 dark:text-white transition-colors"
                >
                  {uploadingProof ? 'Uploading Securely...' : 'Submit Screenshot & UTR'}
                </button>
              </form>

              {/* WhatsApp Prefilled Confirmation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleMarkWhatsapp}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send Proof on WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToOrders();
                  }}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-700 to-orange-600 hover:from-red-600 hover:to-orange-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-all"
                >
                  <span>My Panel Access</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
