const SITE_URL = 'https://store.italostudy.com';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://jyjhpqtqbwtxxgijxetq.supabase.co';
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp5amhwcXRxYnd0eHhnaWp4ZXRxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MTgyNjUsImV4cCI6MjA4MzE5NDI2NX0.5HaHhfgPQbIRKmHZE61ggrtj-lKi5JlBU9tsOfQ_d3c';

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function stripHtml(str) {
  return String(str || '')
    .replace(/<[^>]*>?/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export default async function handler(_req, res) {
  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/store_products?is_active=eq.true&select=id,title,slug,description,seo_description,price,discount_price,type,images,stock_quantity,metadata,store_categories(name)&order=created_at.desc`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
      }
    );

    const products = response.ok ? await response.json() : [];

    const itemsXml = (Array.isArray(products) ? products : [])
      .filter((p) => Number(p.price) > 0 && String(p.slug || '').trim() && p.title)
      .map((p) => {
        const cleanSlug = String(p.slug || '').trim();
        const sellingPrice = Number(p.price).toFixed(2);
        const hasSale = p.discount_price && Number(p.discount_price) > Number(p.price);
        const basePrice = hasSale ? Number(p.discount_price).toFixed(2) : sellingPrice;
        const images = Array.isArray(p.images) && p.images.length > 0 ? p.images : [`${SITE_URL}/square.png`];
        const desc = stripHtml(p.seo_description || p.description || p.title).slice(0, 4900);
        const availability = p.stock_quantity === 0 ? 'out_of_stock' : 'in_stock';
        const category = p.store_categories?.name || 'Exam Preparation Books';
        const gtin = p.metadata?.gtin || p.metadata?.isbn || '';

        const extraImages = images
          .slice(1, 10)
          .map((img) => `      <g:additional_image_link>${escapeXml(img)}</g:additional_image_link>`)
          .join('\n');

        return `    <item>
      <g:id>${escapeXml(p.id)}</g:id>
      <g:title>${escapeXml(p.title.slice(0, 150))}</g:title>
      <g:description>${escapeXml(desc)}</g:description>
      <g:link>${escapeXml(`${SITE_URL}/${cleanSlug}`)}</g:link>
      <g:image_link>${escapeXml(images[0])}</g:image_link>
${extraImages ? extraImages + '\n' : ''}      <g:availability>${availability}</g:availability>
      <g:price>${basePrice} EUR</g:price>
${hasSale ? `      <g:sale_price>${sellingPrice} EUR</g:sale_price>\n` : ''}      <g:brand>ItaloStudy</g:brand>
      <g:condition>new</g:condition>
      <g:google_product_category>784</g:google_product_category>
      <g:product_type>${escapeXml(`Education > Study Guides & Test Prep > ${category}`)}</g:product_type>
${gtin ? `      <g:gtin>${escapeXml(gtin)}</g:gtin>` : '      <g:identifier_exists>no</g:identifier_exists>'}
      <g:shipping>
        <g:price>0.00 EUR</g:price>
      </g:shipping>
    </item>`;
      })
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>ItaloStudy Store — Official Product Feed</title>
    <link>${SITE_URL}/</link>
    <description>Official ItaloStudy Store catalog of CEnT-S 2027 Theory Textbooks, Pulse &amp; International Mock Test Series, and IMAT study guides.</description>
${itemsXml}
  </channel>
</rss>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(xml);
  } catch (err) {
    console.error('Merchant feed error:', err);
    return res.status(500).send('Failed to generate merchant feed');
  }
}
