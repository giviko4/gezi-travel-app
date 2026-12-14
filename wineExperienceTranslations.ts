import { Language } from './types';

export interface WineExperienceTranslation {
  // Common
  previous: string;
  next: string;
  publish: string;
  saveChanges: string;
  done: string;
  close: string;

  // Hero Step 0
  heroTitle: string;
  heroDesc: string;
  getStarted: string;

  // Step 1 - Substep 0: Basic Info
  step1_0_heading: string;
  step1_0_subtitle: string;
  step1_0_titleLabel: string;
  step1_0_titlePlaceholder: string;
  step1_0_descLabel: string;
  step1_0_descPlaceholder: string;

  // Step 1 - Substep 1: Category
  step1_1_heading: string;
  step1_1_subtitle: string;

  // Step 2 - Flight Section
  winesInFlight: string;
  yourTastingFlight: string;
  emptyFlightPrompt: string;

  // Step 2 - Substep 0: Wine Heritage
  step2_0_heading: string;
  step2_0_subtitle: string;
  wineNameLabel: string;
  wineNamePlaceholder: string;
  colorRed: string;
  colorAmber: string;
  colorWhite: string;
  colorRose: string;
  regionLabel: string;
  regionPlaceholder: string;
  yearLabel: string;
  addToFlight: string;

  // Step 2 - Substep 1: Flavor & Character
  wineLabel: string;
  ofLabel: string;
  step2_1_heading: string;
  step2_1_subtitle: string;
  methodLabel: string;
  alcoholLabel: string;
  bodyIntensityLabel: string;
  bodyLight: string;
  bodyFull: string;
  tastingNotesLabel: string;
  tastingNotesPlaceholder: string;
  noWinesAdded: string;
  goBackAddWine: string;

  // Step 2 - Substep 2: Gastronomy
  step2_2_menuHeading: string;
  step2_2_menuSubtitle: string;
  dishLabel: string;
  dishStoryHeading: (dishName: string) => string;
  dishLogicPlaceholder: string;
  gastronomyCourse: string;

  // Step 2 - Substep 3: Tour Specifics
  step2_3_heading: string;
  step2_3_subtitle: string;
  highlightsLabel: string;
  privateAccess: string;
  wheelchairAccessible: string;
  luggagePolicy: string;
  luggageNone: string;
  luggageSmallBags: string;
  luggageNoLuggage: string;
  luggageLimited: string;

  // Step 2 - Substep 4: Boutique Vibe
  step2_4_heading: string;
  step2_4_subtitle: string;
  ambianceLabel: string;
  ambiancePlaceholder: string;

  // Step 3 - Substep 0: Timeline
  step3_0_heading: string;
  step3_0_subtitle: string;
  addNextStep: string;
  untitledStep: string;
  noTimeSet: string;

  // Activity Creator Modal
  creator_qTitle: string;
  creator_qTitlePlaceholder: string;
  creator_qTime: string;
  creator_startTime: string;
  creator_selectTime: string;
  creator_duration: string;
  creator_hours: string;
  creator_activityEndsAt: string;
  creator_qStory: string;
  creator_qStoryPlaceholder: string;
  creator_qPhoto: string;
  creator_chooseVisual: string;
  creator_captivateSubtext: string;
  creator_addToTimeline: string;

  // Step 3 - Substep 1: Logistics & Pricing
  step3_1_heading: string;
  step3_1_subtitle: string;
  maxGroupSize: string;
  perGuest: string;
  groupSet: string;

  // Step 3 - Substep 2: Time & Place
  step3_2_heading: string;
  step3_2_subtitle: string;
  earliestStart: string;
  latestStart: string;
  selectRegionPrompt: string;
  cityVillage: string;
  cityPlaceholder: string;
  exactAddress: string;
  addressPlaceholder: string;
  pinLocationBadge: string;
  locatingNow: string;
  locationPinned: string;

  // Step 3 - Substep 3: Booking Protocol
  step3_3_heading: string;
  step3_3_subtitle: string;
  protocolInstantTitle: string;
  protocolInstantDesc: string;
  protocolRequestTitle: string;
  protocolRequestDesc: string;

  // Step 3 - Substep 4: Cancellation Policy
  step3_4_heading: string;
  step3_4_subtitle: string;
  policyFlexibleTitle: string;
  policyFlexibleDesc: string;
  policyModerateTitle: string;
  policyModerateDesc: string;
  policyStrictTitle: string;
  policyStrictDesc: string;

  // Step 4 - Substep 0: Visual Identity
  step4_0_heading: string;
  step4_0_subtitle: string;
  mainCover: string;
  uploadHeroImage: string;
  changePhoto: string;
  galleryLabel: string;

  // Step 4 - Substep 1: Calendar
  calendarTitle: string;
  calendarDesc: string;

  // Step 4 - Substep 2: Ready to publish
  step4_2_heading: string;
  step4_2_subtitle: string;
  untitledExperience: string;
  personUnit: string;
  groupUnit: string;
  maxSuffix: string;
  dayUnit: string;
  daysUnit: string;
  termsTitle: string;
  termsText: string;

  // Sheet modals
  foodPairingTitle: string;
  featuresTitle: string;
  selectRegionTitle: string;
  selectRegionSubtitle: string;
  selectMethodTitle: string;
  selectMethodSubtitle: string;
}

export const WINE_EXPERIENCE_TRANSLATIONS: Record<Language, WineExperienceTranslation> = {
  en: {
    previous: 'Previous',
    next: 'Next',
    publish: 'Publish Experience',
    saveChanges: 'Save Changes',
    done: 'Done',
    close: 'Close',

    heroTitle: 'Curate the Extraordinary.',
    heroDesc: 'Join our exclusive network of Master Sommeliers. Share your historic cellars, rare vintages, and profound knowledge with discerning global travelers.',
    getStarted: 'GET STARTED',

    step1_0_heading: "First, let's set the stage.",
    step1_0_subtitle: "What's the name of your experience and what makes it special?",
    step1_0_titleLabel: 'Experience Title',
    step1_0_titlePlaceholder: 'e.g. Sunset Qvevri Tasting',
    step1_0_descLabel: 'Short Description',
    step1_0_descPlaceholder: 'Describe the atmosphere, the wines, and the magic you offer...',

    step1_1_heading: 'Categorize your Experience',
    step1_1_subtitle: 'Select the primary category that best fits your listing.',

    winesInFlight: 'Wines in Flight',
    yourTastingFlight: 'Your Tasting Flight',
    emptyFlightPrompt: 'Add your first wine to empty flight',

    step2_0_heading: 'Wine Heritage',
    step2_0_subtitle: 'Name, Color, Region & Vintage',
    wineNameLabel: 'Wine Name',
    wineNamePlaceholder: 'e.g. Saperavi Reserve',
    colorRed: 'Red',
    colorAmber: 'Amber',
    colorWhite: 'White',
    colorRose: 'Rosé',
    regionLabel: 'Region',
    regionPlaceholder: 'e.g. Kakheti',
    yearLabel: 'Year',
    addToFlight: '+ Add to Tasting Flight',

    wineLabel: 'Wine',
    ofLabel: 'of',
    step2_1_heading: 'Flavor & Character',
    step2_1_subtitle: 'Method, Intensity & Tasting Notes',
    methodLabel: 'Method',
    alcoholLabel: 'Alcohol %',
    bodyIntensityLabel: 'Body Intensity',
    bodyLight: 'Light',
    bodyFull: 'Full',
    tastingNotesLabel: 'Tasting Notes',
    tastingNotesPlaceholder: 'Describe the aromas, textures, and finish...',
    noWinesAdded: 'No wines added to tasting flight.',
    goBackAddWine: 'Please go back and add at least one wine to describe.',

    step2_2_menuHeading: 'What’s on the menu today?',
    step2_2_menuSubtitle: 'Select the pairings you will offer your guests.',
    dishLabel: 'Dish',
    dishStoryHeading: (name) => `Tell us the story of your ${name} pairing.`,
    dishLogicPlaceholder: 'e.g. The saltiness of our aged sulguni creates a stunning contrast with the high acidity of the wine...',
    gastronomyCourse: 'Gastronomy Course',

    step2_3_heading: 'Tour Specifics',
    step2_3_subtitle: 'Highlights, policies and accessibility.',
    highlightsLabel: 'Highlights',
    privateAccess: 'Private Access',
    wheelchairAccessible: 'Wheelchair Accessible',
    luggagePolicy: 'Luggage Policy',
    luggageNone: 'none',
    luggageSmallBags: 'small bags',
    luggageNoLuggage: 'no luggage',
    luggageLimited: 'limited',

    step2_4_heading: 'The Boutique Vibe',
    step2_4_subtitle: 'Define the atmosphere and setting.',
    ambianceLabel: 'Ambiance Description',
    ambiancePlaceholder: 'Describe the atmosphere in a few words...',

    step3_0_heading: 'The Timeline',
    step3_0_subtitle: 'Design the experience chronology.',
    addNextStep: 'Add Next Step',
    untitledStep: 'Untitled Step',
    noTimeSet: 'No time set',

    creator_qTitle: 'What is the name of this activity?',
    creator_qTitlePlaceholder: 'e.g. Rare Vintage Cellar Tour',
    creator_qTime: 'When does it start and how long will it take?',
    creator_startTime: 'Start Time',
    creator_selectTime: 'Select Time',
    creator_duration: 'Duration',
    creator_hours: 'Hours',
    creator_activityEndsAt: 'This activity will end at',
    creator_qStory: 'Tell the story of this highlight.',
    creator_qStoryPlaceholder: 'Describe the mood, the flavors, and the history guests will experience...',
    creator_qPhoto: 'Add a photo to visualize this moment.',
    creator_chooseVisual: 'Choose High-Res Visual',
    creator_captivateSubtext: 'Captivate your guests with authentic imagery',
    creator_addToTimeline: 'Add to Timeline',

    step3_1_heading: 'Logistics',
    step3_1_subtitle: 'Pricing and Capacity',
    maxGroupSize: 'Max Group Size',
    perGuest: 'Per Guest',
    groupSet: 'Group Set',

    step3_2_heading: 'Time & Place',
    step3_2_subtitle: 'Availability and precise location details.',
    earliestStart: 'Earliest Start',
    latestStart: 'Latest Start',
    selectRegionPrompt: 'Select Region...',
    cityVillage: 'City/Village',
    cityPlaceholder: 'e.g. Telavi',
    exactAddress: 'Exact Address',
    addressPlaceholder: 'e.g. 5 Vazha-Pshavela St...',
    pinLocationBadge: 'Pin Location',
    locatingNow: 'Locating Now',
    locationPinned: 'Location Pinned',

    step3_3_heading: 'Booking Protocol',
    step3_3_subtitle: 'How you handle incoming guest reservations.',
    protocolInstantTitle: 'Instant Book',
    protocolInstantDesc: 'Guests book immediately without waiting for approval.',
    protocolRequestTitle: 'Request to Book',
    protocolRequestDesc: 'Guests send a request that you manually approve.',

    step3_4_heading: 'Cancellation Policy',
    step3_4_subtitle: 'Set the cancellation refund terms for your guests.',
    policyFlexibleTitle: 'Flexible',
    policyFlexibleDesc: 'Full refund up to 24 hours before the experience starts.',
    policyModerateTitle: 'Moderate',
    policyModerateDesc: 'Full refund up to 48 hours before start time.',
    policyStrictTitle: 'Strict',
    policyStrictDesc: 'Full refund only if cancelled 7 days before start.',

    step4_0_heading: 'Visual Identity',
    step4_0_subtitle: 'Cover Image & Portfolio',
    mainCover: 'Main Cover',
    uploadHeroImage: 'Upload Hero Image',
    changePhoto: 'Change Photo',
    galleryLabel: 'Gallery (Max 5 images)',

    calendarTitle: 'Set Your Hosting Schedule',
    calendarDesc: 'Tap to open specific dates for booking',

    step4_2_heading: 'Ready to publish?',
    step4_2_subtitle: 'Review your listing and launch it to the world.',
    untitledExperience: 'Untitled Experience',
    personUnit: 'person',
    groupUnit: 'group',
    maxSuffix: 'Max',
    dayUnit: 'Day',
    daysUnit: 'Days',
    termsTitle: 'Terms & Conditions',
    termsText: 'By publishing, you agree to host guests on selected dates and maintain the quality standards of our community.',

    foodPairingTitle: 'Food Pairing',
    featuresTitle: 'Wine Experience Features',
    selectRegionTitle: 'Select Region',
    selectRegionSubtitle: 'Choose the region where you host this experience',
    selectMethodTitle: 'Select Method',
    selectMethodSubtitle: 'Choose the winemaking method for this selection'
  },

  ka: {
    previous: 'უკან',
    next: 'შემდეგი',
    publish: 'გამოქვეყნება',
    saveChanges: 'შენახვა',
    done: 'მზადაა',
    close: 'დახურვა',

    heroTitle: 'შექმენით გამორჩეული გამოცდილება.',
    heroDesc: 'შემოუერთდით სომელიეთა ექსკლუზიურ ქსელს. გაუზიარეთ თქვენი ისტორიული მარნები, იშვიათი მოსავლის ღვინოები და სიღრმისეული ცოდნა მოგზაურებს მთელი მსოფლიოდან.',
    getStarted: 'დაწყება',

    step1_0_heading: 'პირველ რიგში, მოვამზადოთ საფუძველი.',
    step1_0_subtitle: 'რა ჰქვია თქვენს გამოცდილებას და რით არის ის გამორჩეული?',
    step1_0_titleLabel: 'გამოცდილების სათაური',
    step1_0_titlePlaceholder: 'მაგ. მზის ჩასვლის ქვევრის დეგუსტაცია',
    step1_0_descLabel: 'მოკლე აღწერა',
    step1_0_descPlaceholder: 'აღწერეთ ატმოსფერო, ღვინოები და ის ჯადოსნური განწყობა, რასაც სთავაზობთ...',

    step1_1_heading: 'აირჩიეთ კატეგორია',
    step1_1_subtitle: 'აირჩიეთ ძირითადი კატეგორია, რომელიც საუკეთესოდ შეესაბამება თქვენს შეთავაზებას.',

    winesInFlight: 'დეგუსტაციის ღვინოები',
    yourTastingFlight: 'სადეგუსტაციო ფრენა',
    emptyFlightPrompt: 'დაამატეთ პირველი ღვინო სადეგუსტაციო სიაში',

    step2_0_heading: 'ღვინის წარმომავლობა',
    step2_0_subtitle: 'სახელი, ფერი, რეგიონი და მოსავლის წელი',
    wineNameLabel: 'ღვინის დასახელება',
    wineNamePlaceholder: 'მაგ. საფერავი რეზერვი',
    colorRed: 'წითელი',
    colorAmber: 'ქარვისფერი',
    colorWhite: 'თეთრი',
    colorRose: 'ვარდისფერი',
    regionLabel: 'რეგიონი',
    regionPlaceholder: 'მაგ. კახეთი',
    yearLabel: 'მოსავლის წელი',
    addToFlight: '+ დამატება სადეგუსტაციო სიაში',

    wineLabel: 'ღვინო',
    ofLabel: '/',
    step2_1_heading: 'გემო და ხასიათი',
    step2_1_subtitle: 'მეთოდი, სხეული და დეგუსტაციის შენიშვნები',
    methodLabel: 'მეთოდი',
    alcoholLabel: 'ალკოჰოლი %',
    bodyIntensityLabel: 'სხეულის ინტენსივობა',
    bodyLight: 'მსუბუქი',
    bodyFull: 'სრული',
    tastingNotesLabel: 'დეგუსტაციის შენიშვნები',
    tastingNotesPlaceholder: 'აღწერეთ არომატები, ტექსტურა და დაბოლოება...',
    noWinesAdded: 'ღვინო ჯერ არ არის დამატებული სადეგუსტაციო სიაში.',
    goBackAddWine: 'გთხოვთ დაბრუნდეთ უკან და დაამატოთ მინიმუმ ერთი ღვინო აღსაწერად.',

    step2_2_menuHeading: 'რა არის დღეს მენიუში?',
    step2_2_menuSubtitle: 'აირჩიეთ შეხამებები, რომლებსაც სტუმრებს შესთავაზებთ.',
    dishLabel: 'კერძი',
    dishStoryHeading: (name) => `მოგვიყევით თქვენი ${name}-ის შეხამების ისტორია.`,
    dishLogicPlaceholder: 'მაგ. დაძველებული სულგუნის მარილიანობა ქმნის საოცარ კონტრასტს ღვინის მაღალ მჟავიანობასთან...',
    gastronomyCourse: 'გასტრონომიული კურსი',

    step2_3_heading: 'ტურის სპეციფიკა',
    step2_3_subtitle: 'მახასიათებლები და წესები.',
    highlightsLabel: 'გამორჩეული მახასიათებლები',
    privateAccess: 'კერძო წვდომა',
    wheelchairAccessible: 'ადაპტირებულია ეტლით მოსარგებლეთათვის',
    luggagePolicy: 'ბარგის წესები',
    luggageNone: 'ბარგის გარეშე',
    luggageSmallBags: 'პატარა ჩანთები',
    luggageNoLuggage: 'არ დაიშვება ბარგი',
    luggageLimited: 'შეზღუდული',

    step2_4_heading: 'ბუტიკური ატმოსფერო',
    step2_4_subtitle: 'განსაზღვრეთ ატმოსფერო და გარემო.',
    ambianceLabel: 'ატმოსფეროს აღწერა',
    ambiancePlaceholder: 'აღწერეთ ატმოსფერო რამდენიმე სიტყვით...',

    step3_0_heading: 'ტურის განრიგი',
    step3_0_subtitle: 'დაგეგმეთ გამოცდილების ქრონოლოგია.',
    addNextStep: 'ნაბიჯის დამატება',
    untitledStep: 'უსათაურო ნაბიჯი',
    noTimeSet: 'დრო მითითებული არ არის',

    creator_qTitle: 'რა ჰქვია ამ აქტივობას?',
    creator_qTitlePlaceholder: 'მაგ. იშვიათი მოსავლის მარნის ტური',
    creator_qTime: 'როდის იწყება და რა დრო დასჭირდება?',
    creator_startTime: 'დაწყების დრო',
    creator_selectTime: 'აირჩიეთ დრო',
    creator_duration: 'ხანგრძლივობა',
    creator_hours: 'საათი',
    creator_activityEndsAt: 'ეს აქტივობა დასრულდება',
    creator_qStory: 'მოგვიყევით ამ ეტაპის შესახებ.',
    creator_qStoryPlaceholder: 'აღწერეთ განწყობა, გემოები და ისტორია, რასაც სტუმრები განიცდიან...',
    creator_qPhoto: 'დაამატეთ ფოტო ამ მომენტის ვიზუალიზაციისთვის.',
    creator_chooseVisual: 'აირჩიეთ ფოტო',
    creator_captivateSubtext: 'შთააგონეთ სტუმრები ავთენტური ფოტოებით',
    creator_addToTimeline: 'განრიგში დამატება',

    step3_1_heading: 'ლოჯისტიკა და ფასი',
    step3_1_subtitle: 'ფასი და ჯგუფის ზომა',
    maxGroupSize: 'მაქსიმალური სტუმრები',
    perGuest: 'ერთ სტუმარზე',
    groupSet: 'მთლიან ჯგუფზე',

    step3_2_heading: 'დრო და ადგილი',
    step3_2_subtitle: 'ხელმისაწვდომობა და ზუსტი ლოკაცია.',
    earliestStart: 'უადრესი დაწყება',
    latestStart: 'უგვიანესი დაწყება',
    selectRegionPrompt: 'აირჩიეთ რეგიონი...',
    cityVillage: 'ქალაქი / სოფელი',
    cityPlaceholder: 'მაგ. თელავი',
    exactAddress: 'ზუსტი მისამართი',
    addressPlaceholder: 'მაგ. ვაჟა-ფშაველას ქ. 5...',
    pinLocationBadge: 'მონიშნეთ რუკაზე',
    locatingNow: 'მიმდინარეობს ძიება...',
    locationPinned: 'ლოკაცია მონიშნულია',

    step3_3_heading: 'ჯავშნის პროტოკოლი',
    step3_3_subtitle: 'როგორ იღებთ სტუმრების ჯავშნებს.',
    protocolInstantTitle: 'მომენტალური ჯავშანი',
    protocolInstantDesc: 'სტუმრები ჯავშნიან მომენტალურად, თქვენი დასტურის ლოდინის გარეშე.',
    protocolRequestTitle: 'ჯავშანი მოთხოვნით',
    protocolRequestDesc: 'სტუმრები გიგზავნიან მოთხოვნას, რომელსაც თავად ადასტურებთ.',

    step3_4_heading: 'გაუქმების პოლიტიკა',
    step3_4_subtitle: 'განსაზღვრეთ თანხის დაბრუნების პირობები გაუქმებისას.',
    policyFlexibleTitle: 'მოქნილი',
    policyFlexibleDesc: 'სრული ანაზღაურება ტურის დაწყებამდე 24 საათით ადრე გაუქმებისას.',
    policyModerateTitle: 'ზომიერი',
    policyModerateDesc: 'სრული ანაზღაურება ტურის დაწყებამდე 48 საათით ადრე გაუქმებისას.',
    policyStrictTitle: 'მკაცრი',
    policyStrictDesc: 'სრული ანაზღაურება მხოლოდ ტურის დაწყებამდე 7 დღით ადრე გაუქმებისას.',

    step4_0_heading: 'ვიზუალური მხარე',
    step4_0_subtitle: 'მთავარი ფოტო და გალერეა',
    mainCover: 'მთავარი გარეკანი',
    uploadHeroImage: 'ატვირთეთ მთავარი ფოტო',
    changePhoto: 'ფოტოს შეცვლა',
    galleryLabel: 'გალერეა (მაქს. 5 ფოტო)',

    calendarTitle: 'განსაზღვრეთ მიღების განრიგი',
    calendarDesc: 'მონიშნეთ თარიღები დასაჯავშნად',

    step4_2_heading: 'მზად ხართ გამოსაქვეყნებლად?',
    step4_2_subtitle: 'გადაამოწმეთ მონაცემები და გააცანით თქვენი ტური მსოფლიოს.',
    untitledExperience: 'უსათაურო ტური',
    personUnit: 'სტუმარი',
    groupUnit: 'ჯგუფი',
    maxSuffix: 'მაქს.',
    dayUnit: 'დღე',
    daysUnit: 'დღე',
    termsTitle: 'წესები და პირობები',
    termsText: 'გამოქვეყნებით თქვენ ეთანხმებით სტუმრების მიღებას შერჩეულ თარიღებში და ჩვენი საზოგადოების ხარისხის სტანდარტების დაცვას.',

    foodPairingTitle: 'კერძების შეხამება',
    featuresTitle: 'გამოცდილების მახასიათებლები',
    selectRegionTitle: 'აირჩიეთ რეგიონი',
    selectRegionSubtitle: 'აირჩიეთ რეგიონი, სადაც ატარებთ ამ გამოცდილებას',
    selectMethodTitle: 'აირჩიეთ მეთოდი',
    selectMethodSubtitle: 'აირჩიეთ ღვინის დაყენების მეთოდი'
  },

  ru: {
    previous: 'Назад',
    next: 'Далее',
    publish: 'Опубликовать',
    saveChanges: 'Сохранить',
    done: 'Готово',
    close: 'Закрыть',

    heroTitle: 'Создавайте выдающийся опыт.',
    heroDesc: 'Присоединяйтесь к эксклюзивному сообществу сомелье. Делитесь своими историческими погребами, редкими винами и глубокими знаниями с путешественниками со всего мира.',
    getStarted: 'НАЧАТЬ',

    step1_0_heading: 'Для начала заложим основу.',
    step1_0_subtitle: 'Как называется ваш тур и что делает его особенным?',
    step1_0_titleLabel: 'Название тура',
    step1_0_titlePlaceholder: 'напр., Дегустация вин из квеври на закате',
    step1_0_descLabel: 'Краткое описание',
    step1_0_descPlaceholder: 'Опишите атмосферу, вина и неповторимые впечатления, которые вы дарите...',

    step1_1_heading: 'Категория тура',
    step1_1_subtitle: 'Выберите основную категорию, подходящую вашему туру.',

    winesInFlight: 'Вина в сете',
    yourTastingFlight: 'Дегустационный сет',
    emptyFlightPrompt: 'Добавьте первое вино в дегустационный сет',

    step2_0_heading: 'Происхождение вина',
    step2_0_subtitle: 'Название, цвет, регион и год урожая',
    wineNameLabel: 'Название вина',
    wineNamePlaceholder: 'напр., Саперави Резерв',
    colorRed: 'Красное',
    colorAmber: 'Янтарное',
    colorWhite: 'Белое',
    colorRose: 'Розовое',
    regionLabel: 'Регион',
    regionPlaceholder: 'напр., Кахетия',
    yearLabel: 'Год урожая',
    addToFlight: '+ Добавить в дегустационный сет',

    wineLabel: 'Вино',
    ofLabel: 'из',
    step2_1_heading: 'Вкус и характер',
    step2_1_subtitle: 'Метод, плотность и дегустационные заметки',
    methodLabel: 'Метод',
    alcoholLabel: 'Алкоголь %',
    bodyIntensityLabel: 'Плотность тела',
    bodyLight: 'Легкое',
    bodyFull: 'Полнотелое',
    tastingNotesLabel: 'Дегустационные заметки',
    tastingNotesPlaceholder: 'Опишите ароматы, текстуру и послевкусие...',
    noWinesAdded: 'Вина пока не добавлены в сет.',
    goBackAddWine: 'Пожалуйста, вернитесь назад и добавьте хотя бы одно вино.',

    step2_2_menuHeading: 'Что сегодня в меню?',
    step2_2_menuSubtitle: 'Выберите гастрономические пары для гостей.',
    dishLabel: 'Блюдо',
    dishStoryHeading: (name) => `Расскажите о сочетании с ${name}.`,
    dishLogicPlaceholder: 'напр., Солоноватость выдержанного сулугуни создает яркий контраст с кислотностью вина...',
    gastronomyCourse: 'Гастрономический курс',

    step2_3_heading: 'Специфика тура',
    step2_3_subtitle: 'Особенности и правила.',
    highlightsLabel: 'Особенности',
    privateAccess: 'Приватный доступ',
    wheelchairAccessible: 'Доступно для колясок',
    luggagePolicy: 'Правила багажа',
    luggageNone: 'без багажа',
    luggageSmallBags: 'ручная кладь',
    luggageNoLuggage: 'без багажа',
    luggageLimited: 'ограниченно',

    step2_4_heading: 'Бутиковая атмосфера',
    step2_4_subtitle: 'Определите атмосферу и обстановку.',
    ambianceLabel: 'Описание атмосферы',
    ambiancePlaceholder: 'Опишите атмосферу в нескольких словах...',

    step3_0_heading: 'Программа тура',
    step3_0_subtitle: 'Спланируйте хронологию тура.',
    addNextStep: 'Добавить этап',
    untitledStep: 'Этап без названия',
    noTimeSet: 'Время не указано',

    creator_qTitle: 'Как называется эта активность?',
    creator_qTitlePlaceholder: 'напр., Тур по погребу с редкими винами',
    creator_qTime: 'Когда начало и сколько времени займет?',
    creator_startTime: 'Время начала',
    creator_selectTime: 'Выберите время',
    creator_duration: 'Длительность',
    creator_hours: 'ч.',
    creator_activityEndsAt: 'Эта активность завершится в',
    creator_qStory: 'Расскажите об этом моменте.',
    creator_qStoryPlaceholder: 'Опишите настроение, вкусы и историю, которую узнают гости...',
    creator_qPhoto: 'Добавьте фото этого момента.',
    creator_chooseVisual: 'Выберите фото',
    creator_captivateSubtext: 'Вдохновите гостей настоящими кадрами',
    creator_addToTimeline: 'Добавить в программу',

    step3_1_heading: 'Логистика и стоимость',
    step3_1_subtitle: 'Цены и вместимость',
    maxGroupSize: 'Максимум гостей',
    perGuest: 'За гостя',
    groupSet: 'За группу',

    step3_2_heading: 'Время и место',
    step3_2_subtitle: 'Доступность и точное местоположение.',
    earliestStart: 'Самое раннее начало',
    latestStart: 'Самое позднее начало',
    selectRegionPrompt: 'Выберите регион...',
    cityVillage: 'Город / Село',
    cityPlaceholder: 'напр., Телави',
    exactAddress: 'Точный адрес',
    addressPlaceholder: 'напр., ул. Важа-Пшавела 5...',
    pinLocationBadge: 'Указать на карте',
    locatingNow: 'Определение...',
    locationPinned: 'Точка установлена',

    step3_3_heading: 'Способ бронирования',
    step3_3_subtitle: 'Как вы подтверждаете бронирования гостей.',
    protocolInstantTitle: 'Мгновенное бронирование',
    protocolInstantDesc: 'Гости бронируют сразу, без ожидания подтверждения.',
    protocolRequestTitle: 'Бронирование по запросу',
    protocolRequestDesc: 'Гости отправляют запрос, который вы одобряете вручную.',

    step3_4_heading: 'Правила отмены',
    step3_4_subtitle: 'Условия возврата средств при отмене.',
    policyFlexibleTitle: 'Гибкие',
    policyFlexibleDesc: 'Полный возврат при отмене за 24 часа до начала.',
    policyModerateTitle: 'Умеренные',
    policyModerateDesc: 'Полный возврат при отмене за 48 часов до начала.',
    policyStrictTitle: 'Строгие',
    policyStrictDesc: 'Полный возврат только при отмене за 7 дней до начала.',

    step4_0_heading: 'Визуальное оформление',
    step4_0_subtitle: 'Главное фото и портфолио',
    mainCover: 'Главное фото',
    uploadHeroImage: 'Загрузить главное фото',
    changePhoto: 'Изменить фото',
    galleryLabel: 'Галерея (макс. 5 фото)',

    calendarTitle: 'Расписание приема гостей',
    calendarDesc: 'Нажмите, чтобы открыть даты для бронирования',

    step4_2_heading: 'Готовы к публикации?',
    step4_2_subtitle: 'Проверьте данные и опубликуйте ваш тур.',
    untitledExperience: 'Тур без названия',
    personUnit: 'гость',
    groupUnit: 'группа',
    maxSuffix: 'макс.',
    dayUnit: 'день',
    daysUnit: 'дн.',
    termsTitle: 'Условия и положения',
    termsText: 'Публикуя тур, вы соглашаетесь принимать гостей в выбранные даты и соблюдать стандарты качества нашего сообщества.',

    foodPairingTitle: 'Гастрономические пары',
    featuresTitle: 'Особенности винного тура',
    selectRegionTitle: 'Выберите регион',
    selectRegionSubtitle: 'Выберите регион проведения тура',
    selectMethodTitle: 'Выберите метод',
    selectMethodSubtitle: 'Выберите метод производства вина'
  }
};

export const getLocalizedExperienceTypes = (lang: Language) => {
  const map: Record<Language, Record<string, { label: string; subtext: string }>> = {
    en: {
      'Wine Tastings': { label: 'Wine Tastings', subtext: 'Heritage & Tasting' },
      'Cellar Tours': { label: 'Cellar Tours', subtext: 'Barrels & History' },
      'Vineyard Walks': { label: 'Vineyard Walks', subtext: 'Nature & Terroir' },
      'Culinary Experiences': { label: 'Culinary Experiences', subtext: 'Food & Flavors' },
      'Private Feasts': { label: 'Private Feasts', subtext: 'Supra Traditions' },
      'Historical Tours': { label: 'Historical Tours', subtext: 'Culture & Sites' },
      'Masterclasses': { label: 'Masterclasses', subtext: 'Artisan Crafts' },
      'Logistics': { label: 'Logistics', subtext: 'City-to-City' }
    },
    ka: {
      'Wine Tastings': { label: 'ღვინის დეგუსტაცია', subtext: 'ტრადიცია და გემო' },
      'Cellar Tours': { label: 'მარნის ტურები', subtext: 'კასრები და ისტორია' },
      'Vineyard Walks': { label: 'ვენახში გასეირნება', subtext: 'ბუნება და ტერუარი' },
      'Culinary Experiences': { label: 'კულინარიული გამოცდილება', subtext: 'კერძები და არომატები' },
      'Private Feasts': { label: 'კერძო სუფრა', subtext: 'სუფრის ტრადიციები' },
      'Historical Tours': { label: 'ისტორიული ტურები', subtext: 'კულტურა და ადგილები' },
      'Masterclasses': { label: 'მასტერკლასები', subtext: 'ოსტატობა და ხელობა' },
      'Logistics': { label: 'ტრანსფერი და ლოჯისტიკა', subtext: 'ქალაქებს შორის' }
    },
    ru: {
      'Wine Tastings': { label: 'Дегустация вин', subtext: 'Традиции и дегустация' },
      'Cellar Tours': { label: 'Винные погреба', subtext: 'Бочки и история' },
      'Vineyard Walks': { label: 'Прогулки по виноградникам', subtext: 'Природа и терруар' },
      'Culinary Experiences': { label: 'Кулинарный опыт', subtext: 'Блюда и ароматы' },
      'Private Feasts': { label: 'Частное застолье', subtext: 'Традиции застолья' },
      'Historical Tours': { label: 'Исторические туры', subtext: 'Культура и достопримечательности' },
      'Masterclasses': { label: 'Мастер-классы', subtext: 'Мастерство и ремесло' },
      'Logistics': { label: 'Логистика', subtext: 'Между городами' }
    }
  };

  const icons: Record<string, string> = {
    'Wine Tastings': 'wine_bar',
    'Cellar Tours': 'door_front',
    'Vineyard Walks': 'park',
    'Culinary Experiences': 'restaurant',
    'Private Feasts': 'groups',
    'Historical Tours': 'account_balance',
    'Masterclasses': 'school',
    'Logistics': 'commute'
  };

  const order = ['Wine Tastings', 'Cellar Tours', 'Vineyard Walks', 'Culinary Experiences', 'Private Feasts', 'Historical Tours', 'Masterclasses', 'Logistics'];
  const cur = map[lang] || map.en;

  return order.map(id => ({
    id,
    label: cur[id]?.label || id,
    subtext: cur[id]?.subtext || '',
    icon: icons[id] || 'wine_bar'
  }));
};

export const getLocalizedFoodPairings = (lang: Language) => {
  const map: Record<Language, Record<string, { label: string; tags: string[] }>> = {
    en: {
      cheese: { label: 'Cheese Board', tags: ['Salty', 'Rich', 'Creamy'] },
      dinner: { label: 'Full Dinner', tags: ['Savory', 'Hearty', 'Traditional'] },
      snacks: { label: 'Local Snacks', tags: ['Crunchy', 'Salty', 'Authentic'] },
      chocolate: { label: 'Chocolate', tags: ['Sweet', 'Rich', 'Velvety'] },
      dried: { label: 'Dried Fruits & Nuts', tags: ['Sweet', 'Nutty', 'Natural'] },
      seasonal: { label: 'Seasonal Fruits', tags: ['Fresh', 'Sweet', 'Juicy'] }
    },
    ka: {
      cheese: { label: 'ყველის დაფა', tags: ['მარილიანი', 'მდიდარი', 'ნაზი'] },
      dinner: { label: 'სრული ვახშამი', tags: ['ნაყროვანი', 'ტრადიციული', 'არომატული'] },
      snacks: { label: 'ადგილობრივი ხემსი', tags: ['ხრაშუნა', 'მარილიანი', 'ავთენტური'] },
      chocolate: { label: 'შოკოლადი', tags: ['ტკბილი', 'მდიდარი', 'ხავერდოვანი'] },
      dried: { label: 'ჩირი და კაკლეული', tags: ['ტკბილი', 'ნატურალური', 'მკვებავი'] },
      seasonal: { label: 'სეზონური ხილი', tags: ['ახალი', 'ტკბილი', 'წვნიანი'] }
    },
    ru: {
      cheese: { label: 'Сырная тарелка', tags: ['Соленый', 'Насыщенный', 'Нежный'] },
      dinner: { label: 'Полноценный ужин', tags: ['Сытный', 'Традиционный', 'Ароматный'] },
      snacks: { label: 'Местные закуски', tags: ['Хрустящие', 'Соленые', 'Аутентичные'] },
      chocolate: { label: 'Шоколад', tags: ['Сладкий', 'Насыщенный', 'Бархатный'] },
      dried: { label: 'Сухофрукты и орехи', tags: ['Сладкие', 'Ореховые', 'Натуральные'] },
      seasonal: { label: 'Сезонные фрукты', tags: ['Свежие', 'Сладкие', 'Сочные'] }
    }
  };

  const keys = ['cheese', 'dinner', 'snacks', 'chocolate', 'dried', 'seasonal'];
  const cur = map[lang] || map.en;

  return keys.map(id => ({
    id,
    label: cur[id]?.label || id,
    tags: cur[id]?.tags || []
  }));
};

export const getLocalizedFeatures = (lang: Language) => {
  const map: Record<Language, Record<string, string>> = {
    en: {
      organic: 'Organic',
      family: 'Family Owned',
      view: 'Scenic View',
      history: 'Historical',
      award: 'Award Winning'
    },
    ka: {
      organic: 'ბიო / ორგანული',
      family: 'საოჯახო მარანი',
      view: 'პანორამული ხედი',
      history: 'ისტორიული',
      award: 'დაჯილდოებული'
    },
    ru: {
      organic: 'Органическое',
      family: 'Семейное хозяйство',
      view: 'Живописный вид',
      history: 'Историческое',
      award: 'Награжденное'
    }
  };

  const keys = ['organic', 'family', 'view', 'history', 'award'];
  const cur = map[lang] || map.en;

  return keys.map(id => ({
    id,
    label: cur[id] || id
  }));
};

export const getLocalizedAtmosphereOptions = (lang: Language): string[] => {
  const map: Record<Language, string[]> = {
    en: ['Historic', 'Modern', 'Cozy', 'Traditional', 'Panoramic View', 'Underground', 'Quiet', 'Lively', 'Boutique'],
    ka: ['ისტორიული', 'თანამედროვე', 'მყუდრო', 'ტრადიციული', 'პანორამული ხედი', 'მიწისქვეშა', 'მშვიდი', 'ცოცხალი', 'ბუტიკური'],
    ru: ['Историческая', 'Современная', 'Уютная', 'Традиционная', 'Панорамный вид', 'Подземная', 'Тихая', 'Оживленная', 'Бутиковая']
  };

  return map[lang] || map.en;
};

export const getLocalizedMethods = (lang: Language) => {
  const map: Record<Language, Array<{ id: string; name: string; desc: string }>> = {
    en: [
      { id: 'Classic Method', name: 'Classic Method', desc: 'Traditional bottle fermentation method' },
      { id: 'Qvevri', name: 'Qvevri', desc: 'Fermented in traditional Georgian clay vessels' },
      { id: 'Oak Aged', name: 'Oak Aged', desc: 'Matured in oak barrels for rich structure' },
      { id: 'Stainless Steel', name: 'Stainless Steel', desc: 'Fermented in tanks for fresh & crisp character' }
    ],
    ka: [
      { id: 'Classic Method', name: 'კლასიკური მეთოდი', desc: 'ტრადიციული ბოთლში მეორადი დუღილის მეთოდი' },
      { id: 'Qvevri', name: 'ქვევრი', desc: 'დაყენებული ტრადიციულ ქართულ ქვევრში' },
      { id: 'Oak Aged', name: 'მუხაში დაძველებული', desc: 'დაძველებულია მუხის კასრებში მდიდარი სტრუქტურისთვის' },
      { id: 'Stainless Steel', name: 'უჟანგავი ფოლადი', desc: 'დაყენებული ცისტერნებში ხალასი და ცოცხალი ხასიათისთვის' }
    ],
    ru: [
      { id: 'Classic Method', name: 'Классический метод', desc: 'Традиционный метод брожения в бутылках' },
      { id: 'Qvevri', name: 'Квеври', desc: 'Брожение в традиционных грузинских квеври' },
      { id: 'Oak Aged', name: 'Выдержанное в дубе', desc: 'Выдержка в дубовых бочках для богатой структуры' },
      { id: 'Stainless Steel', name: 'Нержавеющая сталь', desc: 'Брожение в резервуарах для свежего характера' }
    ]
  };

  return map[lang] || map.en;
};
