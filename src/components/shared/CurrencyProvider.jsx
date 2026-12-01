import { useToast } from "@/components/ui/use-toast";
import { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";

const CURRENCIES = [
  { code: "NGN", symbol: "₦", name: "Nigerian Naira", rate: 1 },
  { code: "USD", symbol: "$", name: "US Dollar", rate: null },
  { code: "EUR", symbol: "€", name: "Euro", rate: null },
  { code: "GBP", symbol: "£", name: "British Pound", rate: null },
];

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const { toast } = useToast();
  const currencyRequest = useRef(0);
  const [currencyCode, setCurrencyCode] = useState("NGN");
  const [rates, setRates] = useState({ NGN: 1 });

  const changeCurrency = useCallback(async code => {
    const requestId = ++currencyRequest.current;
    if (!CURRENCIES.some(currency => currency.code === code)) return false;
    if (code === 'NGN' || rates[code]) { setCurrencyCode(code); localStorage.setItem('tanner-display-currency', code); return true; }
    try {
      const result = await base44.integrations.Core.GetExchangeRate(code);
      if (!Number.isFinite(Number(result?.rate)) || Number(result.rate) <= 0) throw new Error('Exchange rate unavailable');
      setRates(previous=>({...previous,[code]:Number(result.rate)}));
      if(requestId === currencyRequest.current) { setCurrencyCode(code); localStorage.setItem('tanner-display-currency', code); return true; }
      return false;
    } catch {
      if(requestId === currencyRequest.current) toast({ title: 'Exchange rate unavailable', description: 'The current display currency has been kept.', variant: 'destructive' });
      return false;
    }
  }, [rates,toast]);
  useEffect(() => { const saved = localStorage.getItem('tanner-display-currency'); if (saved) changeCurrency(saved); }, [changeCurrency]);

  const currency = CURRENCIES.find(c => c.code === currencyCode) || CURRENCIES[0];
  const rate = rates[currencyCode] || 1;

  const fmt = useCallback((valueInNGN, decimals = 0) => {
    if (valueInNGN == null || isNaN(valueInNGN)) return "—";
    const converted = valueInNGN * rate;
    return `${currency.symbol}${converted.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
  }, [currency, rate]);

  return (
    <CurrencyContext.Provider value={{ currency, currencies: CURRENCIES, currencyCode, changeCurrency, fmt, symbol: currency.symbol, rate }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used within CurrencyProvider");
  return ctx;
}
