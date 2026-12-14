import React, { useEffect, useRef, useState } from 'react';
import { Sheet } from 'glisse';
import { useLanguage } from '../contexts/LanguageContext';
import {
  TermsOfContent,
  PrivacyContent,
  RefundPolicyContent,
} from './LegalContent';

export type LegalDocumentType = 'terms' | 'privacy' | 'refund';

export interface LegalDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentType: LegalDocumentType;
  allowDocumentSwitch?: boolean;
  onAgree?: () => void;
}

const DOC_TITLES: Record<
  LegalDocumentType,
  { ka: string; en: string; ru: string }
> = {
  terms: {
    ka: 'სამომხმარებლო შეთანხმება',
    en: 'Terms and conditions',
    ru: 'Условия использования',
  },
  privacy: {
    ka: 'კონფიდენციალურობა',
    en: 'Privacy policy',
    ru: 'Политика конфиденциальности',
  },
  refund: {
    ka: 'თანხის დაბრუნება',
    en: 'Refund policy',
    ru: 'Политика возврата',
  },
};

export const LegalDocumentModal: React.FC<LegalDocumentModalProps> = ({
  isOpen,
  onClose,
  documentType,
  onAgree,
}) => {
  const { language: appLanguage } = useLanguage();
  const [activeDoc, setActiveDoc] = useState<LegalDocumentType>(documentType);
  const [docLang, setDocLang] = useState<string>(appLanguage || 'en');
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveDoc(documentType);
      setDocLang(appLanguage || 'en');
    }
  }, [isOpen, documentType, appLanguage]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeDoc, docLang]);

  const ariaTitle =
    docLang === 'ka'
      ? DOC_TITLES[activeDoc].ka
      : docLang === 'ru'
      ? DOC_TITLES[activeDoc].ru
      : DOC_TITLES[activeDoc].en;

  const agreeLabel =
    docLang === 'ka'
      ? 'ვეთანხმები'
      : docLang === 'ru'
      ? 'Согласен'
      : 'I agree';

  const handlePrimaryClick = () => {
    if (onAgree) {
      onAgree();
    }
    onClose();
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      fullWidth={true}
      dismissible={true}
      handle={true}
      closeButton={true}
      title={ariaTitle}
      className="max-h-[92dvh] flex flex-col font-sans"
    >
      <div className="flex flex-col h-full max-h-[85vh] overflow-hidden">
        {/* Language switcher bar */}
        <div className="shrink-0 flex items-center justify-between px-6 pt-2 pb-3 border-b border-zinc-200/50 dark:border-white/10">
          <div
            className="flex items-center p-0.5 rounded-full bg-zinc-100 dark:bg-white/[0.08] border border-zinc-200/70 dark:border-white/10"
            role="group"
            aria-label="Document language"
          >
            {(['ka', 'en', 'ru'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setDocLang(l)}
                className={`min-h-[28px] px-3 rounded-full text-[11px] font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 ${
                  docLang === l
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Document Content */}
        <div
          ref={scrollContainerRef}
          className="flex-auto min-h-0 overflow-y-auto px-6 py-4 space-y-4"
        >
          {activeDoc === 'terms' && (
            <TermsOfContent
              language={docLang}
              onNavigateDoc={(doc) => setActiveDoc(doc)}
            />
          )}
          {activeDoc === 'privacy' && (
            <PrivacyContent
              language={docLang}
              onNavigateDoc={(doc) => setActiveDoc(doc)}
            />
          )}
          {activeDoc === 'refund' && (
            <RefundPolicyContent
              language={docLang}
              onNavigateDoc={(doc) => setActiveDoc(doc)}
            />
          )}
        </div>

        {/* Bottom Action Button */}
        <div className="shrink-0 px-6 pt-3 pb-6 border-t border-zinc-200/50 dark:border-white/10 bg-white/80 dark:bg-[#1c1c1f]/85 backdrop-blur-md">
          <button
            type="button"
            onClick={handlePrimaryClick}
            className="w-full h-[50px] rounded-2xl bg-white text-zinc-900 border border-zinc-300 hover:bg-zinc-50 dark:bg-white dark:text-zinc-950 dark:border-transparent dark:hover:bg-zinc-100 font-bold text-[14px] tracking-wide shadow-sm active:scale-[0.98] transition-all flex items-center justify-center"
          >
            {agreeLabel}
          </button>
        </div>
      </div>
    </Sheet>
  );
};

interface SpecificLegalModalProps {
  isOpen: boolean;
  onClose: () => void;
  allowDocumentSwitch?: boolean;
  onAgree?: () => void;
}

export const TermsConditionsModal: React.FC<SpecificLegalModalProps> = (props) => (
  <LegalDocumentModal {...props} documentType="terms" />
);

export const PrivacyPolicyModal: React.FC<SpecificLegalModalProps> = (props) => (
  <LegalDocumentModal {...props} documentType="privacy" />
);

export const RefundPolicyModal: React.FC<SpecificLegalModalProps> = (props) => (
  <LegalDocumentModal {...props} documentType="refund" />
);

export default LegalDocumentModal;
