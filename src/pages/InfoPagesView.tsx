import { ExternalLink, Mail, MessageCircle, ShieldCheck } from 'lucide-react';
import React from 'react';
import { MediaImage } from '../components/MediaImage';
import { buildWhatsappUrl, formatWhatsappDigits } from '../lib/whatsapp';
import { InfoTab, StoreSettings } from '../types/store';

interface InfoPagesViewProps {
  activeTab: InfoTab;
  onChangeTab: (tab: InfoTab) => void;
  settings: StoreSettings | null;
}

const TABS: { id: InfoTab; label: string }[] = [
  { id: 'about', label: 'About Us' },
  { id: 'contact', label: 'Contact Us' },
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms & Conditions' },
  { id: 'refund', label: 'Refund Policy' },
];

export const InfoPagesView: React.FC<InfoPagesViewProps> = ({
  activeTab,
  onChangeTab,
  settings,
}) => {
  const whatsappUrl = buildWhatsappUrl(
    settings?.whatsappNumber,
    'Hello FF Panel Store Support, I have an inquiry.'
  );

  return (
    <div className="space-y-6 pb-10 max-w-4xl mx-auto">
      <div>
        <p className="text-xs font-medium text-orange-600 dark:text-orange-400">
          Store Documentation & Policies
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
          Information & Legal Center
        </h1>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeTab(t.id)}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === t.id
                ? 'bg-orange-600 text-white'
                : 'bg-white text-zinc-700 hover:bg-zinc-100 border border-zinc-200 dark:bg-[#121216] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:border-white/[0.08]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#121216] border border-zinc-200 dark:border-white/[0.08] shadow-xs dark:shadow-none space-y-5 text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
        {activeTab === 'about' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center pb-5 border-b border-zinc-200 dark:border-white/[0.08]">
              <div className="w-20 h-20 rounded-2xl overflow-hidden border border-orange-500/30 shrink-0">
                <MediaImage
                  src={
                    settings?.sellerAvatarUrl ||
                    '/src/assets/images/seller_avatar_portrait_1796636862841.jpg'
                  }
                  alt={settings?.sellerName || 'Store Director'}
                />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                  {settings?.sellerName || 'Ananya Verma'}
                </h2>
                <p className="text-xs text-orange-600 dark:text-orange-400 font-medium">
                  {settings?.sellerTitle || 'Esports Systems Architect'}
                </p>
                <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                  {settings?.sellerBio}
                </p>
              </div>
            </div>

            <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              Legitimate Competitive Infrastructure Only
            </h3>
            <p>
              FF Panel Store builds software utilities designed exclusively for Free Fire tournament organizers, guild leaders, analysts, and esports broadcasters. Our catalog focuses on bracket scheduling, point-table scoring, squad statistics, and stream presentation overlays.
            </p>
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
              <p className="text-xs text-zinc-700 dark:text-zinc-300">
                Zero Unauthorized Modifications Policy: We strictly prohibit and never sell cheats, aimbots, wallhacks, mod menus, anti-cheat bypasses, or account recovery tools.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'contact' && (
          <div className="space-y-5">
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
              Contact & Manual Verification Desk
            </h2>
            <p>
              Orders are verified manually between 9:00 AM and 11:30 PM IST. For instant assistance with UPI verification, custom tournament packages, or guild onboarding, reach us via WhatsApp or email.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] hover:border-emerald-500/40 flex items-center justify-between transition-colors"
              >
                <div className="flex items-center gap-3">
                  <MessageCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">WhatsApp Support</p>
                    <p className="text-sm font-mono font-semibold text-zinc-900 dark:text-white">
                      +{formatWhatsappDigits(settings?.whatsappNumber)}
                    </p>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-zinc-400" />
              </a>

              {settings?.supportEmail && (
                <a
                  href={`mailto:${settings.supportEmail}`}
                  className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-white/[0.08] hover:border-orange-500/40 flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                    <div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">Support Email</p>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                        {settings.supportEmail}
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-zinc-400" />
                </a>
              )}
            </div>
          </div>
        )}

        {activeTab === 'privacy' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
              Privacy Policy
            </h2>
            <p>
              FF Panel Store collects only the information necessary to authenticate your customer account, issue unique order IDs, verify manual UPI payment screenshots, and deliver licensed utility panels.
            </p>
            <p>
              Payment screenshots and private panel setup packages are stored in access-controlled server directories and are accessible exclusively to you and verified store administrators during order review. We never sell or share your email, WhatsApp number, or transaction proof with third parties.
            </p>
          </div>
        )}

        {activeTab === 'terms' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
              Terms and Conditions
            </h2>
            <p>
              1. All products sold on FF Panel Store are legitimate management dashboards, tournament scheduling tools, analytics interfaces, and stream graphics packs.
            </p>
            <p>
              2. Submitting a payment screenshot or UTR sets an order to Pending. Access credentials and downloadable setup kits are unlocked strictly after manual verification by a store administrator.
            </p>
            <p>
              3. Issued license keys are single-organization licenses and may not be resold or redistributed publicly.
            </p>
          </div>
        )}

        {activeTab === 'refund' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
              Refund Policy
            </h2>
            <p>
              If a UPI payment is deducted twice or cannot be verified against a valid order, a full refund is processed back to your originating UPI handle within 3–5 business days after verification.
            </p>
            <p>
              Once a digital utility license key and private setup package have been unlocked and accessed following admin approval, purchases are final unless a verified technical defect prevents operation on a supported platform.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
