import React, { useMemo, useState } from 'react';
import { getLucideIcon } from '../../../shared/ui/IconMap';
import { cn } from '../../../shared/utils/cn';
import { generateMonogramColor, getInitials } from '../../../shared/utils/url';
import type { SiteIcon } from '../schema';
import {
  getChromiumFaviconUrl,
  getDomainFaviconFallback,
} from '../services/favicon.service';

interface SiteFaviconProps {
  title: string;
  url: string;
  icon: SiteIcon;
  size?: 'sm' | 'md';
}

interface FaviconImageBoxProps {
  title: string;
  url: string;
  primarySrc: string;
  fallbackSrc: string | null;
  monogramBg: string;
  boxClass: string;
  imgClass: string;
}

const FaviconImageBox: React.FC<FaviconImageBoxProps> = ({
  title,
  primarySrc,
  fallbackSrc,
  monogramBg,
  boxClass,
  imgClass,
}) => {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'monogram'>(
    'primary'
  );

  const activeSrc =
    stage === 'primary'
      ? primarySrc
      : stage === 'fallback'
        ? fallbackSrc
        : null;

  if (!activeSrc) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center font-bold text-white shadow-inner select-none',
          boxClass
        )}
        style={{ backgroundColor: monogramBg }}
      >
        {getInitials(title)}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center border border-border bg-surface-subtle overflow-hidden',
        boxClass
      )}
    >
      <img
        src={activeSrc}
        alt=""
        loading="lazy"
        decoding="async"
        className={cn('object-contain', imgClass)}
        onLoad={(e) => {
          if (e.currentTarget.naturalWidth === 0) {
            if (stage === 'primary' && fallbackSrc) {
              setStage('fallback');
            } else {
              setStage('monogram');
            }
          }
        }}
        onError={() => {
          if (stage === 'primary' && fallbackSrc) {
            setStage('fallback');
          } else {
            setStage('monogram');
          }
        }}
      />
    </div>
  );
};

export const SiteFavicon: React.FC<SiteFaviconProps> = ({
  title,
  url,
  icon,
  size = 'md',
}) => {
  const boxClass =
    size === 'sm' ? 'h-7 w-7 rounded-lg text-[11px]' : 'h-9 w-9 rounded-xl text-xs';
  const imgClass = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  const { primarySrc, fallbackSrc } = useMemo(() => {
    if (icon.type === 'url') {
      return { primarySrc: icon.src, fallbackSrc: null };
    }
    if (icon.type === 'auto') {
      const chromium = getChromiumFaviconUrl(url, 64);
      const domainIcon = getDomainFaviconFallback(url);
      if (chromium) {
        return { primarySrc: chromium, fallbackSrc: domainIcon };
      }
      return { primarySrc: domainIcon, fallbackSrc: null };
    }
    return { primarySrc: null, fallbackSrc: null };
  }, [icon, url]);

  // لایه ۱: آیکون Lucide سفارشی
  if (icon.type === 'lucide') {
    const IconComp = getLucideIcon(icon.name);
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center border border-border bg-surface-subtle text-ink-secondary',
          boxClass
        )}
      >
        <IconComp className={imgClass} />
      </div>
    );
  }

  // لایه ۳ یا انتخاب صریح Monogram
  const monogramBg =
    icon.type === 'monogram' && icon.bgColor
      ? icon.bgColor
      : generateMonogramColor(title || url);

  if (icon.type === 'monogram' || !primarySrc) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center font-bold text-white shadow-inner select-none',
          boxClass
        )}
        style={{ backgroundColor: monogramBg }}
      >
        {getInitials(title)}
      </div>
    );
  }

  const resetKey = `${url}|${primarySrc}`;

  return (
    <FaviconImageBox
      key={resetKey}
      title={title}
      url={url}
      primarySrc={primarySrc}
      fallbackSrc={fallbackSrc}
      monogramBg={monogramBg}
      boxClass={boxClass}
      imgClass={imgClass}
    />
  );
};
