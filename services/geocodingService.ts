
export const reverseGeocode = async (lat: number, lng: number) => {
  try {
    // Using BigDataCloud for reverse geocoding as it has better CORS support for browser requests
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
    );
    
    if (!response.ok) throw new Error('Geocoding request failed');
    
    const data = await response.json();
    
    // BigDataCloud response mapping:
    // city: data.city
    // region: data.principalSubdivision (e.g., Kakheti)
    
    const city = data.city || data.locality || '';
    const region = data.principalSubdivision || '';
    
    return { city, region };
  } catch (error) {
    console.error('Reverse geocoding failed:', error);
    return { city: '', region: '' };
  }
};
