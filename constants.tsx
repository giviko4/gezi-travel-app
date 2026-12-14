import { Tour, Booking, PaymentMethod, Transaction, BusinessSpot, Voucher } from './types';

export const FALLBACK_IMAGE = 'https://picsum.photos/seed/tour/800/600';

export const MOCK_GUIDES: any[] = [];
export const MOCK_TOURS: Tour[] = [];
export const MOCK_SPOTS: BusinessSpot[] = [];
export const MOCK_BOOKINGS: Booking[] = [];
export const MOCK_VOUCHERS: Voucher[] = [];
export const MOCK_PAYMENT_METHODS: PaymentMethod[] = [];
export const MOCK_TRANSACTIONS: Transaction[] = [];

export const GEORGIA_REGIONS: Record<string, string[]> = {
    'Tbilisi': ['Tbilisi'],
    'Kakheti': ['Telavi', 'Kvareli', 'Signagi', 'Sagarejo', 'Gurjaani', 'Lagodekhi', 'Akhmeta', 'Dedoplistskaro'],
    'Adjara': ['Batumi', 'Kobuleti', 'Khelvachauri', 'Chakvi', 'Sarpi', 'Gonio', 'Keda', 'Shuakhevi', 'Khulo'],
    'Imereti': ['Kutaisi', 'Tskaltubo', 'Zestafoni', 'Samtredia', 'Khoni', 'Baghdati', 'Vani', 'Terjola', 'Tkibuli', 'Chiatura', 'Sachkhere'],
    'Mtskheta-Mtianeti': ['Mtskheta', 'Dusheti', 'Stepantsminda (Kazbegi)', 'Gudauri', 'Tianeti'],
    'Samtskhe-Javakheti': ['Akhaltsikhe', 'Borjomi', 'Bakuriani', 'Akhalkalaki', 'Ninotsminda', 'Adigeni', 'Aspindza'],
    'Samegrelo-Zemo Svaneti': ['Zugdidi', 'Poti', 'Mestia', 'Senaki', 'Martvili', 'Khobi', 'Tsalenjikha', 'Chkhorotsku', 'Abasha'],
    'Shida Kartli': ['Gori', 'Kaspi', 'Kareli', 'Khashuri'],
    'Kvemo Kartli': ['Rustavi', 'Marneuli', 'Bolnisi', 'Gardabani', 'Dmanisi', 'Tsalka', 'Tetritskaro'],
    'Guria': ['Ozurgeti', 'Lanchkhuti', 'Chokhatauri', 'Ureki', 'Shekvetili'],
    'Racha-Lechkhumi & Kvemo Svaneti': ['Ambrolauri', 'Oni', 'Tsageri', 'Lentekhi']
};

export const GEORGIA_CITY_COORDS: Record<string, { lat: number; lng: number }> = {
    'Tbilisi': { lat: 41.7151, lng: 44.8271 },
    'Telavi': { lat: 41.9194, lng: 45.4731 },
    'Kvareli': { lat: 41.9414, lng: 45.8144 },
    'Signagi': { lat: 41.6167, lng: 45.9189 },
    'Stepantsminda (Kazbegi)': { lat: 42.6567, lng: 44.6433 },
    'Gudauri': { lat: 42.4764, lng: 44.4789 },
    'Mtskheta': { lat: 41.8442, lng: 44.7214 },
    'Batumi': { lat: 41.6434, lng: 41.6359 },
    'Borjomi': { lat: 41.8389, lng: 43.3792 },
    'Kutaisi': { lat: 42.2662, lng: 42.7180 },
    'Bakuriani': { lat: 41.7497, lng: 43.5333 },
    'Mestia': { lat: 43.0450, lng: 42.7317 },
    'Zugdidi': { lat: 42.5081, lng: 41.8708 },
    'Gori': { lat: 41.9842, lng: 44.1158 },
    'Rustavi': { lat: 41.5478, lng: 44.9814 },
    'Signagi ': { lat: 41.6167, lng: 45.9189 },
    'Ozurgeti': { lat: 41.9269, lng: 41.9914 },
    'Ananuri': { lat: 42.1643, lng: 44.7046 }, // Popular stop
    'Ambrolauri': { lat: 42.5217, lng: 43.1461 },
    'Akhaltsikhe': { lat: 41.6389, lng: 42.9861 },
};

export const EXPERIENCE_CATEGORIES = [
  'Wine Tastings',
  'Cellar Tours',
  'Vineyard Walks',
  'Culinary Experiences',
  'Private Feasts',
  'Historical Tours',
  'Masterclasses',
  'Logistics'
];
