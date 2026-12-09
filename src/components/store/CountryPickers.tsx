import { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, Check } from 'lucide-react';
import { countries } from '@/lib/countries';
import { cn } from '@/lib/utils';

export interface CountryEntry {
    name: string;
    code: string;
    dial: string;
    len: number;
}

const SUGGESTED_CODES = ['IN', 'IT', 'GB', 'US', 'DE', 'FR', 'PK', 'BD', 'AE'];

export function splitCountriesBySuggested(query: string) {
    const q = query.trim().toLowerCase();
    const list = countries as CountryEntry[];
    if (q) {
        return {
            suggested: [] as CountryEntry[],
            all: list.filter(
                (c) =>
                    c.name.toLowerCase().includes(q) ||
                    c.dial.toLowerCase().includes(q) ||
                    c.code.toLowerCase().includes(q)
            ),
        };
    }
    const suggested = SUGGESTED_CODES.map((code) => list.find((c) => c.code === code)).filter(
        (c): c is CountryEntry => !!c
    );
    const suggestedSet = new Set(SUGGESTED_CODES);
    const all = list.filter((c) => !suggestedSet.has(c.code));
    return { suggested, all };
}

export function findCountryByPhone(rawPhone: string): { country: CountryEntry; local: string } | null {
    const clean = (rawPhone || '').trim();
    if (!clean.startsWith('+')) return null;
    const sorted = [...(countries as CountryEntry[])].sort((a, b) => b.dial.length - a.dial.length);
    const match = sorted.find((c) => clean.startsWith(c.dial));
    if (!match) return null;
    return { country: match, local: clean.slice(match.dial.length).trim() };
}

interface CountryDialSelectProps {
    value: string; // e.g. '+91' or ISO code
    selectedCode?: string; // optional ISO disambiguator (e.g. 'US' vs 'CA' for +1)
    onChange: (dial: string, country: CountryEntry) => void;
    className?: string;
}

export function CountryDialSelect({
    value,
    selectedCode,
    onChange,
    className,
}: CountryDialSelectProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const rootRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const activeCountry = useMemo(() => {
        const list = countries as CountryEntry[];
        if (selectedCode) {
            const byIso = list.find((c) => c.code === selectedCode);
            if (byIso) return byIso;
        }
        return list.find((c) => c.dial === value) || list.find((c) => c.code === 'IN') || list[0];
    }, [value, selectedCode]);

    const { suggested, all } = useMemo(() => splitCountriesBySuggested(query), [query]);

    useEffect(() => {
        if (open) {
            setTimeout(() => searchRef.current?.focus(), 30);
        } else {
            setQuery('');
        }
    }, [open]);

    useEffect(() => {
        const onDocClick = (e: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, []);

    const renderOption = (c: CountryEntry) => {
        const isSelected = c.code === activeCountry.code;
        return (
            <button
                key={c.code}
                type="button"
                onClick={() => {
                    onChange(c.dial, c);
                    setOpen(false);
                }}
                className={cn(
                    'w-full px-3 py-2 text-left text-xs flex items-center gap-2.5 hover:bg-purple-50 transition-colors',
                    isSelected && 'bg-[#F3EEFF] text-[#6D28D9] font-semibold'
                )}
            >
                <img
                    src={`https://flagcdn.com/w40/${c.code.toLowerCase()}.png`}
                    alt=""
                    className="w-5 h-3.5 rounded-[2px] object-cover shrink-0 border border-slate-200/70"
                    loading="lazy"
                />
                <span className="flex-1 truncate text-[#0F172A]">{c.name}</span>
                <span className="text-slate-500 font-medium tabular-nums shrink-0">{c.dial}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#6D28D9] shrink-0" />}
            </button>
        );
    };

    return (
        <div ref={rootRef} className={cn('relative shrink-0', className)}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="h-11 px-2.5 bg-slate-50 hover:bg-slate-100 border-r border-slate-200 flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] transition-colors"
            >
                <img
                    src={`https://flagcdn.com/w40/${activeCountry.code.toLowerCase()}.png`}
                    alt={activeCountry.code}
                    className="w-5 h-3.5 rounded-[2px] object-cover border border-slate-200/80"
                />
                <span className="tabular-nums">{activeCountry.dial}</span>
                <ChevronDown className={cn('w-3.5 h-3.5 text-slate-400 transition-transform', open && 'rotate-180')} />
            </button>

            {open && (
                <div className="absolute left-0 top-full mt-1.5 w-72 bg-white rounded-xl border border-purple-100 shadow-2xl z-50 overflow-hidden">
                    <div className="p-2 border-b border-slate-100 relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-4.5 top-1/2 -translate-y-1/2 ml-0.5" />
                        <input
                            ref={searchRef}
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search country or +code..."
                            className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#7C3AED]"
                        />
                    </div>
                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-50">
                        {suggested.length > 0 && (
                            <div>
                                <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/70">
                                    Suggested
                                </p>
                                {suggested.map(renderOption)}
                            </div>
                        )}
                        <div>
                            {suggested.length > 0 && (
                                <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/70">
                                    All Countries
                                </p>
                            )}
                            {all.length > 0 ? (
                                all.map(renderOption)
                            ) : (
                                <p className="p-4 text-center text-xs text-slate-400">No country matched</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

interface CountryDropdownProps {
    value: string; // Country name e.g. 'Italy'
    onChange: (countryName: string, entry: CountryEntry) => void;
    placeholder?: string;
}

export function CountryDropdown({ value, onChange, placeholder = 'Select country...' }: CountryDropdownProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const rootRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const activeCountry = useMemo(() => {
        const list = countries as CountryEntry[];
        return list.find((c) => c.name.toLowerCase() === (value || '').toLowerCase()) || null;
    }, [value]);

    const { suggested, all } = useMemo(() => splitCountriesBySuggested(query), [query]);

    useEffect(() => {
        if (open) {
            setTimeout(() => searchRef.current?.focus(), 30);
        } else {
            setQuery('');
        }
    }, [open]);

    useEffect(() => {
        const onDocClick = (e: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, []);

    const renderOption = (c: CountryEntry) => {
        const isSelected = activeCountry?.code === c.code;
        return (
            <button
                key={c.code}
                type="button"
                onClick={() => {
                    onChange(c.name, c);
                    setOpen(false);
                }}
                className={cn(
                    'w-full px-3.5 py-2 text-left text-xs flex items-center gap-2.5 hover:bg-purple-50 transition-colors',
                    isSelected && 'bg-[#F3EEFF] text-[#6D28D9] font-semibold'
                )}
            >
                <img
                    src={`https://flagcdn.com/w40/${c.code.toLowerCase()}.png`}
                    alt=""
                    className="w-5 h-3.5 rounded-[2px] object-cover shrink-0 border border-slate-200/70"
                    loading="lazy"
                />
                <span className="flex-1 truncate text-[#0F172A]">{c.name}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#6D28D9] shrink-0" />}
            </button>
        );
    };

    return (
        <div ref={rootRef} className="relative w-full">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white hover:border-purple-300 flex items-center justify-between gap-2 text-sm transition-colors"
            >
                {activeCountry ? (
                    <span className="flex items-center gap-2.5 min-w-0">
                        <img
                            src={`https://flagcdn.com/w40/${activeCountry.code.toLowerCase()}.png`}
                            alt={activeCountry.code}
                            className="w-5 h-3.5 rounded-[2px] object-cover border border-slate-200/80 shrink-0"
                        />
                        <span className="truncate font-medium text-[#0F172A]">{activeCountry.name}</span>
                    </span>
                ) : (
                    <span className="text-slate-400 truncate">{placeholder}</span>
                )}
                <ChevronDown className={cn('w-4 h-4 text-slate-400 shrink-0 transition-transform', open && 'rotate-180')} />
            </button>

            {open && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl border border-purple-100 shadow-2xl z-50 overflow-hidden">
                    <div className="p-2 border-b border-slate-100 relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 ml-0.5" />
                        <input
                            ref={searchRef}
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search country..."
                            className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#7C3AED]"
                        />
                    </div>
                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-50">
                        {suggested.length > 0 && (
                            <div>
                                <p className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/70">
                                    Suggested
                                </p>
                                {suggested.map(renderOption)}
                            </div>
                        )}
                        <div>
                            {suggested.length > 0 && (
                                <p className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/70">
                                    All Countries
                                </p>
                            )}
                            {all.length > 0 ? (
                                all.map(renderOption)
                            ) : (
                                <p className="p-4 text-center text-xs text-slate-400">No country found</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
