export const DEFAULT_WHATSAPP_NUMBER = '919984807369';

export function formatWhatsappDigits(raw?: string | null): string {
  const digits = (raw || '').replace(/[^\d]/g, '');
  if (!digits) return DEFAULT_WHATSAPP_NUMBER;
  return digits.length === 10 ? `91${digits}` : digits;
}

export function buildWhatsappUrl(
  rawNumber: string | null | undefined,
  message: string
): string {
  return `https://wa.me/${formatWhatsappDigits(rawNumber)}?text=${encodeURIComponent(
    message
  )}`;
}
