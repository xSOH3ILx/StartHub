import React, { useMemo, useState } from 'react';
import { getLucideIcon } from '../../../shared/ui/IconMap';
import { cn } from '../../../shared/utils/cn';
import { generateMonogramColor, getInitials } from '../../../shared/utils/url';
import type { SiteIcon } from '../schema';
import { getBundledBrand, getChromiumFaviconUrl, isPlaceholder } from '../services/favicon.service';

interface SiteFaviconProps {
  title: string;
  url: string;
  icon: SiteIcon;
  size?: 'sm' | 'md';
}

const SiteIconContent: React.FC<SiteFaviconProps> = ({ title, url, icon, size = 'md' }) => {
  const boxClass = size === 'sm' ? 'h-7 w-7 rounded-lg text-[11px]' : 'site-icon h-9 w-9 rounded-xl text-xs';
  const imgClass = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  const [failed, setFailed] = useState(false);
  const brand = useMemo(() => icon.type === 'auto' ? getBundledBrand(url) : null, [icon, url]);
  const src = useMemo(() => {
    if (icon.type === 'url') return icon.src;
    return icon.type === 'auto' ? brand ?? getChromiumFaviconUrl(url) : null;
  }, [brand, icon, url]);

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
    icon.type === 'monogram' && icon.bgColor ? icon.bgColor : generateMonogramColor(title || url);

  if (failed || !src) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center font-bold text-white shadow-inner select-none',
          boxClass
        )}
        aria-hidden="true"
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
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        className={brand ? 'size-full' : cn('object-contain', imgClass)}
        onLoad={async (event) => {
          if (!brand && icon.type === 'auto' && (await isPlaceholder(event.currentTarget))) setFailed(true);
        }}
        onError={() => setFailed(true)}
      />
    </div>
  );
};

export function SiteFavicon(props: SiteFaviconProps) {
  const { icon, url } = props;
  return <SiteIconContent key={icon.type === 'url' ? icon.src : icon.type + url} {...props} />;
}
