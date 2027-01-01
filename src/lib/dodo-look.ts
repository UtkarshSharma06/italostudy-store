/**
 * Dodo's payment form follows the visitor's device, so on a phone or computer in dark mode it
 * turned black inside our white page. Its checkout page reads the look from the address, which
 * wins over every other setting, so the form is always light and in the store's colours.
 */
const LOOK: Record<string, string> = {
    theme: 'light',
    theme_bgPrimary: '#ffffff',
    theme_bgSecondary: '#f5f4f7',
    theme_textPrimary: '#17131f',
    theme_textSecondary: '#64606d',
    theme_textPlaceholder: '#8d8996',
    theme_borderPrimary: '#d3cfdc',
    theme_borderSecondary: '#c9c5d3',
    theme_inputFocusBorder: '#5a2fd0',
    theme_buttonPrimary: '#5a2fd0',
    theme_buttonPrimaryHover: '#4a24b3',
    theme_buttonTextPrimary: '#ffffff',
    theme_buttonSecondary: '#ffffff',
    theme_buttonSecondaryHover: '#f5f4f7',
    theme_buttonTextSecondary: '#17131f',
    theme_radius: '12px',
    theme_fontPrimaryUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
    theme_fontSecondaryUrl: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
};

export function withStoreLook(checkoutUrl: string): string {
    try {
        const url = new URL(checkoutUrl);
        for (const [key, value] of Object.entries(LOOK)) url.searchParams.set(key, value);
        return url.toString();
    } catch {
        return checkoutUrl;
    }
}

/**
 * What the card is really charged, if Dodo converts the price to the buyer's own currency.
 * null while the charge is the euro total that is already on the page.
 */
export function localCharge(event: any, totalEur: number): string | null {
    const message = event?.data?.message;
    const d = message && typeof message === 'object' ? message : event?.data;
    const currency = String(d?.finalTotalCurrency || '').toUpperCase();
    const minor = Number(d?.finalTotal);
    if (!/^[A-Z]{3}$/.test(currency) || !Number.isFinite(minor) || minor <= 0) return null;
    if (currency === 'EUR' && Math.abs(minor - Math.round(totalEur * 100)) <= 1) return null;
    try {
        const format = new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'code' });
        const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
        return format.format(minor / 10 ** digits);
    } catch {
        return null;
    }
}
