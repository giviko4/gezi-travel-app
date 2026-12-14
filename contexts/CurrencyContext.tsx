import React, { createContext, useContext, useState, useEffect } from 'react';

type Currency = 'GEL' | 'USD' | 'EUR' | 'RUB';

interface CurrencyContextType {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  convertPrice: (priceGEL: number) => number;
  rates: Record<Currency, number> | null;
  loading: boolean;
  error: string | null;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrency] = useState<Currency>(() => {
    return (localStorage.getItem('preferredCurrency') as Currency) || 'GEL';
  });
  const [rates, setRates] = useState<Record<Currency, number> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('preferredCurrency', currency);
  }, [currency]);

  useEffect(() => {
    const fetchRates = async () => {
      const cached = localStorage.getItem('exchangeRates');
      const cachedTime = localStorage.getItem('exchangeRatesTime');

      if (cached && cachedTime && Date.now() - parseInt(cachedTime) < 24 * 60 * 60 * 1000) {
        setRates(JSON.parse(cached));
        setLoading(false);
        return;
      }

      try {
        const response = await fetch('https://v6.exchangerate-api.com/v6/1491e4d1c0a9352cff2e0577/latest/GEL');
        if (!response.ok) throw new Error('Failed to fetch rates');
        const data = await response.json();
        
        const newRates = {
          GEL: 1,
          USD: data.conversion_rates.USD,
          EUR: data.conversion_rates.EUR,
          RUB: data.conversion_rates.RUB,
        };

        setRates(newRates);
        localStorage.setItem('exchangeRates', JSON.stringify(newRates));
        localStorage.setItem('exchangeRatesTime', Date.now().toString());
      } catch (err) {
        setError('Failed to fetch exchange rates');
        setRates({ GEL: 1, USD: 0.37, EUR: 0.34, RUB: 34.5 }); // Fallback
      } finally {
        setLoading(false);
      }
    };

    fetchRates();
  }, []);

  const convertPrice = (priceGEL: number) => {
    if (!rates) return priceGEL;
    return priceGEL * rates[currency];
  };

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, convertPrice, rates, loading, error }}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error('useCurrency must be used within a CurrencyProvider');
  return context;
};
