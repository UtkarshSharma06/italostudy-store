import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from 'vite-plugin-pwa';
import path from "path";
import fs from "fs";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "0.0.0.0",
    port: 8080,
    hmr: { clientPort: 8080 },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
      manifest: {
        name: 'ItaloStudy Store',
        short_name: 'ItaloStudy Store',
        description: 'Books and mock tests in English for the CEnT-S, IMAT and Bocconi entrance exams.',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          {
            src: 'logo.webp',
            sizes: '192x192',
            type: 'image/webp'
          },
          {
            src: 'logo.webp',
            sizes: '512x512',
            type: 'image/webp'
          }
        ]
      },
      workbox: {
        // Every page is server-rendered: no cached HTML shell may answer a navigation.
        navigateFallback: null,
        // Code and fonts only. Pictures load when a page shows them, not all on the first visit.
        globPatterns: ['**/*.{js,css,woff2}'],
        globIgnores: ['**/node_modules/**/*', 'guides/**', 'assets/*pdf*'],
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      devOptions: {
        enabled: false
      }
    })
  ].filter(Boolean),
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
    dedupe: ['react', 'react-dom', 'react-router-dom'],
  },
  // Drop console/debugger statements from production builds only
  esbuild: {
    drop: mode === 'production' ? ['console', 'debugger'] : [],
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'app.html'),
      },
      output: {
        manualChunks(id) {
          // ─── Core React runtime (smallest, most shared) ───────────────────
          if (id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')) return 'chunk-react';

          // ─── Routing ──────────────────────────────────────────────────────
          if (id.includes('react-router-dom') ||
              id.includes('react-router/')) return 'chunk-router';

          // ─── Supabase (large, changes infrequently) ───────────────────────
          if (id.includes('@supabase')) return 'chunk-supabase';

          // ─── UI Primitives — Radix UI components ─────────────────────────
          if (id.includes('@radix-ui')) return 'chunk-radix';

          // ─── Animations ───────────────────────────────────────────────────
          if (id.includes('framer-motion')) return 'chunk-motion';

          // ─── Charts / Data Visualization ─────────────────────────────────
          if (id.includes('recharts') ||
              id.includes('d3-') ||
              id.includes('victory')) return 'chunk-charts';

          // ─── Rich Text / Editor (very heavy, rarely changes) ─────────────
          if (id.includes('@tinymce') ||
              id.includes('tinymce')) return 'chunk-tinymce';

          // ─── i18n / Localization ──────────────────────────────────────────
          if (id.includes('i18next') ||
              id.includes('react-i18next')) return 'chunk-i18n';

          // ─── Three.js / 3D (VERY HEAVY) ──────────────────────────────────
          if (id.includes('three') ||
              id.includes('@react-three')) return 'chunk-three';

          // ─── TensorFlow / AI (VERY HEAVY) ────────────────────────────────
          if (id.includes('@tensorflow') ||
              id.includes('@mediapipe')) return 'chunk-ai';

          // ─── PDF Reader (pdfjs-dist) ─────────────────────────────────────
          if (id.includes('node_modules/pdfjs-dist')) return 'chunk-pdf-reader';

          // ─── PDF Generation / OCR ────────────────────────────────────────
          if (id.includes('jspdf') ||
              id.includes('html2canvas') ||
              id.includes('tesseract.js')) return 'chunk-pdf-ocr';

          // ─── AWS / S3 SDK ────────────────────────────────────────────────
          if (id.includes('@aws-sdk')) return 'chunk-aws';

          // ─── Capacitor (Mobile SDK) ──────────────────────────────────────
          if (id.includes('@capacitor')) return 'chunk-capacitor';

          // ─── LiveKit / WebRTC ────────────────────────────────────────────
          if (id.includes('livekit')) return 'chunk-livekit';

          // ─── Utility libraries ────────────────────────────────────────────
          if (id.includes('date-fns') ||
              id.includes('clsx') ||
              id.includes('class-variance-authority') ||
              id.includes('tailwind-merge') ||
              id.includes('lucide-react')) return 'chunk-utils';

          // ─── KaTeX — math renderer, only used in protected practice pages ─
          // Safe to split: pure leaf-node library, no app init dependencies
          if (id.includes('node_modules/katex')) return 'chunk-katex';

          // ─── Everything else in node_modules ─────────────────────────────
          if (id.includes('node_modules')) return 'chunk-vendor';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      }
    },
    minify: 'esbuild',
    chunkSizeWarningLimit: 600,
    cssCodeSplit: true,
    sourcemap: false,
    reportCompressedSize: false,
    target: ['es2020', 'chrome96', 'safari15', 'firefox95'],
    cssMinify: true,
  },
  optimizeDeps: {
    include: [
      'react', 'react-dom', 'react-router-dom',
      '@supabase/supabase-js', 'framer-motion',
      'clsx', 'tailwind-merge',
      'recharts',
    ],
  },
}));
