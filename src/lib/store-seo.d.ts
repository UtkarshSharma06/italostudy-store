interface RelatedInput {
    id: string;
    slug?: string | null;
    title?: string | null;
    category_id?: string | null;
    is_bundle?: boolean | null;
    bundle_items?: string[] | null;
}

interface PageMeta {
    title: string;
    description: string;
    h1: string;
}

export const SITE_URL: string;
export const PAGE_META: { home: PageMeta; catalogue: PageMeta; blog: PageMeta };
export const STORE_FAQS: { question: string; answer: string }[];
export function pageTitle(raw: unknown): string;
export function metaDescription(raw: unknown): string;
export function canonicalUrl(custom: string | null | undefined, path: string): string;
export function examOf(product: { slug?: string | null; title?: string | null }): 'cent-s' | 'imat' | 'bocconi' | null;
export function relatedProducts<T extends RelatedInput>(product: RelatedInput, all: T[] | null | undefined, limit?: number): T[];
export function articleHtml(html: string): string;
