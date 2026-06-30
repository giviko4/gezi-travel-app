import React from 'react';
import { useExchangeRate } from '../src/hooks/useExchangeRate';
import { useLanguage } from '../contexts/LanguageContext';

interface DynamicPriceDisplayProps {
  priceGEL: number;
  layout?: 'card' | 'detail' | 'inline' | 'small' | 'detail-bottom';
  suffix?: string;
  prefix?: string;
  className?: string;
  showGELLabel?: boolean;
}

export const DynamicPriceDisplay: React.FC<DynamicPriceDisplayProps> = ({ 
  priceGEL, 
  layout = 'card', 
  suffix = '',
  prefix = '',
  className = '',
  showGELLabel = false
}) => {
  const { convertPrice, currency, currencySymbol } = useExchangeRate();
  const { t, language } = useLanguage();
  const isGEL = currency === 'GEL';
  const convertedPrice = convertPrice(priceGEL).toFixed(0);

  // Dynamic suffix localization
  let displaySuffix = suffix;
  if (suffix) {
    const trimmed = suffix.trim();
    if (trimmed === '/ person' || trimmed === '/person' || trimmed === 'person') {
      displaySuffix = t('explore_per_person') || suffix;
    } else if (trimmed === '/ group' || trimmed === '/group' || trimmed === 'group') {
      displaySuffix = t('explore_per_group') || suffix;
    } else if (trimmed === '/ trip' || trimmed === '/trip' || trimmed === 'trip') {
      displaySuffix = (language === 'ka' ? ' / მგზავრობა' : ' / trip');
    }
  }

  if (layout === 'detail-bottom') {
    return (
      <div className={`flex flex-col ${className}`}>
        <div className="flex items-baseline gap-1">
          <span className="text-xl font-black text-zinc-900 dark:text-white">{prefix}₾{priceGEL}</span>
          {displaySuffix && <span className="text-zinc-500 text-xs">{displaySuffix}</span>}
        </div>
        <div className="flex items-center gap-1.5 mt-0.5">
          <p className="text-zinc-400 text-[10px] uppercase font-black tracking-widest">GEL</p>
          {!isGEL && (
            <p className="text-[10px] font-bold text-zinc-500 dark:text-zinc-400">
              ({t('label_approx')} {currencySymbol}{convertedPrice})
            </p>
          )}
        </div>
      </div>
    );
  }

  if (layout === 'detail') {
    return (
      <div className={`flex flex-col ${className}`}>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-black text-zinc-900 dark:text-white">{prefix}₾{priceGEL}</span>
          {displaySuffix && <span className="text-sm font-medium text-zinc-400">{displaySuffix}</span>}
        </div>
        {!isGEL && (
          <span className="text-sm text-zinc-500 font-medium mt-1">
            {t('label_approx_capitalized')} {currencySymbol}{convertedPrice}
          </span>
        )}
      </div>
    );
  }

  if (layout === 'small') {
    return (
      <div className={`flex flex-col ${className}`}>
        <span className="text-xs font-black text-zinc-900 dark:text-white">{prefix}₾{priceGEL}{displaySuffix}</span>
        {!isGEL && (
          <span className="text-[9px] text-zinc-500 font-medium leading-tight mt-0.5">
            {t('label_approx')} {currencySymbol}{convertedPrice}
          </span>
        )}
      </div>
    );
  }

  // Default 'card' or 'inline'
  return (
    <div className={`flex flex-col ${className}`}>
      <div className="flex items-baseline gap-1">
        <span className="text-lg font-black text-zinc-900 dark:text-white">{prefix}₾{priceGEL}</span>
        {displaySuffix && <span className="text-[10px] text-zinc-500">{displaySuffix}</span>}
      </div>
      {!isGEL && (
        <span className="text-xs text-zinc-500 font-medium mt-0.5">
          {t('label_approx')} {currencySymbol}{convertedPrice}
        </span>
      )}
    </div>
  );
};
