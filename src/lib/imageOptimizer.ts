/**
 * Rewrites Cloudinary delivery URLs on the fly to serve compressed AVIF/WebP (`f_auto`),
 * perceptual quality (`q_auto:good`), and exact display width (`w_<width>,c_limit`).
 * Leaves non-Cloudinary or pre-transformed URLs untouched.
 */
export function optimizeStoreImage(
    url: string | null | undefined,
    width = 600,
    quality: 'auto:best' | 'auto:good' | 'auto:eco' | 'auto' = 'auto:good'
): string {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';

    const uploadMarker = '/image/upload/';
    if (!trimmed.includes('res.cloudinary.com') || !trimmed.includes(uploadMarker)) {
        return trimmed;
    }

    const idx = trimmed.indexOf(uploadMarker);
    const prefix = trimmed.slice(0, idx + uploadMarker.length);
    const rest = trimmed.slice(idx + uploadMarker.length);

    // If URL already includes Cloudinary transforms (first segment has ',' or starts with known transform prefix), leave as-is
    const firstSeg = rest.split('/')[0] || '';
    const hasTransform =
        firstSeg.includes(',') ||
        /^(f_|q_|w_|h_|c_|dpr_|e_|ar_|g_)/.test(firstSeg);
    if (hasTransform) {
        return trimmed;
    }

    const clampedW = Math.max(80, Math.min(2000, Math.round(width)));
    return `${prefix}f_auto,q_${quality},w_${clampedW},c_limit/${rest}`;
}

export function buildCloudinarySrcSet(
    url: string | null | undefined,
    widths: number[] = [320, 480, 720],
    quality: 'auto:best' | 'auto:good' | 'auto:eco' | 'auto' = 'auto:good'
): string | undefined {
    if (!url || !url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
        return undefined;
    }
    return widths
        .map((w) => `${optimizeStoreImage(url, w, quality)} ${w}w`)
        .join(', ');
}
