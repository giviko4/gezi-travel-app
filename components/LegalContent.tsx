
import React from 'react';

interface LegalContentProps {
  language: string;
}

export const TermsOfContent: React.FC<LegalContentProps> = ({ language }) => {
  if (language === 'ka') {
    return (
      <div className="max-w-none space-y-10 pb-20">
        <section>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight mb-2">მომსახურების პირობები: GEZI</h1>
          <p className="text-sm font-bold text-zinc-500 uppercase tracking-widest">ბოლო განახლება: ივნისი 2026</p>
        </section>

        <p className="text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
          კეთილი იყოს თქვენი მობრძანება GEZI-ში — თქვენი პირადი გასაღები საქართველოში. ჩვენი პლატფორმის გამოყენებით თქვენ ეთანხმებით შემდეგ პირობებს. გთხოვთ, წაიკითხოთ ყურადღებით.
        </p>

        <section className="space-y-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">1. ჩვენი სერვისის ბუნება</h3>
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
            GEZI არის პრემიუმ მარკეტფლეისი და ციფრული კონსიერჟ-პლატფორმა. ჩვენ ვაკავშირებთ მოგზაურებს (სტუმრებს) დამოუკიდებელ სერტიფიცირებულ ექსპერტებთან, მათ შორის სომელიეებთან, გასტრო-გიდებთან და პერსონალურ მძღოლებთან (მასპინძლები).
          </p>
          <div className="text-zinc-600 dark:text-zinc-400 leading-relaxed font-medium p-6 bg-zinc-50 dark:bg-white/5 rounded-3xl border border-zinc-100 dark:border-white/10">
            <span className="font-bold text-zinc-900 dark:text-white uppercase text-xs tracking-widest block mb-2">პლატფორმის როლი</span> 
            GEZI მოქმედებს როგორც მედიატორი და ხარისხის გარანტი. ჩვენ პირადად არ ვფლობთ ღვინის მარნებს ან ავტომობილებს; თუმცა, ჩვენ ვამოწმებთ თითოეულ მასპინძელს, რათა დავრწმუნდეთ, რომ ისინი აკმაყოფილებენ ჩვენს "Boutique Standard"-ს.
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">2. ასაკობრივი მოთხოვნა და ალკოჰოლის პოლიტიკა 🍷</h3>
          <div className="space-y-6">
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white">ასაკი:</span> ღვინის დეგუსტაციის დასაჯავშნად თქვენ უნდა იყოთ მინიმუმ 18 წლის (საქართველოში ალკოჰოლის მიღების კანონიერი ასაკი).
            </p>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white">პასუხისმგებლობა:</span> სტუმრები პასუხისმგებელნი არიან ალკოჰოლის გონივრულად მიღებაზე. მასპინძლები იტოვებენ უფლებას უარი თქვან მომსახურებაზე, თუ სტუმარი არასრულწლოვანია ან არაფხიზელ მდგომარეობაშია.
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">3. გადახდები და ვალუტა 💰</h3>
          <div className="space-y-6">
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white">ანგარიშსწორება:</span> ყველა საბოლოო გადახდა სრულდება ქართულ ლარში (GEL). სხვა ვალუტის ჩვენება მხოლოდ საინფორმაციო ხასიათისაა.
            </p>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white">საკომისიო:</span> ყველა ჯავშანზე ვრცელდება პლატფორმის 10%-იანი მომსახურების საკომისიო, რომელიც არ ბრუნდება. ეს ფარავს ჩვენი კონსიერჟ-ჯგუფის მხარდაჭერას და უსაფრთხო ინფრასტრუქტურას.
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">4. გაუქმების და თანხის დაბრუნების პოლიტიკა 🛡️</h3>
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6 text-lg">
            ჩვენი გაუქმების წესები შექმნილია როგორც სტუმრის, ისე მასპინძლის ინტერესების დასაცავად:
          </p>
          <div className="space-y-6 pt-2">
            <div className="flex gap-4 items-start">
              <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
                <span className="font-bold text-zinc-900 dark:text-white uppercase text-sm tracking-wide">Flexible:</span> სრული დაბრუნება (საკომისიოს გარდა), თუ გააუქმებთ მინიმუმ 24 საათით ადრე.
              </p>
            </div>
            <div className="flex gap-4 items-start">
              <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
                <span className="font-bold text-zinc-900 dark:text-white uppercase text-sm tracking-wide">Moderate:</span> სრული დაბრუნება, თუ გააუქმებთ მინიმუმ 48 საათით ადრე.
              </p>
            </div>
            <div className="flex gap-4 items-start">
              <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
                <span className="font-bold text-zinc-900 dark:text-white uppercase text-sm tracking-wide">Strict:</span> სრული დაბრუნება, თუ გააუქმებთ მინიმუმ 7 დღით (სასტუმრო/ტური) ან 5 დღით (მძღოლი) ადრე.
              </p>
            </div>
          </div>
          <p className="text-zinc-900 dark:text-white mt-8 font-bold text-lg">
            <span className="text-zinc-500 font-medium">მასპინძლის მიერ გაუქმება:</span> თუ მასპინძელი გააუქმებს თქვენს ჯავშანს, თქვენ მიიღებთ თანხის 100%-ს, მომსახურების საკომისიოს ჩათვლით.
          </p>
        </section>

        <section className="space-y-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">5. პროფესიული სტანდარტები</h3>
          <div className="space-y-6">
            <div className="flex gap-4 items-start">
              <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg"><span className="font-bold text-zinc-900 dark:text-white">სომელიეები:</span> უნდა უზრუნველყონ ავთენტური, ხარისხიანი ღვინოები და ექსპერტული ცოდნა.</p>
            </div>
            <div className="flex gap-4 items-start">
              <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg"><span className="font-bold text-zinc-900 dark:text-white">მძღოლები:</span> უნდა უზრუნველყონ სუფთა, პრემიუმ კლასის ავტომობილები და პუნქტუალურობა.</p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">6. "გამოუცხადებლობის" პოლიტიკა</h3>
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
            თუ სტუმარი არ გამოცხადდება დაგეგმილი დროიდან 15 წუთის განმავლობაში (ან 60 წუთი აეროპორტის ტრანსფერისთვის), ჯავშანი ჩაითვლება "გამოუცხადებლობად" და თანხა არ დაბრუნდება.
          </p>
        </section>
      </div>
    );
  }

  if (language === 'ru') {
    return (
      <div className="max-w-none space-y-10 pb-20">
        <section>
          <h1 className="text-3xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight mb-2">УСЛОВИЯ ИСПОЛЬЗОВАНИЯ: GEZI</h1>
          <p className="text-sm font-bold text-zinc-500 uppercase tracking-widest">Последнее обновление: июнь 2026</p>
        </section>

        <p className="text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Добро пожаловать в GEZI — ваш личный ключ к Грузии. Используя нашу платформу, вы соглашаетесь со следующими условиями. Пожалуйста, прочтите их внимательно.
        </p>

        <section className="space-y-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">1. Характер нашего сервиса</h3>
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
            GEZI — это премиальный маркетплейс и цифровая консьерж-платформа. Мы соединяем путешественников (Гостей) с независимыми сертифицированными экспертами, включая сомелье, гастро-гидов и профессиональных водителей (Хозяев).
          </p>
          <div className="text-zinc-600 dark:text-zinc-400 leading-relaxed font-medium p-6 bg-zinc-50 dark:bg-white/5 rounded-3xl border border-zinc-100 dark:border-white/10">
            <span className="font-bold text-zinc-900 dark:text-white uppercase text-xs tracking-widest block mb-2">Роль платформы</span> 
            GEZI выступает в качестве посредника и гаранта качества. Мы лично не владеем винными погребами или транспортными средствами; однако мы проверяем каждого хозяина на соответствие нашему «Бутик-стандарту».
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">2. Возрастные требования и алкоголь 🍷</h3>
          <div className="space-y-6">
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white">Возраст:</span> Для бронирования дегустаций вам должно быть не менее 18 лет (законный возраст для употребления алкоголя в Грузии).
            </p>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white">Ответственность:</span> Гости несут ответственность за ответственное потребление алкоголя. Хозяева оставляют за собой право отказать в обслуживании, если гость несовершеннолетний или находится в состоянии сильного опьянения.
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">3. Платежи и валюта 💰</h3>
          <div className="space-y-6">
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white">Расчеты:</span> Все финальные платежи производятся в грузинских лари (GEL). Отображение в других валютах носит информационный характер.
            </p>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white">Сервисный сбор:</span> К каждому бронированию применяется невозвратный сервисный сбор платформы в размере 10%. Этот сбор покрывает поддержку нашей консьерж-службы и безопасность инфраструктуры.
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">4. Политика отмены и возврата 🛡️</h3>
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed mb-6 text-lg">
            Наши правила отмены разработаны для защиты как гибкости гостя, так и затрат хозяина на подготовку:
          </p>
          <div className="space-y-6 pt-2">
            <div className="flex gap-4 items-start">
              <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
                <span className="font-bold text-zinc-900 dark:text-white uppercase text-sm tracking-wide">Гибкий:</span> Полный возврат (за вычетом комиссии), если отмена произведена не менее чем за 24 часа до начала.
              </p>
            </div>
            <div className="flex gap-4 items-start">
              <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
                <span className="font-bold text-zinc-900 dark:text-white uppercase text-sm tracking-wide">Умеренный:</span> Полный возврат, если отмена произведена не менее чем за 48 часов до начала.
              </p>
            </div>
            <div className="flex gap-4 items-start">
              <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
                <span className="font-bold text-zinc-900 dark:text-white uppercase text-sm tracking-wide">Строгий:</span> Полный возврат, если отмена произведена не менее чем за 7 дней (жилье/туры) или 5 дней (водители) до начала.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // Default English
  return (
    <div className="max-w-none space-y-10 pb-20">
      <section>
        <h1 className="text-3xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight mb-2">TERMS OF SERVICE: GEZI</h1>
        <p className="text-sm font-bold text-zinc-500 uppercase tracking-widest">Last Updated: June 2026</p>
      </section>

      <p className="text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed">
        Welcome to GEZI — Your Private Key to Georgia. By using our platform, you agree to the following terms and conditions. Please read them carefully.
      </p>

      <section className="space-y-4">
        <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">1. The Nature of Our Service</h3>
        <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
          GEZI is a premium marketplace and digital concierge platform. We connect travelers (Guests) with independent certified experts, including Master Sommeliers, gastro-guides, and executive drivers (Hosts).
        </p>
        <div className="text-zinc-600 dark:text-zinc-400 leading-relaxed font-medium p-6 bg-zinc-50 dark:bg-white/5 rounded-3xl border border-zinc-100 dark:border-white/10">
          <span className="font-bold text-zinc-900 dark:text-white uppercase text-xs tracking-widest block mb-2">Platform Role</span> 
          GEZI acts as a mediator and quality guarantor. We do not personally own the wine cellars or vehicles; however, we hand-vet every host to ensure they meet our "Boutique Standard."
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">2. Age Requirement & Alcohol Policy 🍷</h3>
        <div className="space-y-6">
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
            <span className="font-bold text-zinc-900 dark:text-white">Legal Age:</span> To book any wine tasting or Sommelier Reserve experience, you must be at least 18 years of age (the legal drinking age in Georgia).
          </p>
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
            <span className="font-bold text-zinc-900 dark:text-white">Responsibility:</span> Guests are responsible for consuming alcohol responsibly. Hosts reserve the right to refuse service if a guest is underaged or intoxicated.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">3. Payments & Currency 💰</h3>
        <div className="space-y-6">
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
            <span className="font-bold text-zinc-900 dark:text-white">Settlement:</span> All final payments are processed in Georgian Lari (GEL). Any display in USD or EUR is strictly for informational purposes based on current mid-market rates.
          </p>
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
            <span className="font-bold text-zinc-900 dark:text-white">Service Fee:</span> A non-refundable 10% platform service fee is applied to every booking. This fee covers our 24/7 concierge support, secure infrastructure, and vetting processes.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-bold text-zinc-900 dark:text-white uppercase tracking-tight">4. Cancellation & Refund Policy 🛡️</h3>
        <div className="space-y-6 pt-2">
          <div className="flex gap-4 items-start">
            <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white uppercase text-sm tracking-wide">Flexible:</span> Full refund (minus service fee) if cancelled at least 24 hours before start.
            </p>
          </div>
          <div className="flex gap-4 items-start">
            <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white uppercase text-sm tracking-wide">Moderate:</span> Full refund (minus service fee) if cancelled at least 48 hours before start.
            </p>
          </div>
          <div className="flex gap-4 items-start">
            <div className="size-2 rounded-full bg-zinc-900 dark:bg-white mt-3 shrink-0" />
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
              <span className="font-bold text-zinc-900 dark:text-white uppercase text-sm tracking-wide">Strict:</span> Full refund (minus service fee) if cancelled at least 7 days (for Stays/Tours) or 5 days (for Drivers) before start.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export const PrivacyContent: React.FC<LegalContentProps> = ({ language }) => {
  if (language === 'ka') {
    return (
      <div className="space-y-6 text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
        <p>GEZI მოწოდებულია დაიცვას თქვენი კონფიდენციალურობა. ეს პოლიტიკა აღწერს, თუ როგორ ვაგროვებთ, ვიყენებთ და ვიცავთ თქვენს პირად ინფორმაციას.</p>
        <p>თქვენი კონფიდენციალურობა ჩვენი პრიორიტეტია. ჩვენ ვაგროვებთ მხოლოდ იმ მონაცემებს, რომლებიც აუცილებელია ჩვენი პრემიუმ კონსიერჟ-მომსახურების მისაღებად და უსაფრთხო ტრანზაქციების უზრუნველსაყოფად.</p>
        <p className="font-bold text-zinc-900 dark:text-white">კონფიდენციალურობის პოლიტიკის დეტალური შინაარსი მალე დაემატება. თქვენს მონაცემებთან დაკავშირებული კითხვებისთვის გთხოვთ დაუკავშირდეთ ჩვენს მხარდაჭერის ჯგუფს.</p>
      </div>
    );
  }

  if (language === 'ru') {
    return (
      <div className="space-y-6 text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
        <p>GEZI стремится защищать вашу конфиденциальность. Эта политика описывает, как мы собираем, используем и защищаем вашу личную информацию.</p>
        <p>Ваша конфиденциальность — наш приоритет. Мы собираем только те данные, которые необходимы для предоставления наших консьерж-услуг и обеспечения безопасности транзакций.</p>
        <p className="font-bold text-zinc-900 dark:text-white">Подробное содержание политики конфиденциальности скоро будет доступно. По любым вопросам, связанным с вашими данными, обращайтесь в нашу службу поддержки.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-zinc-600 dark:text-zinc-400 leading-relaxed text-lg">
      <p>GEZI is committed to protecting your privacy. This policy outlines how we collect, use, and safeguard your personal information.</p>
      <p>Your privacy is our priority. We only collect data necessary to provide our premium concierge services and ensure secure transactions.</p>
      <p className="font-bold text-zinc-900 dark:text-white">Detailed privacy policy content is coming soon. For immediate inquiries regarding your data, please contact our support team.</p>
    </div>
  );
};
