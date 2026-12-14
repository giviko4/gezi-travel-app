import React from 'react';

export type LegalDocKey = 'terms' | 'privacy' | 'refund';

export interface LegalContentProps {
  language: string;
  onNavigateDoc?: (doc: LegalDocKey) => void;
}

const InlineDocLink: React.FC<{
  doc: LegalDocKey;
  onNavigateDoc?: (doc: LegalDocKey) => void;
  children: React.ReactNode;
}> = ({ doc, onNavigateDoc, children }) => {
  if (!onNavigateDoc) {
    return (
      <span className="text-zinc-900 dark:text-white underline underline-offset-2 decoration-zinc-400 dark:decoration-white/50 font-semibold">
        {children}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onNavigateDoc(doc)}
      className="text-zinc-900 dark:text-white underline underline-offset-2 decoration-zinc-400 dark:decoration-white/50 font-semibold hover:opacity-75 transition-opacity inline"
    >
      {children}
    </button>
  );
};

const BulletList: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ul className="space-y-2 pl-4 list-disc marker:text-zinc-500 dark:marker:text-zinc-400 text-[15px] text-zinc-600 dark:text-zinc-300 leading-[1.6]">
    {children}
  </ul>
);

export const TermsOfContent: React.FC<LegalContentProps> = ({
  language,
  onNavigateDoc,
}) => {
  if (language === 'ka') {
    return (
      <article className="space-y-4 pb-4 font-sans text-[15px] text-zinc-600 dark:text-zinc-300 leading-[1.65]">
        <header className="mb-4">
          <h1 className="text-[24px] md:text-[26px] font-bold text-zinc-900 dark:text-white tracking-tight leading-snug">
            სამომხმარებლო შეთანხმება
          </h1>
          <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-1">
            GEZI · ბოლო განახლება: დეკემბერი 2026
          </p>
        </header>

        <p>
          GEZI-ს პლატფორმის გამოყენებით, რეგისტრაციით ან ტურის დაჯავშნით თქვენ ადასტურებთ, რომ გაეცანით და ეთანხმებით წინამდებარე პირობებს, ასევე ჩვენს{' '}
          <InlineDocLink doc="privacy" onNavigateDoc={onNavigateDoc}>
            კონფიდენციალურობის პოლიტიკას
          </InlineDocLink>{' '}
          და{' '}
          <InlineDocLink doc="refund" onNavigateDoc={onNavigateDoc}>
            თანხის დაბრუნების პირობებს
          </InlineDocLink>
          .
        </p>

        <p className="font-semibold text-zinc-900 dark:text-white pt-1">
          როგორც GEZI-ს მომხმარებელი, თქვენ ეთანხმებით და ადასტურებთ, რომ:
        </p>

        <BulletList>
          <li>
            GEZI მოქმედებს როგორც ციფრული შუამავალი სტუმრებსა და სერტიფიცირებულ ადგილობრივ მასპინძლებს (გიდები, სომელიეები, მძღოლები) შორის;
          </li>
          <li>
            ღვინის დეგუსტაციისა და სომელიეს ტურებზე მონაწილეები უნდა იყვნენ{' '}
            <strong className="font-semibold text-zinc-900 dark:text-white">
              მინიმუმ 18 წლის
            </strong>
            , ხოლო სტანდარტული ქალაქის ტურები ღიაა ბავშვებისა და ოჯახებისთვის;
          </li>
          <li>
            ყველა გადახდა სრულდება{' '}
            <strong className="font-semibold text-zinc-900 dark:text-white">
              ქართულ ლარში (GEL)
            </strong>{' '}
            და მოიცავს პლატფორმის 10%-იან მომსახურების საკომისიოს (მინიმუმ 5 GEL);
          </li>
          <li>
            პასუხისმგებელი ხართ შეხვედრის ადგილზე დროულ გამოცხადებაზე, უსაფრთხოების წესების დაცვასა და ანგარიშის მონაცემების სიზუსტეზე.
          </li>
        </BulletList>

        <p className="font-semibold text-zinc-900 dark:text-white pt-1">
          პასუხისმგებლობა და ხარისხის სტანდარტები:
        </p>

        <p>
          მასპინძლები ვალდებულნი არიან უზრუნველყონ განცხადებაში მითითებული პროგრამა და უსაფრთხო მომსახურება. დავის ან გაუქმების შემთხვევაში მოქმედებს{' '}
          <InlineDocLink doc="refund" onNavigateDoc={onNavigateDoc}>
            თანხის დაბრუნების პოლიტიკა
          </InlineDocLink>{' '}
          და საქართველოს მოქმედი კანონმდებლობა. კითხვებისთვის მოგვწერეთ:{' '}
          <span className="font-semibold text-zinc-900 dark:text-white">
            support@gezi.ge
          </span>
          .
        </p>
      </article>
    );
  }

  if (language === 'ru') {
    return (
      <article className="space-y-4 pb-4 font-sans text-[15px] text-zinc-600 dark:text-zinc-300 leading-[1.65]">
        <header className="mb-4">
          <h1 className="text-[24px] md:text-[26px] font-bold text-zinc-900 dark:text-white tracking-tight leading-snug">
            Условия использования
          </h1>
          <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-1">
            GEZI · Обновлено: декабрь 2026
          </p>
        </header>

        <p>
          Регистрируясь или бронируя услуги в GEZI, вы подтверждаете согласие с настоящими условиями, а также с{' '}
          <InlineDocLink doc="privacy" onNavigateDoc={onNavigateDoc}>
            Политикой конфиденциальности
          </InlineDocLink>{' '}
          и{' '}
          <InlineDocLink doc="refund" onNavigateDoc={onNavigateDoc}>
            Политикой возврата
          </InlineDocLink>
          .
        </p>

        <BulletList>
          <li>
            GEZI соединяет путешественников с проверенными местными гидами, сомелье и водителями в Грузии;
          </li>
          <li>
            для участия в винных дегустациях гостям должно быть{' '}
            <strong className="font-semibold text-zinc-900 dark:text-white">
              не менее 18 лет
            </strong>
            ; стандартные городские туры открыты для семей и детей;
          </li>
          <li>
            оплата производится в{' '}
            <strong className="font-semibold text-zinc-900 dark:text-white">
              грузинских лари (GEL)
            </strong>{' '}
            с учетом сервисного сбора платформы 10% (мин. 5 GEL);
          </li>
          <li>
            гости обязуются прибывать вовремя и соблюдать правила безопасности во время тура или поездки.
          </li>
        </BulletList>
      </article>
    );
  }

  return (
    <article className="space-y-4 pb-4 font-sans text-[15px] text-zinc-600 dark:text-zinc-300 leading-[1.65]">
      <header className="mb-4">
        <h1 className="text-[24px] md:text-[26px] font-bold text-zinc-900 dark:text-white tracking-tight leading-snug">
          Terms and conditions
        </h1>
        <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-1">
          GEZI · Last updated: December 2026
        </p>
      </header>

      <p>
        To use GEZI, create an account, or book an experience, you must read and accept these Terms. By tapping{' '}
        <strong className="font-semibold text-zinc-900 dark:text-white">
          “I agree”
        </strong>
        , you agree to these Terms and Conditions as well as our{' '}
        <InlineDocLink doc="privacy" onNavigateDoc={onNavigateDoc}>
          Privacy Policy
        </InlineDocLink>{' '}
        and{' '}
        <InlineDocLink doc="refund" onNavigateDoc={onNavigateDoc}>
          Refund Policy
        </InlineDocLink>
        .
      </p>

      <p className="font-semibold text-zinc-900 dark:text-white pt-1">
        As a GEZI guest, you agree and confirm that:
      </p>

      <BulletList>
        <li>
          GEZI acts as a curated marketplace connecting you with independent certified guides, sommeliers, and private drivers across Georgia;
        </li>
        <li>
          participants in wine tastings and sommelier tours are{' '}
          <strong className="font-semibold text-zinc-900 dark:text-white">
            at least 18 years old
          </strong>
          , while standard city tours and transfers remain open to families and children;
        </li>
        <li>
          all final payments are processed in{' '}
          <strong className="font-semibold text-zinc-900 dark:text-white">
            Georgian Lari (GEL)
          </strong>{' '}
          and include a 10% platform service fee (minimum 5 GEL);
        </li>
        <li>
          you will arrive on time at your meeting point, follow safety guidance, and provide accurate booking information.
        </li>
      </BulletList>

      <p>
        Before confirming any booking, please review the active cancellation tier in our{' '}
        <InlineDocLink doc="refund" onNavigateDoc={onNavigateDoc}>
          Refund Policy
        </InlineDocLink>
        . For support or dispute mediation, contact{' '}
        <span className="font-semibold text-zinc-900 dark:text-white">
          support@gezi.ge
        </span>
        .
      </p>
    </article>
  );
};

export const PrivacyContent: React.FC<LegalContentProps> = ({
  language,
  onNavigateDoc,
}) => {
  if (language === 'ka') {
    return (
      <article className="space-y-4 pb-4 font-sans text-[15px] text-zinc-600 dark:text-zinc-300 leading-[1.65]">
        <header className="mb-4">
          <h1 className="text-[24px] md:text-[26px] font-bold text-zinc-900 dark:text-white tracking-tight leading-snug">
            კონფიდენციალურობის პოლიტიკა
          </h1>
          <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-1">
            GEZI · ბოლო განახლება: დეკემბერი 2026
          </p>
        </header>

        <p>
          თქვენი პირადი მონაცემების დაცვა GEZI-სთვის უმნიშვნელოვანესია. ღილაკზე{' '}
          <strong className="font-semibold text-zinc-900 dark:text-white">
            „ვეთანხმები“
          </strong>{' '}
          დაჭერით თქვენ ეცნობით, როგორ ვაგროვებთ და ვიყენებთ მონაცემებს ჩვენს{' '}
          <InlineDocLink doc="terms" onNavigateDoc={onNavigateDoc}>
            სამომხმარებლო შეთანხმებასთან
          </InlineDocLink>{' '}
          ერთად.
        </p>

        <p className="font-semibold text-zinc-900 dark:text-white pt-1">
          ჩვენ ვაგროვებთ და ვამუშავებთ მხოლოდ აუცილებელ ინფორმაციას:
        </p>

        <BulletList>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              ანგარიშის მონაცემები:
            </strong>{' '}
            სახელი, ელფოსტა, ტელეფონის ნომერი და ავტორიზაცია (ელფოსტა ან Google);
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              ჯავშნის დეტალები:
            </strong>{' '}
            ტურის თარიღი, სტუმრების რაოდენობა, დიეტური ან სპეციალური შენიშვნები და მიმოწერა მასპინძელთან;
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              მოწყობილობის ნებართვები:
            </strong>{' '}
            ლოკაცია (რუკისა და აყვანის წერტილისთვის) და კამერა (QR ბილეთის სკანირებისთვის) — მხოლოდ თქვენი თანხმობით;
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              გადახდის უსაფრთხოება:
            </strong>{' '}
            GEZI არ ინახავს საბანკო ბარათის ნომრებს ან CVV კოდებს; ტრანზაქციები დაცულია PCI-DSS სტანდარტით.
          </li>
        </BulletList>

        <p>
          ჩვენ არ ვყიდით თქვენს მონაცემებს მესამე პირებზე. ნებისმიერ დროს შეგიძლიათ შეცვალოთ პროფილის ინფორმაცია ან მოითხოვოთ ანგარიშის წაშლა მისამართზე{' '}
          <span className="font-semibold text-zinc-900 dark:text-white">
            privacy@gezi.ge
          </span>
          .
        </p>
      </article>
    );
  }

  if (language === 'ru') {
    return (
      <article className="space-y-4 pb-4 font-sans text-[15px] text-zinc-600 dark:text-zinc-300 leading-[1.65]">
        <header className="mb-4">
          <h1 className="text-[24px] md:text-[26px] font-bold text-zinc-900 dark:text-white tracking-tight leading-snug">
            Политика конфиденциальности
          </h1>
          <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-1">
            GEZI · Обновлено: декабрь 2026
          </p>
        </header>

        <p>
          GEZI защищает ваши персональные данные. Ниже описано, какую информацию мы собираем в рамках наших{' '}
          <InlineDocLink doc="terms" onNavigateDoc={onNavigateDoc}>
            Условий использования
          </InlineDocLink>
          .
        </p>

        <BulletList>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              Данные аккаунта:
            </strong>{' '}
            имя, email, телефон и данные входа (Email или Google);
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              Бронирования:
            </strong>{' '}
            даты поездок, число гостей, пожелания и переписка с гидом;
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              Доступ устройства:
            </strong>{' '}
            геолокация и камера запрашиваются только с вашего согласия;
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              Платежи:
            </strong>{' '}
            мы не храним номера карт и CVV-коды. По вопросам данных пишите на{' '}
            <strong className="font-semibold text-zinc-900 dark:text-white">
              privacy@gezi.ge
            </strong>
            .
          </li>
        </BulletList>
      </article>
    );
  }

  return (
    <article className="space-y-4 pb-4 font-sans text-[15px] text-zinc-600 dark:text-zinc-300 leading-[1.65]">
      <header className="mb-4">
        <h1 className="text-[24px] md:text-[26px] font-bold text-zinc-900 dark:text-white tracking-tight leading-snug">
          Privacy policy
        </h1>
        <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-1">
          GEZI · Last updated: December 2026
        </p>
      </header>

      <p>
        Protecting your privacy is core to GEZI. This policy explains what data we collect, how it supports your bookings, and your control over it alongside our{' '}
        <InlineDocLink doc="terms" onNavigateDoc={onNavigateDoc}>
          Terms and Conditions
        </InlineDocLink>
        .
      </p>

      <p className="font-semibold text-zinc-900 dark:text-white pt-1">
        Information we collect and how it is used:
      </p>

      <BulletList>
        <li>
          <strong className="font-semibold text-zinc-900 dark:text-white">
            Account details:
          </strong>{' '}
          your name, email address, phone number, and authentication method (Email or Google Sign-In);
        </li>
        <li>
          <strong className="font-semibold text-zinc-900 dark:text-white">
            Booking & chat details:
          </strong>{' '}
          dates, guest count, dietary or special requests, and direct messages with your assigned Host;
        </li>
        <li>
          <strong className="font-semibold text-zinc-900 dark:text-white">
            Optional permissions:
          </strong>{' '}
          location (for nearby map discovery and pickups) and camera (for QR voucher scanning), requested only with your consent;
        </li>
        <li>
          <strong className="font-semibold text-zinc-900 dark:text-white">
            Payment security:
          </strong>{' '}
          GEZI never stores full card numbers or CVV codes—payments run through encrypted PCI-DSS gateways.
        </li>
      </BulletList>

      <p>
        We never sell personal data to third parties. You may update your profile or request account deletion anytime via in-app support or{' '}
        <span className="font-semibold text-zinc-900 dark:text-white">
          privacy@gezi.ge
        </span>
        .
      </p>
    </article>
  );
};

export const RefundPolicyContent: React.FC<LegalContentProps> = ({
  language,
  onNavigateDoc,
}) => {
  if (language === 'ka') {
    return (
      <article className="space-y-4 pb-4 font-sans text-[15px] text-zinc-600 dark:text-zinc-300 leading-[1.65]">
        <header className="mb-4">
          <h1 className="text-[24px] md:text-[26px] font-bold text-zinc-900 dark:text-white tracking-tight leading-snug">
            თანხის დაბრუნების პოლიტიკა
          </h1>
          <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-1">
            GEZI · ბოლო განახლება: დეკემბერი 2026
          </p>
        </header>

        <p>
          დაჯავშნის დადასტურებით თქვენ ეთანხმებით ქვემოთ მოცემულ გაუქმებისა და ანაზღაურების წესებს, რომლებიც მოქმედებს ჩვენს{' '}
          <InlineDocLink doc="terms" onNavigateDoc={onNavigateDoc}>
            სამომხმარებლო შეთანხმებასთან
          </InlineDocLink>{' '}
          ერთად.
        </p>

        <p className="font-semibold text-zinc-900 dark:text-white pt-1">
          გაუქმების პირობები სტუმრის ინიციატივით:
        </p>

        <BulletList>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              მოქნილი (Flexible):
            </strong>{' '}
            სრული დაბრუნება (10% საკომისიოს გარდა), თუ გააუქმებთ დაწყებამდე მინიმუმ 24 საათით ადრე;
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              საშუალო (Moderate):
            </strong>{' '}
            სრული დაბრუნება (10% საკომისიოს გარდა), თუ გააუქმებთ დაწყებამდე მინიმუმ 48 საათით ადრე;
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              მკაცრი (Strict):
            </strong>{' '}
            სრული დაბრუნება (10% საკომისიოს გარდა), თუ გააუქმებთ 7 დღით ადრე (ტურები/განთავსება) ან 5 დღით ადრე (მძღოლები);
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              გამოუცხადებლობა (No-Show):
            </strong>{' '}
            ტურზე 15 წუთზე მეტი (აეროპორტში 60 წუთი) დაგვიანების შემთხვევაში თანხა არ ბრუნდება.
          </li>
        </BulletList>

        <p>
          თუ ჯავშანს გააუქმებს მასპინძელი, სტუმარს უბრუნდება თანხის{' '}
          <strong className="font-semibold text-zinc-900 dark:text-white">
            100% საკომისიოს ჩათვლით
          </strong>
          . დამტკიცებული თანხა ბარათზე აისახება{' '}
          <strong className="font-semibold text-zinc-900 dark:text-white">
            3–7 სამუშაო დღეში
          </strong>
          .
        </p>
      </article>
    );
  }

  if (language === 'ru') {
    return (
      <article className="space-y-4 pb-4 font-sans text-[15px] text-zinc-600 dark:text-zinc-300 leading-[1.65]">
        <header className="mb-4">
          <h1 className="text-[24px] md:text-[26px] font-bold text-zinc-900 dark:text-white tracking-tight leading-snug">
            Политика возврата средств
          </h1>
          <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-1">
            GEZI · Обновлено: декабрь 2026
          </p>
        </header>

        <p>
          Оформляя бронирование, вы принимаете правила отмены ниже вместе с нашими{' '}
          <InlineDocLink doc="terms" onNavigateDoc={onNavigateDoc}>
            Условиями использования
          </InlineDocLink>
          .
        </p>

        <BulletList>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              Гибкий (Flexible):
            </strong>{' '}
            полный возврат (кроме 10% сбора) при отмене минимум за 24 часа до начала;
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              Умеренный (Moderate):
            </strong>{' '}
            полный возврат (кроме 10% сбора) при отмене минимум за 48 часов до начала;
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              Строгий (Strict):
            </strong>{' '}
            полный возврат (кроме 10% сбора) за 7 дней (туры/жилье) или 5 дней (водители);
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-white">
              Неявка (No-Show):
            </strong>{' '}
            при опоздании более 15 минут (60 минут в аэропорту) возврат не производится.
          </li>
        </BulletList>

        <p>
          При отмене со стороны хозяина возвращается{' '}
          <strong className="font-semibold text-zinc-900 dark:text-white">
            100% суммы включая комиссию
          </strong>
          . Средства поступают на карту за 3–7 рабочих дней.
        </p>
      </article>
    );
  }

  return (
    <article className="space-y-4 pb-4 font-sans text-[15px] text-zinc-600 dark:text-zinc-300 leading-[1.65]">
      <header className="mb-4">
        <h1 className="text-[24px] md:text-[26px] font-bold text-zinc-900 dark:text-white tracking-tight leading-snug">
          Refund policy
        </h1>
        <p className="text-[12px] text-zinc-400 dark:text-zinc-500 mt-1">
          GEZI · Last updated: December 2026
        </p>
      </header>

      <p>
        By confirming a booking, you agree to the cancellation and refund terms shown for your listing alongside our{' '}
        <InlineDocLink doc="terms" onNavigateDoc={onNavigateDoc}>
          Terms and Conditions
        </InlineDocLink>
        .
      </p>

      <p className="font-semibold text-zinc-900 dark:text-white pt-1">
        Guest cancellation tiers & rules:
      </p>

      <BulletList>
        <li>
          <strong className="font-semibold text-zinc-900 dark:text-white">
            Flexible:
          </strong>{' '}
          full refund (excluding the 10% service fee) if cancelled at least 24 hours before start time;
        </li>
        <li>
          <strong className="font-semibold text-zinc-900 dark:text-white">
            Moderate:
          </strong>{' '}
          full refund (excluding the 10% service fee) if cancelled at least 48 hours before start time;
        </li>
        <li>
          <strong className="font-semibold text-zinc-900 dark:text-white">
            Strict:
          </strong>{' '}
          full refund (excluding the 10% service fee) if cancelled 7 days before Tours/Stays or 5 days before Driver rides;
        </li>
        <li>
          <strong className="font-semibold text-zinc-900 dark:text-white">
            No-Show:
          </strong>{' '}
          failing to arrive within 15 minutes of tour start (or 60 minutes for airport pickups) without notice is non-refundable.
        </li>
      </BulletList>

      <p>
        If a Host cancels a confirmed reservation, you receive a{' '}
        <strong className="font-semibold text-zinc-900 dark:text-white">
          100% refund including the service fee
        </strong>
        . Approved refunds typically settle back to your card within{' '}
        <strong className="font-semibold text-zinc-900 dark:text-white">
          3–7 business days
        </strong>
        .
      </p>
    </article>
  );
};
