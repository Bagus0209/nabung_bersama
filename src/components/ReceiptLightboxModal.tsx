import React, { useEffect } from 'react';
import { IconClose } from './Icons';

interface ReceiptLightboxModalProps {
  imageUrl: string | null;
  caption?: string;
  onClose: () => void;
}

export function ReceiptLightboxModal({
  imageUrl,
  caption,
  onClose
}: ReceiptLightboxModalProps): React.ReactElement | null {
  useEffect(() => {
    if (!imageUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [imageUrl, onClose]);

  if (!imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau foto bukti transfer"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] rounded-2xl bg-white p-3 shadow-2xl border border-[#E5E7EB]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#E5E7EB]">
          <p className="text-xs font-bold text-[#111827] truncate">
            {caption || 'Lampiran Bukti Transfer'}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau bukti"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#E5E7EB] text-[#111827] hover:bg-[#F3F4F6]"
          >
            <IconClose />
          </button>
        </div>
        <div className="max-h-[70dvh] overflow-auto rounded-xl bg-[#FAF9F6] flex items-center justify-center">
          <img
            src={imageUrl}
            alt={caption || 'Foto bukti transfer'}
            className="max-h-[68dvh] w-auto object-contain rounded-lg"
          />
        </div>
        {imageUrl.startsWith('https://') && (
          <a
            href={imageUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#1B4332] px-4 py-2 text-xs font-bold text-white"
          >
            Buka Gambar Asli di Google Drive
          </a>
        )}
      </div>
    </div>
  );
}
