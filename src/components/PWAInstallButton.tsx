import { useState } from 'react';
import { Download, X } from 'lucide-react';
import type { UIStrings } from '../../shared/uiStrings.ts';
import { usePWAInstall } from '../lib/pwa.ts';

interface PWAInstallButtonProps {
  strings: UIStrings;
}

export function PWAInstallButton({ strings }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label={strings.installApp}
        className="min-h-[44px] px-3 rounded-lg border border-[#1D3A36] bg-[#1D3A36] text-[#FFFEFA] hover:bg-[#162d2a] inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">{strings.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label={strings.installApp}
          className="min-h-[44px] px-3 rounded-lg border border-[#CFD7CE] bg-[#FFFEFA] text-[#1D3A36] hover:border-[#1D3A36] inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">{strings.installApp}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 no-print"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#FFFEFA] border border-[#CFD7CE] p-6 space-y-4 text-[#1D3A36]">
              <div className="flex items-center justify-between gap-2">
                <h3 id="ios-install-title" className="text-lg font-bold">
                  {strings.installIosTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={strings.close}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#CFD7CE] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-base text-[#425B57] leading-relaxed">
                {strings.installIosInstructions}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[48px] rounded-lg bg-[#1D3A36] text-[#FFFEFA] font-bold text-base cursor-pointer"
              >
                {strings.close}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
