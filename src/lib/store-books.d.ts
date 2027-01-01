export type ExamKey = 'cent-s' | 'imat' | 'bocconi';

export interface BookFacts {
    exam: ExamKey;
    name: string;
    inTest: number;
    pages: number;
    practice?: number;
    practiceText?: string;
    more?: boolean;
    color: string;
    cover?: string;
    page: string;
}

export interface ExamFacts {
    key: ExamKey;
    name: string;
    total: number;
    minutes: number;
    when: string;
    kind: string;
    set: string;
    setName: string;
    setHeading: string;
    setText: string;
    count: string;
    practice?: number;
    free: { text: string; href: string };
}

interface ProductLike {
    id?: string;
    slug?: string | null;
    title?: string | null;
    price?: number | string | null;
    bundle_items?: string[] | null;
    sample_url?: string | null;
}

export const BOOKS: Record<string, BookFacts>;
export const EXAMS: Record<ExamKey, ExamFacts>;
export const EXAM_ORDER: ExamKey[];
export const MOCK_LADDER: string;
export function slugOf(product: ProductLike | null | undefined): string;
export function bookOf(product: ProductLike | null | undefined): BookFacts | null;
export function packOf(product: ProductLike | null | undefined): { name: string; text: string } | null;
export function isMock(product: ProductLike | null | undefined): boolean;
export function setExamOf(product: ProductLike | null | undefined): ExamFacts | null;
export function practiceText(book: BookFacts): string;
export function separatePrice(set: ProductLike | null | undefined, products: ProductLike[]): number;
export function productHeading(product: ProductLike | null | undefined): string;
export function examShelf<T extends ProductLike>(
    key: ExamKey,
    products: T[],
    examOf: (product: T) => string | null
): { exam: ExamFacts; books: T[]; set: T | null; mocks: T[]; others: T[] };
export function sampleUrl(product: ProductLike | null | undefined): string | null;
export function productFaqs(product: (ProductLike & { type?: string; faqs?: { question: string; answer: string }[] | null }) | null | undefined): { question: string; answer: string }[];
