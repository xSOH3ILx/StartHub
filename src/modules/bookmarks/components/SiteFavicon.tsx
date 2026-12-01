import React, { useEffect, useMemo, useState } from 'react';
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

export const SiteFavicon: React.FC<SiteFaviconProps> = ({
  title,
  url,
  icon,
  size = 'md',
}) => {
  const [imgStage, setImgStage] = useState<'primary' | 'fallback' | 'monogram'>(
    'primary'
  );

  const iconKey =
    icon.type === 'url'
      ? `url:${icon.src}`
      : icon.type === 'lucide'
        ? `lucide:${icon.name}`
        : icon.type === 'monogram'
          ? `monogram:${icon.bgColor ?? ''}`
          : 'auto';

  useEffect(() => {
    setImgStage('primary');
  }, [url, iconKey]);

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

  const advanceStage = () => {
    if (imgStage === 'primary' && fallbackSrc) {
      setImgStage('fallback');
    } else {
      setImgStage('monogram');
    }
  };

  // لایه ۱: آیکون Lucide سفارشی
  if (icon.type === 'lucide') {
    const IconComp = getLucideIcon(icon.name);
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center border border-zinc-800 bg-zinc-900/90 text-zinc-200',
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

  const activeSrc =
    imgStage === 'primary'
      ? primarySrc
      : imgStage === 'fallback'
        ? fallbackSrc
        : null;

  if (icon.type === 'monogram' || !activeSrc) {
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

  // لایه ۲: تصویر Favicon کش‌شده با Fallback خاموش به Monogram
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center border border-zinc-800/80 bg-zinc-900/80 overflow-hidden',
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
            advanceStage();
          }
        }}
        onError={advanceStage}
      />
    </div>
  );
};
