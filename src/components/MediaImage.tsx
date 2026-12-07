import { ImageOff, Shield } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';

interface MediaImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export const MediaImage: React.FC<MediaImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-100 via-orange-50 to-zinc-200 dark:from-zinc-900 dark:via-[#1b0b0e] dark:to-zinc-950 p-4 text-center select-none"
        role="img"
        aria-label={alt}
      >
        <Shield className="w-8 h-8 text-orange-600/70 dark:text-orange-500/70 mb-2" />
        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 line-clamp-2 max-w-[180px]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

interface PrivateImageProps {
  orderCode: string;
  alt: string;
  className?: string;
}

export const PrivateImage: React.FC<PrivateImageProps> = ({
  orderCode,
  alt,
  className = 'w-full max-h-80 object-contain rounded-lg bg-zinc-100 dark:bg-zinc-950',
}) => {
  const { apiFetch } = useAuth();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(false);

    (async () => {
      try {
        const res = await apiFetch(`/api/private/screenshots/${encodeURIComponent(orderCode)}`);
        if (!res.ok) {
          throw new Error('Failed to load private screenshot');
        }
        const blob = await res.blob();
        createdUrl = URL.createObjectURL(blob);
        if (active) {
          setObjectUrl(createdUrl);
        }
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [orderCode, apiFetch]);

  if (loading) {
    return (
      <div className="w-full h-48 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
        Loading private payment proof...
      </div>
    );
  }

  if (error || !objectUrl) {
    return (
      <div className="w-full h-48 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/[0.08] flex flex-col items-center justify-center text-xs text-zinc-500 dark:text-zinc-400 gap-2">
        <ImageOff className="w-5 h-5 text-red-500 dark:text-red-400" />
        <span>Unable to load screenshot</span>
      </div>
    );
  }

  return (
    <img
      src={objectUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
    />
  );
};
