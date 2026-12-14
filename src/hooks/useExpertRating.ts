import { useEffect, useState } from 'react';
import { supabase } from '../../supabase';

export function useExpertRating(expertId: string, baseRating: number = 5.0, baseReviewCount: number = 1) {
  const [rating, setRating] = useState(baseRating);
  const [reviewCount, setReviewCount] = useState(baseReviewCount);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchRating() {
      try {
        // 1. Get tours/spots owned by expert
        const [toursRes, spotsRes] = await Promise.all([
          supabase.from('tours').select('id').eq('guide_id', expertId),
          supabase.from('business_spots').select('id').eq('owner_id', expertId)
        ]);

        const tourIds = toursRes.data?.map(t => t.id) || [];
        const spotIds = spotsRes.data?.map(s => s.id) || [];

        // 2. Fetch reviews
        let orConditions = [];
        if (tourIds.length > 0) orConditions.push(`tour_id.in.(${tourIds.map(id => `"${id}"`).join(',')})`);
        if (spotIds.length > 0) orConditions.push(`business_spot_id.in.(${spotIds.map(id => `"${id}"`).join(',')})`);
        orConditions.push(`driver_id.eq.${expertId}`);

        const { data: reviews, error } = await supabase
          .from('reviews')
          .select('rating')
          .or(orConditions.join(','));

        if (error) throw error;

        if (reviews && reviews.length > 0) {
          const appSum = reviews.reduce((acc, r) => acc + r.rating, 0);
          const appCount = reviews.length;
          
          const totalSum = (baseRating * baseReviewCount) + appSum;
          const totalCount = baseReviewCount + appCount;
          
          setRating(totalSum / totalCount);
          setReviewCount(totalCount);
        } else {
          setRating(baseRating);
          setReviewCount(baseReviewCount);
        }
      } catch (err) {
        console.error('Error fetching expert rating:', err);
      } finally {
        setLoading(false);
      }
    }

    if (expertId) {
      fetchRating();
    }
  }, [expertId, baseRating, baseReviewCount]);

  return { rating, reviewCount, loading };
}
