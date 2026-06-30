import React from 'react';
import SommelierExperienceDetail from './views/SommelierExperienceDetail';

const placeholderExperience = {
  id: 'somm-1',
  title: 'The Soul of Georgian Wine',
  heroImage: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&q=80&w=1200',
  narrative: 'Journey through the ancient traditions of Georgian winemaking in the heart of Kakheti. This private experience invites you to explore the unique Qvevri method, tasting rare vintages directly from the cellar, guided by a master sommelier who has dedicated their life to preserving these ancestral techniques.',
  price: 150,
  duration: '3 Hours',
  wines: [
    {
      name: 'Saperavi Reserve',
      region: 'Kakheti',
      year: '2019',
      method: 'Qvevri',
      notes: 'Deep dark fruit, hints of black pepper and tobacco.',
      body: 5
    },
    {
      name: 'Rkatsiteli Amber',
      region: 'Kakheti',
      year: '2021',
      method: 'Qvevri',
      notes: 'Apricot, dried honey, and subtle tannins.',
      body: 3
    },
    {
      name: 'Kisi',
      region: 'Kakheti',
      year: '2022',
      method: 'Qvevri',
      notes: 'Floral notes with a crisp, refreshing finish.',
      body: 2
    }
  ],
  gastronomy: ['Artisan Cheese', 'Fresh Bread', 'Walnuts'],
  atmosphere: 'Authentic, Quiet, Historic cellar setting with traditional Georgian hospitality.'
};

const TestSommelierPage: React.FC = () => {
  return (
    <SommelierExperienceDetail 
      experience={placeholderExperience}
      onBack={() => console.log('Back clicked')}
      onBook={() => console.log('Book clicked')}
    />
  );
};

export default TestSommelierPage;
