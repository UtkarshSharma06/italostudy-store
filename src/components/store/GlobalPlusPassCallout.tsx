import { useEffect, useState } from 'react';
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

export { fetchGlobalPlusMeta };

interface GlobalPlusPassCalloutProps {
  variant?: 'inline' | 'banner';
  productId?: string;
  subtitle?: string;
  className?: string;
}

export const GLOBAL_PLUS_URL = 'https://app.italostudy.com/auth?redirect=pricing&plan=global_plus';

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

  // The text depends on where it stands: a product that is part of the pass, or the store in general.
  const line =
    subtitle ||
    (productId
      ? `This one is part of ${meta.name}: all CEnT-S and IMAT theory books, the video courses and a year of mock tests in the app, for ${priceLabel}.`
      : `${meta.name} has all CEnT-S and IMAT theory books, the video courses and a year of mock tests in the app. You pay ${priceLabel} once.`);

  return (
    <p className={cn('s-sm', variant === 'banner' && 's-gp', className)}>
      {line}{' '}
      <a className="s-ln" href={GLOBAL_PLUS_URL} target="_blank" rel="noopener noreferrer">
        See {meta.name}
      </a>
    </p>
  );
}
