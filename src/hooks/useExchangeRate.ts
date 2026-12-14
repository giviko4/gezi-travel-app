import { useCurrency } from '../../contexts/CurrencyContext';

export const useExchangeRate = () => {
  const { convertPrice, currency } = useCurrency();
  const currencySymbol = currency === 'GEL' ? '₾' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₽';
  return { convertPrice, currency, currencySymbol };
};
