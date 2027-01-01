import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';

export interface CurrencyInfo {
    code: string;
    symbol: string;
    country: string;
}

const DEFAULT_CURRENCY: CurrencyInfo = {
    code: 'EUR',
    symbol: '€',
    country: 'IT'
};

export const SUPPORTED_CURRENCIES = [
    { code: 'EUR', symbol: '€', name: 'Euro' },
    { code: 'INR', symbol: '₹', name: 'Indian Rupee' }
];

const COUNTRY_TO_CURRENCY: Record<string, string> = {
    IN: 'INR',
};

const SYMBOL_MAP: Record<string, string> = {
    EUR: '€',
    INR: '₹',
};

// Used only until a live or previously saved rate is available.
const FALLBACK_RATES: Record<string, number> = {
    EUR: 1,
    INR: 99,
};

const IP_CACHE_KEY = 'userIpCountry_v1';
const CURRENCY_CACHE_KEY = 'userCurrency_v3';

interface CurrencyContextType {
    currency: CurrencyInfo;
    detectedCountry: string;
    isIndianIp: boolean;
    isLoading: boolean;
    formatPrice: (amount: number, fromCurrency?: string, forceCurrency?: string) => string;
    getPaymentDetails: (amountInEUR: number, targetCurrency?: string) => { amount: number, currency: string };
    setManualCurrency: (code: string) => void;
    rates: Record<string, number>;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export function CurrencyProvider({ children }: { children: ReactNode }) {
    const [currency, setCurrency] = useState<CurrencyInfo>(DEFAULT_CURRENCY);
    const [detectedCountry, setDetectedCountry] = useState<string>(DEFAULT_CURRENCY.country);
    const [isLoading, setIsLoading] = useState(true);
    const [rates, setRates] = useState<Record<string, number>>({});

    const setManualCurrency = useCallback((code: string) => {
        const found = SUPPORTED_CURRENCIES.find(c => c.code === code);
        const newCurrency = {
            code: code,
            symbol: found?.symbol || SYMBOL_MAP[code] || '',
            country: 'MANUAL'
        };
        setCurrency(newCurrency);
        const payload = JSON.stringify({
            data: newCurrency,
            timestamp: Date.now(),
            isManual: true
        });
        localStorage.setItem(CURRENCY_CACHE_KEY, payload);
        sessionStorage.setItem(CURRENCY_CACHE_KEY, payload);
    }, []);

    useEffect(() => {
        const detectCurrencyAndIp = async () => {
            try {
                // 1. Check caches for manual display currency override vs IP country
                let cachedCurrency: CurrencyInfo | null = null;
                let cachedCountryCode: string | null = null;

                const readCached = (storage: Storage, key: string) => {
                    const raw = storage.getItem(key);
                    if (!raw) return null;
                    try {
                        return JSON.parse(raw);
                    } catch {
                        return null;
                    }
                };

                const sessionIp = readCached(sessionStorage, IP_CACHE_KEY);
                if (sessionIp?.countryCode && typeof sessionIp.countryCode === 'string') {
                    cachedCountryCode = sessionIp.countryCode;
                } else {
                    const localIp = readCached(localStorage, IP_CACHE_KEY);
                    if (
                        localIp?.countryCode &&
                        typeof localIp.countryCode === 'string' &&
                        Date.now() - (localIp.timestamp || 0) < 24 * 60 * 60 * 1000
                    ) {
                        cachedCountryCode = localIp.countryCode;
                        sessionStorage.setItem(IP_CACHE_KEY, JSON.stringify(localIp));
                    }
                }

                const sessionCurr = readCached(sessionStorage, CURRENCY_CACHE_KEY);
                if (sessionCurr?.data) {
                    cachedCurrency = sessionCurr.data;
                } else {
                    const localCurr = readCached(localStorage, CURRENCY_CACHE_KEY);
                    if (
                        localCurr?.data &&
                        Date.now() - (localCurr.timestamp || 0) < 24 * 60 * 60 * 1000
                    ) {
                        cachedCurrency = localCurr.data;
                        sessionStorage.setItem(CURRENCY_CACHE_KEY, JSON.stringify(localCurr));
                    }
                }

                if (cachedCountryCode) {
                    setDetectedCountry(cachedCountryCode);
                    if (cachedCurrency) {
                        setCurrency(cachedCurrency);
                    } else {
                        const code = COUNTRY_TO_CURRENCY[cachedCountryCode] || 'EUR';
                        setCurrency({
                            code,
                            symbol: SYMBOL_MAP[code] || code,
                            country: cachedCountryCode,
                        });
                    }
                    return;
                }

                // 2. Sequential IP geolocation waterfall matching italostudy.com/pricing (4s timeout each)
                const fetchWithTimeout = async (url: string): Promise<any> => {
                    const controller = new AbortController();
                    const timer = setTimeout(() => controller.abort(), 4000);
                    try {
                        const res = await fetch(url, { signal: controller.signal });
                        if (!res.ok) throw new Error(`HTTP ${res.status}`);
                        return await res.json();
                    } finally {
                        clearTimeout(timer);
                    }
                };

                const apis: Array<{ url: string; getCode: (d: any) => string | undefined }> = [
                    { url: 'https://api.country.is/', getCode: (d) => d?.country },
                    { url: 'https://ipapi.co/json/', getCode: (d) => d?.country_code },
                    { url: 'https://ipwhois.app/json/', getCode: (d) => d?.country_code },
                ];

                let countryCode: string | undefined;
                for (const api of apis) {
                    try {
                        const data = await fetchWithTimeout(api.url);
                        const code = api.getCode(data);
                        if (code && typeof code === 'string' && code.trim().length === 2) {
                            countryCode = code.trim().toUpperCase();
                            break;
                        }
                    } catch {
                        continue;
                    }
                }

                const resolvedCountry =
                    countryCode ||
                    (navigator.language?.split('-')[1]?.trim().toUpperCase() || 'XX');

                setDetectedCountry(resolvedCountry);
                const ipPayload = JSON.stringify({
                    countryCode: resolvedCountry,
                    timestamp: Date.now(),
                    source: countryCode ? 'ip' : 'navigator',
                });
                if (countryCode) {
                    localStorage.setItem(IP_CACHE_KEY, ipPayload);
                }
                sessionStorage.setItem(IP_CACHE_KEY, ipPayload);

                if (cachedCurrency) {
                    setCurrency(cachedCurrency);
                } else {
                    const currencyCode = COUNTRY_TO_CURRENCY[resolvedCountry] || 'EUR';
                    const currencyInfo: CurrencyInfo = {
                        code: currencyCode,
                        symbol: SYMBOL_MAP[currencyCode] || currencyCode,
                        country: resolvedCountry,
                    };
                    if (countryCode) {
                        const cachePayload = JSON.stringify({
                            data: currencyInfo,
                            timestamp: Date.now(),
                            isManual: false,
                        });
                        localStorage.setItem(CURRENCY_CACHE_KEY, cachePayload);
                        sessionStorage.setItem(CURRENCY_CACHE_KEY, cachePayload);
                    }
                    setCurrency(currencyInfo);
                }
            } catch (error) {
                console.error('Currency/IP detection failed:', error);
                setDetectedCountry(DEFAULT_CURRENCY.country);
                setCurrency(DEFAULT_CURRENCY);
            } finally {
                setIsLoading(false);
            }
        };

        detectCurrencyAndIp();
    }, []);

    useEffect(() => {
        const fetchRates = async () => {
            const cachedRates = localStorage.getItem('exchangeRates');
            if (cachedRates) {
                try {
                    const parsed = JSON.parse(cachedRates);
                    // An old rate is still closer than the fallback while a new one loads.
                    if (parsed.data) setRates(parsed.data);
                    const age = Date.now() - parsed.timestamp;
                    if (parsed.data && age < 1 * 60 * 60 * 1000) return;
                } catch (e) {}
            }

            try {
                const response = await fetch('https://api.exchangerate-api.com/v4/latest/EUR');
                const data = await response.json();
                if (data && data.rates) {
                    setRates(data.rates);
                    localStorage.setItem('exchangeRates', JSON.stringify({
                        data: data.rates,
                        timestamp: Date.now()
                    }));
                }
            } catch (err) {
                try {
                    const response = await fetch('https://open.er-api.com/v6/latest/EUR');
                    const data = await response.json();
                    if (data && data.rates) {
                        setRates(data.rates);
                    }
                } catch (err2) {}
            }
        };

        fetchRates();
    }, []);

    const getPaymentDetails = useCallback((amountInEUR: number, targetCurrency?: string) => {
        const target = targetCurrency || currency.code;
        const rate = rates[target] || FALLBACK_RATES[target] || 1;
        return { amount: amountInEUR * rate, currency: target };
    }, [currency.code, rates]);

    const formatPrice = useCallback((amount: number, fromCurrency = 'EUR', forceCurrency?: string): string => {
        if (amount === 0) return 'Free';
        try {
            let details = fromCurrency === 'EUR' ? getPaymentDetails(amount) : { amount, currency: fromCurrency };

            if (forceCurrency && forceCurrency !== details.currency) {
                const fromRate = rates[fromCurrency] || FALLBACK_RATES[fromCurrency] || 1;
                const toRate = rates[forceCurrency] || FALLBACK_RATES[forceCurrency] || 1;
                details.amount = (amount / fromRate) * toRate;
                details.currency = forceCurrency;
            }

            return new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency: details.currency,
                // Whole prices are shown as €12, not €12.00.
                minimumFractionDigits: details.currency === 'INR' || Number.isInteger(Math.round(details.amount * 100) / 100) ? 0 : 2,
                maximumFractionDigits: 2
            }).format(details.amount);
        } catch (e) {
            return `${amount} ${fromCurrency}`;
        }
    }, [currency.code, getPaymentDetails, rates]);

    return (
        <CurrencyContext.Provider value={{
            currency,
            detectedCountry,
            isIndianIp: detectedCountry === 'IN',
            isLoading,
            formatPrice,
            getPaymentDetails,
            setManualCurrency,
            rates
        }}>
            {children}
        </CurrencyContext.Provider>
    );
}

export function useCurrency() {
    const context = useContext(CurrencyContext);
    if (context === undefined) {
        throw new Error('useCurrency must be used within a CurrencyProvider');
    }
    return context;
}
