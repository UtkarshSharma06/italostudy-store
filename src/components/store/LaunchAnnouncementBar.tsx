import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

const CODE = 'LAUNCH20';
const OFFER_STARTS = '2026-12-09T00:00:00+05:30';
const OFFER_ENDS = '2026-12-20T23:59:59+05:30';
const DISMISS_KEY = 'is_launch20_closed';

function pad(n: number): string {
    return (n < 10 ? '0' : '') + n;
}

export default function LaunchAnnouncementBar() {
    const navigate = useNavigate();

    const [isClosed, setIsClosed] = useState<boolean>(() => {
        try {
            return localStorage.getItem(DISMISS_KEY) === '1';
        } catch {
            return false;
        }
    });
    const [copied, setCopied] = useState(false);
    const [toastVisible, setToastVisible] = useState(false);
    const [slideIdx, setSlideIdx] = useState(0);
    const [prevSlideIdx, setPrevSlideIdx] = useState<number | null>(null);
    const [timeLeft, setTimeLeft] = useState<{
        expired: boolean;
        days: string;
        hours: string;
        mins: string;
        secs: string;
        mobileSummary: string;
        lifePct: number;
    }>({
        expired: false,
        days: '00',
        hours: '00',
        mins: '00',
        secs: '00',
        mobileSummary: '--',
        lifePct: 100,
    });

    // Countdown tick + expiry auto-hide
    useEffect(() => {
        const start = new Date(OFFER_STARTS).getTime();
        const end = new Date(OFFER_ENDS).getTime();

        const tick = () => {
            const diff = end - Date.now();
            if (Number.isNaN(end)) return;
            if (diff <= 0) {
                setTimeLeft((prev) => ({ ...prev, expired: true, lifePct: 0 }));
                return;
            }
            const totalSec = Math.floor(diff / 1000);
            const d = Math.floor(totalSec / 86400);
            const h = Math.floor((totalSec % 86400) / 3600);
            const m = Math.floor((totalSec % 3600) / 60);
            const s = totalSec % 60;
            const lifePct =
                !Number.isNaN(start) && end > start
                    ? Math.max(4, Math.min(100, (diff / (end - start)) * 100))
                    : 100;

            setTimeLeft({
                expired: false,
                days: pad(d),
                hours: pad(h),
                mins: pad(m),
                secs: pad(s),
                mobileSummary: `${d ? `${d}d ` : ''}${pad(h)}h ${pad(m)}m ${pad(s)}s`,
                lifePct,
            });
        };

        tick();
        const id = window.setInterval(tick, 1000);
        return () => window.clearInterval(id);
    }, []);

    // Rotating mobile headline slides
    useEffect(() => {
        const id = window.setInterval(() => {
            setSlideIdx((cur) => {
                setPrevSlideIdx(cur);
                window.setTimeout(() => setPrevSlideIdx(null), 460);
                return (cur + 1) % 3;
            });
        }, 3000);
        return () => window.clearInterval(id);
    }, []);

    const copyCode = useCallback((onDone?: () => void) => {
        const fallbackCopy = () => {
            const ta = document.createElement('textarea');
            ta.value = CODE;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            ta.setSelectionRange(0, 99);
            try {
                document.execCommand('copy');
            } catch {
                /* silent */
            }
            document.body.removeChild(ta);
        };

        const finish = () => {
            if (navigator.vibrate) {
                try {
                    navigator.vibrate(30);
                } catch {
                    /* silent */
                }
            }
            setCopied(true);
            setToastVisible(true);
            window.setTimeout(() => setToastVisible(false), 2200);
            window.setTimeout(() => setCopied(false), 2600);
            if (onDone) onDone();
        };

        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(CODE).then(finish, () => {
                fallbackCopy();
                finish();
            });
        } else {
            fallbackCopy();
            finish();
        }
    }, []);

    const handleClaim = (e: React.MouseEvent) => {
        e.preventDefault();
        copyCode(() => {
            window.setTimeout(() => navigate('/products'), 350);
        });
    };

    const handleClose = () => {
        setIsClosed(true);
        try {
            localStorage.setItem(DISMISS_KEY, '1');
        } catch {
            /* silent */
        }
    };

    if (isClosed || timeLeft.expired) return null;

    return (
        <>
            <style>{`
                /* ===== ItaloStudy LAUNCH20 announcement bar: desktop ===== */
                .is-bar{--ink:#0E0A2B;--violet:#8B5CFF;--pink:#FF5FA2;--yel:#FFD24D;
                    position:relative;z-index:45;width:100%;height:4rem;box-sizing:border-box;overflow:hidden;
                    background:var(--ink);color:#fff;font-family:Montserrat,system-ui,sans-serif;
                    display:none;align-items:center;justify-content:center;gap:1.25rem;padding:0 3.75rem 0 1.5rem;
                    border-bottom:2px solid rgba(139,92,255,.55)}
                @media (min-width:768px){.is-bar{display:flex}}
                .is-bar *{box-sizing:border-box}
                .is-bar::before{content:"";position:absolute;inset:0;
                    background:radial-gradient(26rem 7.5rem at var(--gx,20%) 50%,rgba(139,92,255,.45),transparent 70%),
                               radial-gradient(24rem 7.5rem at calc(100% - var(--gx,20%)) 50%,rgba(255,95,162,.28),transparent 70%);
                    animation:is-glow 9s ease-in-out infinite alternate;pointer-events:none}
                @keyframes is-glow{from{--gx:12%}to{--gx:58%}}
                @property --gx{syntax:"<percentage>";inherits:false;initial-value:20%}
                .is-pulse{position:absolute;left:0;bottom:0.375rem;width:100%;height:1.875rem;opacity:.22;pointer-events:none}
                .is-pulse path{stroke-dasharray:1400;stroke-dashoffset:1400;animation:is-beat 4.5s linear infinite}
                @keyframes is-beat{to{stroke-dashoffset:0}}

                .is-tag{position:relative;display:flex;align-items:center;gap:0.5rem;flex:none;
                    font-weight:900;font-size:0.75rem;letter-spacing:0.15em;color:var(--ink);background:var(--yel);
                    padding:0.44rem 0.75rem;border-radius:0.375rem;transform:rotate(-3deg)}
                .is-dot{width:0.5rem;height:0.5rem;border-radius:50%;background:#E5243B;box-shadow:0 0 0 0 rgba(229,36,59,.7);animation:is-ping 1.4s infinite}
                @keyframes is-ping{70%{box-shadow:0 0 0 8px rgba(229,36,59,0)}100%{box-shadow:0 0 0 0 rgba(229,36,59,0)}}

                .is-msg{position:relative;font-weight:700;font-size:0.9375rem;line-height:1.2;white-space:nowrap}
                .is-msg b{font-weight:900;font-size:1.1875rem;color:var(--yel)}

                .is-ticket{position:relative;flex:none;display:flex;align-items:stretch;height:2.5rem;cursor:pointer;border:0;padding:0;background:none;font:inherit;color:inherit;
                    filter:drop-shadow(0 6px 14px rgba(0,0,0,.45));transition:transform .2s}
                .is-ticket:hover{transform:translateY(-1px) rotate(-1deg)}
                .is-ticket:focus-visible{outline:2px solid var(--yel);outline-offset:4px;border-radius:0.5rem}
                .is-t-left{display:flex;align-items:center;padding:0 0.625rem 0 0.75rem;background:var(--pink);color:#fff;font-weight:800;font-size:0.625rem;letter-spacing:0.1em;
                    border-radius:0.5rem 0 0 0.5rem;writing-mode:horizontal-tb}
                .is-t-code{position:relative;display:flex;align-items:center;gap:0.625rem;padding:0 0.875rem 0 1rem;background:#fff;color:var(--ink);border-radius:0 0.5rem 0.5rem 0;
                    font-weight:900;font-size:1.125rem;letter-spacing:0.18em;overflow:hidden}
                .is-t-code::before{content:"";position:absolute;left:-1px;top:4px;bottom:4px;border-left:2px dashed var(--pink)}
                .is-t-code::after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;
                    background:linear-gradient(100deg,transparent,rgba(139,92,255,.35),transparent);animation:is-shine 3.2s ease-in-out infinite}
                @keyframes is-shine{0%,55%{left:-60%}100%{left:130%}}
                .is-copy{font-size:0.625rem;letter-spacing:0.06em;font-weight:800;color:var(--violet);border:1.5px solid var(--violet);border-radius:0.25rem;padding:0.18rem 0.38rem}
                .is-ticket.copied .is-copy{color:#fff;background:#18B26B;border-color:#18B26B}

                .is-timer{position:relative;flex:none;display:flex;align-items:center;gap:0.375rem;font-weight:700;font-size:0.6875rem;letter-spacing:0.06em;color:rgba(255,255,255,.7)}
                .is-u{display:flex;flex-direction:column;align-items:center;line-height:1}
                .is-u span{display:block;min-width:2.125rem;text-align:center;font-weight:900;font-size:1.125rem;color:#fff;background:rgba(255,255,255,.09);
                    border:1px solid rgba(255,255,255,.18);border-radius:0.375rem;padding:0.3rem 0.25rem}
                .is-u small{margin-top:0.2rem;font-size:0.53rem;letter-spacing:0.08em;color:rgba(255,255,255,.55)}
                .is-sep{font-weight:900;color:var(--pink);font-size:1rem;margin-top:-0.75rem}

                .is-cta{position:relative;flex:none;display:inline-flex;align-items:center;gap:0.5rem;height:2.5rem;padding:0 1.25rem;border-radius:999px;text-decoration:none;
                    background:linear-gradient(90deg,var(--yel),#FFB72E);color:var(--ink);font-weight:900;font-size:0.875rem;letter-spacing:.3px;
                    box-shadow:0 0 0 0 rgba(255,210,77,.6);animation:is-cta 2.4s infinite}
                .is-cta svg{transition:transform .2s}
                .is-cta:hover svg{transform:translateX(4px)}
                .is-cta:focus-visible{outline:2px solid #fff;outline-offset:3px}
                @keyframes is-cta{0%{box-shadow:0 0 0 0 rgba(255,210,77,.55)}70%{box-shadow:0 0 0 12px rgba(255,210,77,0)}100%{box-shadow:0 0 0 0 rgba(255,210,77,0)}}

                .is-close{position:absolute;right:1rem;top:50%;transform:translateY(-50%);width:2rem;height:2rem;border:0;border-radius:50%;cursor:pointer;
                    background:rgba(255,255,255,.08);color:rgba(255,255,255,.75);display:flex;align-items:center;justify-content:center}
                .is-close:hover{background:rgba(255,255,255,.18);color:#fff}

                @media (max-width:1360px){.is-u small{display:none}.is-sep{margin-top:0}.is-u span{min-width:30px;font-size:16px}.is-timer>span:first-child{display:none}}
                @media (max-width:1180px){.is-m-long{display:none}.is-cta .is-c-long{display:none}}
                @media (max-width:900px){.is-timer{display:none}}

                /* ===== ItaloStudy LAUNCH20 announcement bar: mobile ===== */
                .ism{--ink:#0E0A2B;--violet:#8B5CFF;--pink:#FF5FA2;--yel:#FFD24D;
                    position:relative;z-index:45;width:100%;height:46px;box-sizing:border-box;overflow:hidden;
                    background:var(--ink);color:#fff;font-family:Montserrat,system-ui,sans-serif;
                    display:flex;align-items:center;gap:7px;padding:0 4px 0 10px;border-bottom:1px solid rgba(139,92,255,.55)}
                @media (min-width:768px){.ism{display:none}}
                .ism *{box-sizing:border-box}
                .ism::before{content:"";position:absolute;inset:0;pointer-events:none;
                    background:radial-gradient(160px 60px at 10% 50%,rgba(139,92,255,.5),transparent 70%),
                               radial-gradient(160px 60px at 80% 50%,rgba(255,95,162,.3),transparent 70%)}

                .ism-dot{position:relative;flex:none;width:7px;height:7px;border-radius:50%;background:#E5243B;animation:ism-ping 1.4s infinite}
                @keyframes ism-ping{0%{box-shadow:0 0 0 0 rgba(229,36,59,.7)}70%{box-shadow:0 0 0 6px rgba(229,36,59,0)}100%{box-shadow:0 0 0 0 rgba(229,36,59,0)}}
                .ism-rot{position:relative;flex:1 1 auto;min-width:0;height:46px;overflow:hidden}
                .ism-rot div{position:absolute;left:0;right:0;top:0;height:46px;display:flex;flex-direction:column;justify-content:center;
                    font-weight:700;font-size:11px;line-height:1.15;opacity:0;transform:translateY(100%);transition:transform .45s,opacity .45s}
                .ism-rot div.on{opacity:1;transform:translateY(0)}
                .ism-rot div.out{opacity:0;transform:translateY(-100%)}
                .ism-rot b{display:block;color:var(--yel);font-weight:900;font-size:14px;letter-spacing:.2px;white-space:nowrap}
                .ism-rot span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:rgba(255,255,255,.85)}

                .ism-ticket{position:relative;flex:none;display:flex;align-items:stretch;height:30px;border:0;padding:0;background:none;font:inherit;color:inherit;cursor:pointer;
                    filter:drop-shadow(0 3px 6px rgba(0,0,0,.4));-webkit-tap-highlight-color:transparent}
                .ism-ticket:active{transform:scale(.96)}
                .ism-ticket:focus-visible{outline:2px solid var(--yel);outline-offset:2px;border-radius:6px}
                .ism-tl{display:flex;align-items:center;width:7px;background:var(--pink);border-radius:6px 0 0 6px}
                .ism-tc{position:relative;display:flex;align-items:center;gap:5px;padding:0 7px 0 8px;
                    background:#fff;color:var(--ink);border-radius:0 6px 6px 0;font-weight:900;font-size:13px;letter-spacing:1px;overflow:hidden}
                .ism-tc::before{content:"";position:absolute;left:-1px;top:3px;bottom:3px;border-left:1.5px dashed var(--pink)}
                .ism-tc::after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;
                    background:linear-gradient(100deg,transparent,rgba(139,92,255,.35),transparent);animation:ism-shine 3s ease-in-out infinite}
                @keyframes ism-shine{0%,55%{left:-60%}100%{left:130%}}
                .ism-copy{display:flex;color:var(--violet)}
                .ism-ticket.copied .ism-tc{color:#fff;background:#18B26B}
                .ism-ticket.copied .ism-copy{color:#fff}

                .ism-cta{position:relative;flex:none;display:inline-flex;align-items:center;gap:3px;height:30px;padding:0 10px;border-radius:999px;text-decoration:none;
                    background:linear-gradient(90deg,var(--yel),#FFB72E);color:var(--ink);font-weight:900;font-size:12.5px;animation:ism-cta 2.4s infinite;
                    -webkit-tap-highlight-color:transparent}
                .ism-cta:active{transform:scale(.96)}
                .ism-cta:focus-visible{outline:2px solid #fff;outline-offset:2px}
                @keyframes ism-cta{0%{box-shadow:0 0 0 0 rgba(255,210,77,.55)}70%{box-shadow:0 0 0 8px rgba(255,210,77,0)}100%{box-shadow:0 0 0 0 rgba(255,210,77,0)}}

                .ism-close{position:relative;flex:none;width:30px;height:46px;border:0;background:none;cursor:pointer;color:rgba(255,255,255,.65);padding:0;
                    display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent}
                .ism-life{position:absolute;left:0;bottom:0;height:2px;background:linear-gradient(90deg,var(--pink),var(--yel));transition:width 1s linear}

                .is-toast-pill{position:fixed;left:50%;top:76px;transform:translate(-50%,-10px);opacity:0;pointer-events:none;z-index:10000;
                    font-family:Montserrat,system-ui,sans-serif;font-weight:800;font-size:13px;color:#fff;background:#18B26B;padding:10px 16px;border-radius:10px;
                    box-shadow:0 10px 24px rgba(0,0,0,.25);white-space:nowrap;transition:all .25s}
                @media (max-width:767px){.is-toast-pill{top:auto;bottom:82px;transform:translate(-50%,10px)}}
                .is-toast-pill.show{opacity:1;transform:translate(-50%,0)}

                @media (max-width:350px){.ism{gap:5px;padding-left:8px}.ism-tc{font-size:12px;letter-spacing:.5px}.ism-cta{padding:0 8px;font-size:12px}.ism-rot b{font-size:13px}.ism-cta svg{display:none}}
                @media (prefers-reduced-motion:reduce){.is-bar *,.is-bar::before,.ism *{animation:none!important;transition:none!important}}
            `}</style>

            {/* Desktop Announcement Bar */}
            <div className="is-bar" role="region" aria-label="Launch offer">
                <svg className="is-pulse" viewBox="0 0 1400 30" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M0 18 H520 L545 18 L560 4 L580 28 L600 2 L618 24 L632 18 H1400" fill="none" stroke="#fff" strokeWidth="2" />
                </svg>

                <div className="is-tag">
                    <span className="is-dot" />
                    LAUNCH SALE
                </div>

                <div className="is-msg">
                    <b>20% OFF</b> <span className="is-m-long">the entire ItaloStudy store</span>
                </div>

                <button
                    type="button"
                    className={`is-ticket${copied ? ' copied' : ''}`}
                    onClick={() => copyCode()}
                    aria-label="Copy coupon code LAUNCH20"
                >
                    <span className="is-t-left">CODE</span>
                    <span className="is-t-code">
                        LAUNCH20 <span className="is-copy">{copied ? 'COPIED' : 'COPY'}</span>
                    </span>
                </button>

                <div className="is-timer" aria-live="off">
                    <span style={{ marginRight: 2 }}>ENDS IN</span>
                    <div className="is-u"><span>{timeLeft.days}</span><small>DAYS</small></div><span className="is-sep">:</span>
                    <div className="is-u"><span>{timeLeft.hours}</span><small>HRS</small></div><span className="is-sep">:</span>
                    <div className="is-u"><span>{timeLeft.mins}</span><small>MIN</small></div><span className="is-sep">:</span>
                    <div className="is-u"><span>{timeLeft.secs}</span><small>SEC</small></div>
                </div>

                <a className="is-cta" href="/products" onClick={handleClaim}>
                    Claim<span className="is-c-long" style={{ marginLeft: -4 }}>20% off</span>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                </a>

                <button className="is-close" type="button" onClick={handleClose} aria-label="Close offer bar">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                </button>
            </div>

            {/* Mobile Announcement Bar */}
            <div className="ism" role="region" aria-label="Launch offer">
                <span className="ism-dot" aria-hidden="true" />
                <div className="ism-rot" aria-live="off">
                    {[
                        { bold: '20% OFF', text: 'the entire store' },
                        { bold: 'Ends in', text: timeLeft.mobileSummary },
                        { bold: 'Launch sale', text: 'tap code to copy' },
                    ].map((s, i) => (
                        <div
                            key={i}
                            className={slideIdx === i ? 'on' : prevSlideIdx === i ? 'out' : ''}
                        >
                            <b>{s.bold}</b>
                            <span>{s.text}</span>
                        </div>
                    ))}
                </div>

                <button
                    type="button"
                    className={`ism-ticket${copied ? ' copied' : ''}`}
                    onClick={() => copyCode()}
                    aria-label="Copy coupon code LAUNCH20"
                >
                    <span className="ism-tl" />
                    <span className="ism-tc">
                        LAUNCH20
                        <span className="ism-copy">
                            {copied ? (
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                                </svg>
                            ) : (
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <rect x="9" y="9" width="12" height="12" rx="2" />
                                    <path d="M5 15V5a2 2 0 0 1 2-2h10" />
                                </svg>
                            )}
                        </span>
                    </span>
                </button>

                <a className="ism-cta" href="/products" onClick={handleClaim}>
                    Claim
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                </a>

                <button className="ism-close" type="button" onClick={handleClose} aria-label="Close offer bar">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                </button>

                <div className="ism-life" style={{ width: `${timeLeft.lifePct}%` }} />
            </div>

            <div className={`is-toast-pill${toastVisible ? ' show' : ''}`} role="status">
                LAUNCH20 copied. Paste it at checkout.
            </div>
        </>
    );
}
