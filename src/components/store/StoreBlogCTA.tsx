import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Star,
  Mail,
  MessageCircle,
  Send,
  Youtube,
  DownloadCloud,
  ArrowRight
} from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

export interface StoreCTAConfig {
  id?: string;
  template: string;
  position: 'top' | 'mid' | 'bottom' | 'sticky';
  headline: string;
  subtext: string;
  buttonText: string;
  buttonLink: string;
  badge?: string;
  emailPlaceholder?: string;
}

export function StoreBlogCTA({ config }: { config: StoreCTAConfig }) {
  const navigate = useNavigate();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [dismissed, setDismissed] = useState(false);

  const handleNav = () => {
    if (!config.buttonLink) return;
    if (config.buttonLink.startsWith('http')) {
      window.open(config.buttonLink, '_blank', 'noopener,noreferrer');
    } else {
      navigate(config.buttonLink);
    }
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail || !newsletterEmail.includes('@')) {
      toast.error('Please enter a valid email address');
      return;
    }
    try {
      await (supabase as any).from('marketing_leads').insert({
        email: newsletterEmail,
        source: 'store_blog_cta_newsletter',
      });
      toast.success("Subscribed! You'll get new edition alerts & discount codes.");
      setNewsletterEmail('');
    } catch {
      toast.error('Unable to subscribe right now. Please try again.');
    }
  };

  if (dismissed) return null;

  if (config.template === 'sticky-bar') {
    return (
      <AnimatePresence>
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ delay: 1.2, type: 'spring', stiffness: 200 }}
          className="fixed bottom-0 left-0 right-0 z-50 bg-[#0F172A] text-white border-t border-white/10 shadow-2xl px-6 py-3.5 flex items-center justify-between gap-4"
        >
          <p className="font-semibold text-sm flex-1 leading-tight">{config.headline}</p>
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              type="button"
              onClick={handleNav}
              className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-5 py-2 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors"
            >
              {config.buttonText || 'Explore'}
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/80 hover:bg-white/20 transition-colors"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    );
  }

  if (config.template === 'hero-banner') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-10 bg-gradient-to-br from-[#6D28D9] via-[#5B21B6] to-[#312E81] rounded-3xl p-8 md:p-10 text-center shadow-xl relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-56 h-56 bg-white/5 rounded-full -mr-28 -mt-28" />
        <div className="relative z-10">
          {config.badge && (
            <div className="inline-flex items-center gap-1.5 bg-white/15 border border-white/25 text-white text-[10px] font-bold uppercase tracking-widest px-3.5 py-1.5 rounded-full mb-5">
              <Star className="w-3 h-3" />
              {config.badge}
            </div>
          )}
          <h3 className="text-2xl md:text-3xl font-extrabold text-white mb-3 tracking-tight">{config.headline}</h3>
          {config.subtext && <p className="text-white/80 text-sm md:text-base mb-7 max-w-lg mx-auto leading-relaxed">{config.subtext}</p>}
          <button
            type="button"
            onClick={handleNav}
            className="inline-flex items-center gap-2 bg-white text-[#5B21B6] hover:bg-purple-50 px-7 py-3.5 rounded-xl font-bold text-sm transition-all shadow-lg"
          >
            {config.buttonText || 'Get Started'} <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    );
  }

  if (config.template === 'inline-card') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-9 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-2xl p-6 md:p-7 flex flex-col sm:flex-row items-center gap-5 shadow-lg"
      >
        <div className="flex-1 text-center sm:text-left">
          {config.badge && (
            <span className="inline-flex text-[10px] font-bold uppercase tracking-widest bg-white/20 border border-white/25 text-white px-2.5 py-0.5 rounded-full mb-2.5">
              {config.badge}
            </span>
          )}
          <h3 className="text-lg md:text-xl font-bold text-white mb-1">{config.headline}</h3>
          {config.subtext && <p className="text-white/85 text-sm">{config.subtext}</p>}
        </div>
        <button
          type="button"
          onClick={handleNav}
          className="flex-shrink-0 bg-white text-emerald-700 hover:bg-emerald-50 px-6 py-3 rounded-xl font-bold text-sm transition-colors"
        >
          {config.buttonText || 'View'}
        </button>
      </motion.div>
    );
  }

  if (config.template === 'side-widget') {
    return (
      <motion.div
        initial={{ x: 80, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ delay: 1.5, type: 'spring', stiffness: 150 }}
        className="fixed right-4 bottom-6 z-40 w-52 bg-[#0F172A] text-white border border-white/10 rounded-2xl p-5 text-center shadow-2xl hidden md:block"
      >
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
          aria-label="Dismiss"
        >
          <X className="w-3 h-3 text-white" />
        </button>
        <Star className="w-6 h-6 text-amber-400 mx-auto mb-2.5" />
        <h3 className="text-sm font-bold text-white mb-1.5 leading-tight">{config.headline}</h3>
        {config.subtext && <p className="text-slate-300 text-xs mb-4 leading-snug">{config.subtext}</p>}
        <button
          type="button"
          onClick={handleNav}
          className="w-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white py-2 rounded-xl font-bold text-xs transition-colors"
        >
          {config.buttonText || 'Explore'}
        </button>
      </motion.div>
    );
  }

  if (config.template === 'newsletter') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-10 bg-slate-900 text-white rounded-2xl p-8 text-center shadow-xl"
      >
        <Mail className="w-8 h-8 text-purple-400 mx-auto mb-3" />
        <h3 className="text-xl md:text-2xl font-bold mb-2">{config.headline}</h3>
        {config.subtext && <p className="text-slate-300 text-sm mb-2 max-w-md mx-auto">{config.subtext}</p>}
        {config.badge && <p className="text-purple-300 text-[10px] font-bold uppercase tracking-widest mb-5">{config.badge}</p>}
        <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
          <input
            type="email"
            value={newsletterEmail}
            onChange={e => setNewsletterEmail(e.target.value)}
            placeholder={config.emailPlaceholder || 'your@email.com'}
            className="flex-1 px-4 py-3 rounded-xl text-sm font-medium text-slate-900 bg-white border-0 outline-none"
          />
          <button
            type="submit"
            className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white px-6 py-3 rounded-xl font-bold text-sm transition-colors"
          >
            {config.buttonText || 'Subscribe'}
          </button>
        </form>
      </motion.div>
    );
  }

  if (config.template === 'minimal-text') {
    return (
      <div className="my-8 bg-slate-50 border-l-4 border-l-[#6D28D9] rounded-r-2xl p-6">
        <h3 className="text-base font-bold text-[#0F172A] mb-1.5">{config.headline}</h3>
        {config.subtext && <p className="text-sm text-slate-600 mb-3">{config.subtext}</p>}
        <button
          type="button"
          onClick={handleNav}
          className="text-sm font-bold text-[#6D28D9] hover:text-[#5B21B6] underline underline-offset-4"
        >
          {config.buttonText || 'Learn more →'}
        </button>
      </div>
    );
  }

  if (config.template === 'whatsapp-group') {
    return (
      <div className="my-8 bg-[#F0FDF4] border border-[#BBF7D0] rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-5">
        <div className="w-12 h-12 rounded-xl bg-white border border-[#BBF7D0] flex items-center justify-center text-[#166534] shrink-0">
          <MessageCircle className="w-6 h-6" />
        </div>
        <div className="flex-1 text-center sm:text-left">
          {config.badge && <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-[#DCFCE7] text-[#166534] px-2.5 py-0.5 rounded-full mb-1.5">{config.badge}</span>}
          <h3 className="text-lg font-bold text-[#166534]">{config.headline}</h3>
          {config.subtext && <p className="text-sm text-[#166534]/80">{config.subtext}</p>}
        </div>
        <button type="button" onClick={handleNav} className="bg-[#25D366] hover:bg-[#1DA851] text-white px-6 py-3 rounded-xl font-bold text-sm shrink-0">
          {config.buttonText || 'Join WhatsApp'}
        </button>
      </div>
    );
  }

  if (config.template === 'telegram-group') {
    return (
      <div className="my-8 bg-[#F0F9FF] border border-[#BAE6FD] rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-5">
        <div className="w-12 h-12 rounded-xl bg-white border border-[#BAE6FD] flex items-center justify-center text-[#0369A1] shrink-0">
          <Send className="w-6 h-6" />
        </div>
        <div className="flex-1 text-center sm:text-left">
          {config.badge && <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-[#E0F2FE] text-[#0369A1] px-2.5 py-0.5 rounded-full mb-1.5">{config.badge}</span>}
          <h3 className="text-lg font-bold text-[#0369A1]">{config.headline}</h3>
          {config.subtext && <p className="text-sm text-[#0369A1]/80">{config.subtext}</p>}
        </div>
        <button type="button" onClick={handleNav} className="bg-[#0088CC] hover:bg-[#007AB8] text-white px-6 py-3 rounded-xl font-bold text-sm shrink-0">
          {config.buttonText || 'Join Telegram'}
        </button>
      </div>
    );
  }

  if (config.template === 'youtube-subscribe') {
    return (
      <div className="my-8 bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-5">
        <div className="w-12 h-12 rounded-xl bg-white border border-[#FECACA] flex items-center justify-center text-[#FF0000] shrink-0">
          <Youtube className="w-6 h-6" />
        </div>
        <div className="flex-1 text-center sm:text-left">
          {config.badge && <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-[#FEE2E2] text-[#991B1B] px-2.5 py-0.5 rounded-full mb-1.5">{config.badge}</span>}
          <h3 className="text-lg font-bold text-[#991B1B]">{config.headline}</h3>
          {config.subtext && <p className="text-sm text-[#991B1B]/80">{config.subtext}</p>}
        </div>
        <button type="button" onClick={handleNav} className="bg-[#FF0000] hover:bg-[#CC0000] text-white px-6 py-3 rounded-xl font-bold text-sm shrink-0">
          {config.buttonText || 'Subscribe'}
        </button>
      </div>
    );
  }

  if (config.template === 'resource-download') {
    return (
      <div className="my-10 bg-gradient-to-br from-amber-500 to-orange-500 rounded-2xl p-7 flex flex-col md:flex-row items-center gap-6 text-white shadow-lg">
        <div className="w-16 h-16 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
          <DownloadCloud className="w-8 h-8 text-white" />
        </div>
        <div className="flex-1 text-center md:text-left">
          {config.badge && <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-white/20 border border-white/30 px-2.5 py-0.5 rounded-full mb-2">{config.badge}</span>}
          <h3 className="text-xl font-bold mb-1">{config.headline}</h3>
          {config.subtext && <p className="text-sm text-white/90">{config.subtext}</p>}
        </div>
        <button type="button" onClick={handleNav} className="bg-white text-orange-600 hover:bg-orange-50 px-6 py-3 rounded-xl font-bold text-sm shrink-0">
          {config.buttonText || 'Download'}
        </button>
      </div>
    );
  }

  return null;
}
