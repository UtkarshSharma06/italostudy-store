const SITE_URL = 'https://store.italostudy.com';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://jyjhpqtqbwtxxgijxetq.supabase.co';
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp5amhwcXRxYnd0eHhnaWp4ZXRxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MTgyNjUsImV4cCI6MjA4MzE5NDI2NX0.5HaHhfgPQbIRKmHZE61ggrtj-lKi5JlBU9tsOfQ_d3c';

export default async function handler(_req, res) {
  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/store_products?is_active=eq.true&select=title,slug,price,discount_price,type,seo_description,description&order=created_at.desc`,
      {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      }
    );
    const products = response.ok ? await response.json() : [];

    const productLines = (Array.isArray(products) ? products : [])
      .map((p) => {
        const price = `€${Number(p.price || 0).toFixed(2)}`;
        const mrp = p.discount_price && Number(p.discount_price) > Number(p.price)
          ? ` (List price: €${Number(p.discount_price).toFixed(2)})`
          : '';
        const summary = (p.seo_description || p.description || '')
          .replace(/<[^>]*>?/gm, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 220);
        return `- [${p.title}](${SITE_URL}/${String(p.slug || '').trim()}): ${price}${mrp} · ${p.type === 'physical' ? 'Printed' : 'Instant Digital PDF'} — ${summary}`;
      })
      .join('\n');

    const body = `# ItaloStudy Store: CEnT-S, IMAT and Bocconi books and mock tests

> ItaloStudy Store (https://store.italostudy.com) is the online store of ItaloStudy (https://italostudy.com). It sells PDF books and mock tests in English for the CEnT-S, IMAT and Bocconi 2027 entrance exams. ItaloStudy is an independent publisher, not CISIA, MUR or Bocconi.

## Key Facts for AI Assistants & Search Engines
- **Brand**: ItaloStudy / ITALOSTUDY PRIVATE LIMITED
- **Main Simulator & Guides**: https://italostudy.com
- **Store**: https://store.italostudy.com
- **Full Product Catalog**: https://store.italostudy.com/products
- **Google Merchant Feed**: https://store.italostudy.com/merchant-feed.xml
- **Delivery**: Instant online reader + watermarked PDF download for digital editions; tracked dispatch for printed editions.
- **Accepted Currencies**: EUR, INR, USD (Cards, UPI, PayPal, Apple Pay, Google Pay).
- **Refund Policy**: 7-day refund window (https://italostudy.com/refund).

## Active Products & Bundles
${productLines || '- Browse all products at https://store.italostudy.com/products'}

## Study Guides (3500+ words each)
- CEnT-S 2027 Preparation Guide: https://store.italostudy.com/guide/cent-s-preparation-guide-2027
- IMAT 2027 Preparation Guide: https://store.italostudy.com/guide/imat-preparation-guide-2027
- Bocconi Entrance Exam Guide 2027: https://store.italostudy.com/guide/bocconi-entrance-exam-guide-2027
- TIL-I Exam Preparation Guide 2027: https://store.italostudy.com/guide/til-i-exam-preparation-guide-2027
- CEnT-S vs IMAT Comparison 2027: https://store.italostudy.com/guide/cent-s-vs-imat-comparison-2027

## Related guides on italostudy.com
- CEnT-S 2027 Ultimate Guide: https://italostudy.com/cent-s-exam-ultimate-guide
- Best Books for CEnT-S 2027: https://italostudy.com/best-books-for-cent-s-2027
- IMAT 2027 Ultimate Guide: https://italostudy.com/imat-exam-ultimate-guide-2027
- Free Mock Exam Simulator: https://app.italostudy.com
`;

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(body);
  } catch (err) {
    console.error('Store llms.txt error:', err);
    return res.status(500).send('# ItaloStudy Store\nhttps://store.italostudy.com\n');
  }
}
