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

function toIsoDate(value) {
  try {
    return (value ? new Date(value) : new Date()).toISOString().split('T')[0];
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

export default async function handler(_req, res) {
  try {
    const [productsRes, postsRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/store_products?is_active=eq.true&select=slug,title,images,updated_at,created_at&order=created_at.desc`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      }),
      fetch(`${SUPABASE_URL}/rest/v1/store_blog_posts?status=eq.published&select=slug,updated_at,published_at&order=published_at.desc`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      }),
    ]);

    const products = productsRes.ok ? await productsRes.json() : [];
    const posts = postsRes.ok ? await postsRes.json() : [];
    const today = toIsoDate();

    const staticUrls = [
      { loc: `${SITE_URL}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
      { loc: `${SITE_URL}/products`, lastmod: today, changefreq: 'daily', priority: '0.9' },
      { loc: `${SITE_URL}/blog`, lastmod: today, changefreq: 'weekly', priority: '0.8' },
      { loc: `${SITE_URL}/guide`, lastmod: today, changefreq: 'monthly', priority: '0.8' },
      { loc: `${SITE_URL}/guide/cent-s-preparation-guide-2027`, lastmod: today, changefreq: 'monthly', priority: '0.9' },
      { loc: `${SITE_URL}/guide/imat-preparation-guide-2027`, lastmod: today, changefreq: 'monthly', priority: '0.9' },
      { loc: `${SITE_URL}/guide/bocconi-entrance-exam-guide-2027`, lastmod: today, changefreq: 'monthly', priority: '0.9' },
      { loc: `${SITE_URL}/guide/til-i-exam-preparation-guide-2027`, lastmod: today, changefreq: 'monthly', priority: '0.8' },
      { loc: `${SITE_URL}/guide/cent-s-vs-imat-comparison-2027`, lastmod: today, changefreq: 'monthly', priority: '0.9' },
    ];

    const urlEntries = [
      ...staticUrls.map(
        (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
      ),
      ...(Array.isArray(products) ? products : []).map((p) => {
        const cleanSlug = String(p.slug || '').trim();
        if (!cleanSlug) return '';
        const imgs = Array.isArray(p.images) ? p.images.slice(0, 3) : [];
        const imgXml = imgs
          .map(
            (img) => `
    <image:image>
      <image:loc>${escapeXml(img)}</image:loc>
      <image:title>${escapeXml(p.title)}</image:title>
    </image:image>`
          )
          .join('');
        return `  <url>
    <loc>${escapeXml(`${SITE_URL}/${cleanSlug}`)}</loc>
    <lastmod>${toIsoDate(p.updated_at || p.created_at)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>${imgXml}
  </url>`;
      }),
      ...(Array.isArray(posts) ? posts : []).map(
        (post) => `  <url>
    <loc>${escapeXml(`${SITE_URL}/blog/${String(post.slug || '').trim()}`)}</loc>
    <lastmod>${toIsoDate(post.updated_at || post.published_at)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`
      ),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlEntries.join('\n')}
</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(xml);
  } catch (err) {
    console.error('Store sitemap error:', err);
    return res.status(500).send('Failed to generate sitemap');
  }
}
