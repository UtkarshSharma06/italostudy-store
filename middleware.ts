export default async function middleware(request: Request) {
  const url = new URL(request.url);
  const userAgent = request.headers.get('user-agent')?.toLowerCase() || '';

  // Only intercept social share preview crawlers for fast Open Graph cards.
  // Search engines (Googlebot, Bingbot, Storebot-Google) & AI crawlers (GPTBot, PerplexityBot,
  // ClaudeBot, Google-Extended, OAI-SearchBot) MUST pass through to /api/store-ssr
  // to receive full SSR HTML, Product Merchant JSON-LD, and links.
  const isSocialBot = /whatsapp|facebookexternalhit|twitterbot|linkedinbot|telegrambot|slackbot|discordbot|pinterest/i.test(userAgent);

  const staticPaths = ['auth', 'checkout', 'wishlist', 'orders', 'payment', 'reset-password', 'favicon', 'logo', 'assets', 'payments', 'api'];
  const segments = url.pathname.split('/').filter(Boolean);
  const effectiveSegments = segments[0] === 'store' ? segments.slice(1) : segments;
  const isBlogRoute = effectiveSegments[0] === 'blog';
  const slug = effectiveSegments[0] || '';
  const blogSlug = isBlogRoute ? (effectiveSegments[1] || '') : '';
  const isStaticRoute = !isBlogRoute && staticPaths.some((p) => slug.toLowerCase().includes(p));

  if (!isSocialBot || isStaticRoute) {
    return new Response(null, {
      headers: { 'x-middleware-next': '1' },
    });
  }

  const escapeAttr = (value: string) =>
    String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  try {
    const supabaseUrl = 'https://jyjhpqtqbwtxxgijxetq.supabase.co';
    const supabaseKey =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp5amhwcXRxYnd0eHhnaWp4ZXRxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MTgyNjUsImV4cCI6MjA4MzE5NDI2NX0.5HaHhfgPQbIRKmHZE61ggrtj-lKi5JlBU9tsOfQ_d3c';

    let title = 'ItaloStudy Store | Official CEnT-S & IMAT 2027 Books & Mock Tests';
    let description =
      'Shop official English-language CEnT-S 2027 Theory Textbooks, 20-mock Pulse & International test bundles, and IMAT study kits.';
    let image = 'https://store.italostudy.com/square.png';
    let ogType = 'website';

    if (isBlogRoute && blogSlug) {
      const blogResponse = await fetch(
        `${supabaseUrl}/rest/v1/store_blog_posts?slug=eq.${encodeURIComponent(blogSlug)}&status=eq.published&select=title,seo_title,meta_description,excerpt,featured_image&limit=1`,
        { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }
      );
      const posts = await blogResponse.json();
      const post = posts?.[0];
      if (post) {
        title = post.seo_title || post.title || title;
        description = (post.meta_description || post.excerpt || description).replace(/<[^>]*>?/gm, '').slice(0, 160);
        image = post.featured_image || image;
        ogType = 'article';
      }
    } else if (slug && slug !== 'products' && slug !== 'blog') {
      const response = await fetch(
        `${supabaseUrl}/rest/v1/store_products?slug=eq.${encodeURIComponent(slug)}&select=title,seo_title,seo_description,description,images&limit=1`,
        { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }
      );
      const products = await response.json();
      const product = products?.[0];
      if (product) {
        title = product.seo_title || `${product.title} | ItaloStudy Store`;
        description = (product.seo_description || product.description || description).replace(/<[^>]*>?/gm, '').slice(0, 160);
        image = product.images?.[0] || image;
        ogType = 'product';
      }
    }

    const safeTitle = escapeAttr(title);
    const safeDesc = escapeAttr(description);
    const safeImage = escapeAttr(image);
    const safeUrl = escapeAttr(url.origin + url.pathname);

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDesc}">
  <link rel="canonical" href="${safeUrl}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:site_name" content="ItaloStudy Store">
  <meta property="og:url" content="${safeUrl}">
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeDesc}">
  <meta property="og:image" content="${safeImage}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@italostudy">
  <meta name="twitter:title" content="${safeTitle}">
  <meta name="twitter:description" content="${safeDesc}">
  <meta name="twitter:image" content="${safeImage}">
</head>
<body>
  <main>
    <h1>${safeTitle}</h1>
    <p>${safeDesc}</p>
    <p><a href="${safeUrl}">View on ItaloStudy Store</a></p>
  </main>
</body>
</html>`;

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (error) {
    console.error('Store Middleware Social OG Error:', error);
    return new Response(null, {
      headers: { 'x-middleware-next': '1' },
    });
  }
}
