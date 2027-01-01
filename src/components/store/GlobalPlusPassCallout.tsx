import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useCurrency } from '@/hooks/useCurrencyContext';
import { cn } from '@/lib/utils';

interface CachedPlusPlan {
  name: string;
  baseEurPrice: number;
  regionalPrices: Record<string, number>;
  includedProductIds: string[];
  plusPlanIds: string[];
}

const DEFAULT_PLUS_PLAN: CachedPlusPlan = {
  name: 'Global Plus',
  baseEurPrice: 109,
  regionalPrices: { INR: 4999, PKR: 11999, BDT: 5299, USD: 119 },
  includedProductIds: [],
  plusPlanIds: ['global_plus'],
};

let plusPlanCache: CachedPlusPlan | null = null;
let plusPlanPromise: Promise<CachedPlusPlan> | null = null;
const plusTxnCache = new Map<string, boolean>();

function isPlusPlanConfig(p: any): boolean {
  if (!p) return false;
  const idLower = String(p.id || '').toLowerCase();
  const nameLower = String(p.name || '').toLowerCase();
  return Boolean(
    idLower === 'global_plus' ||
      idLower.includes('plus') ||
      nameLower.includes('plus') ||
      p.autoIncludeAllCourses ||
      (p.includedProductIds?.length ?? 0) > 0 ||
      (p.includedCourseIds?.length ?? 0) > 0
  );
}

async function fetchGlobalPlusMeta(): Promise<CachedPlusPlan> {
  if (plusPlanCache) return plusPlanCache;
  if (plusPlanPromise) return plusPlanPromise;

  plusPlanPromise = (async () => {
    try {
      const { data } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'pricing_plans')
        .maybeSingle();

      const plans: any[] = (data?.value as any)?.plans || [];
      const allPlus = plans.filter((p) => p?.isVisible !== false && isPlusPlanConfig(p));
      const plus = allPlus[0];

      if (plus) {
        const cycle = plus.cycles?.find((c: any) => c.isOneTime) || plus.cycles?.[0];
        plusPlanCache = {
          name: plus.name || 'Global Plus',
          baseEurPrice: Number(cycle?.price ?? plus.monthlyPrice ?? 109),
          regionalPrices: {
            ...DEFAULT_PLUS_PLAN.regionalPrices,
            ...(plus.regionalPrices || {}),
            ...(cycle?.regionalPrices || {}),
          },
          includedProductIds: Array.isArray(plus.includedProductIds) ? plus.includedProductIds : [],
          plusPlanIds: Array.from(new Set(['global_plus', ...allPlus.map((p) => String(p.id || '').toLowerCase())])),
        };
        return plusPlanCache;
      }
    } catch {
      // fall back cleanly to seeded values
    }
    plusPlanCache = DEFAULT_PLUS_PLAN;
    return plusPlanCache;
  })();

  return plusPlanPromise;
}

interface GlobalPlusPassCalloutProps {
  variant?: 'inline' | 'banner';
  productId?: string;
  subtitle?: string;
  className?: string;
}

const GLOBAL_PLUS_URL = 'https://app.italostudy.com/auth?redirect=pricing&plan=global_plus';

/**
 * Global Plus callout for Store pages, Cart Drawer, and My Orders.
 * Automatically hidden when auth is still resolving or the signed-in shopper holds an active Global Plus pass.
 */
export default function GlobalPlusPassCallout({
  variant = 'inline',
  productId,
  subtitle,
  className,
}: GlobalPlusPassCalloutProps) {
  const { user, profile, loading: authLoading } = useAuth() as any;
  const { currency, formatPrice } = useCurrency();
  const [meta, setMeta] = useState<CachedPlusPlan>(() => plusPlanCache || DEFAULT_PLUS_PLAN);
  const [hasPlusTxn, setHasPlusTxn] = useState<boolean>(() => Boolean(user?.id && plusTxnCache.get(user.id)));

  useEffect(() => {
    let active = true;
    fetchGlobalPlusMeta().then((res) => {
      if (active) setMeta(res);
    });
    return () => {
      active = false;
    };
  }, []);

  const selPlan = String(profile?.selected_plan || '').toLowerCase().trim();
  const subTier = String(profile?.subscription_tier || '').toLowerCase().trim();
  const isExpired = Boolean(
    profile?.subscription_expiry_date && new Date(profile.subscription_expiry_date) < new Date()
  );
  const profileHasPlus = Boolean(
    !isExpired &&
      (meta.plusPlanIds.includes(selPlan) ||
        selPlan.includes('plus') ||
        subTier.includes('plus'))
  );

  useEffect(() => {
    let active = true;
    if (!user?.id || profileHasPlus || isExpired) {
      setHasPlusTxn(false);
      return;
    }
    if (plusTxnCache.has(user.id)) {
      setHasPlusTxn(Boolean(plusTxnCache.get(user.id)));
      return;
    }
    (supabase as any)
      .from('transactions')
      .select('plan_id, created_at')
      .eq('user_id', user.id)
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }: any) => {
        if (!active || !Array.isArray(data)) return;
        const found = data.some((t: any) => {
          const pid = String(t?.plan_id || '').toLowerCase();
          if (!meta.plusPlanIds.includes(pid) && !pid.includes('plus')) return false;
          return Date.now() - new Date(t.created_at).getTime() < 366 * 24 * 60 * 60 * 1000;
        });
        plusTxnCache.set(user.id, found);
        setHasPlusTxn(found);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id, profileHasPlus, isExpired, meta.plusPlanIds]);

  if (authLoading || (user && !profile)) return null;
  if (profileHasPlus || (!isExpired && hasPlusTxn)) return null;

  if (productId && meta.includedProductIds.length > 0 && !meta.includedProductIds.includes(productId)) {
    return null;
  }

  const fixedRegional = meta.regionalPrices?.[currency.code];
  const priceLabel =
    typeof fixedRegional === 'number' && fixedRegional > 0
      ? formatPrice(fixedRegional, currency.code, currency.code)
      : formatPrice(meta.baseEurPrice);

  if (variant === 'banner') {
    return (
      <div
        className={cn(
          'rounded-2xl bg-[linear-gradient(155deg,#0E1726_0%,#161C36_60%,#1E1848_100%)] text-white border-[1.5px] border-[#F59E0B]/85 shadow-[0_14px_34px_-16px_rgba(245,158,11,0.45)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4',
          className
        )}
      >
        <div className="min-w-0">
          <div className="text-[11px] font-bold tracking-wide text-[#FCD34D] uppercase">
            {meta.name} · 1-Year All-Access Pass
          </div>
          <p className="text-sm sm:text-[15px] font-semibold text-white tracking-tight mt-0.5 leading-snug">
            {subtitle ||
              'CEnT-S and IMAT books, video courses and 1 year of Pro mocks in one payment.'}
          </p>
        </div>

        <a
          href={GLOBAL_PLUS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#FCD34D] to-[#F59E0B] hover:brightness-105 text-[#111827] px-4 py-2 text-xs font-bold tracking-tight transition-all shadow-[0_6px_18px_-6px_rgba(245,158,11,0.55)] whitespace-nowrap"
        >
          <span>Explore Pass · {priceLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  return (
    <a
      href={GLOBAL_PLUS_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'block w-full rounded-xl bg-[linear-gradient(155deg,#0E1726_0%,#161C36_60%,#1E1848_100%)] hover:brightness-110 border-[1.5px] border-[#F59E0B]/85 shadow-[0_12px_28px_-14px_rgba(245,158,11,0.45)] px-4 py-3.5 transition-all group',
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[12.5px] font-bold text-white tracking-tight">
            {productId ? (
              <>
                Included free with {meta.name} ·{' '}
                <span className="text-[#FCD34D]">{priceLabel}</span>
              </>
            ) : (
              <>
                {meta.name} · <span className="text-[#FCD34D]">{priceLabel}</span>
              </>
            )}
          </div>
          <p className="text-[11.5px] text-slate-300 mt-0.5 leading-snug">
            {subtitle || `CEnT-S and IMAT books, video courses and a year of mocks for ${priceLabel}, paid once.`}
          </p>
        </div>
        <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FCD34D] to-[#F59E0B] text-[#111827] px-3 py-1.5 text-[11px] font-bold tracking-tight group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
          View Pass <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </a>
  );
}
