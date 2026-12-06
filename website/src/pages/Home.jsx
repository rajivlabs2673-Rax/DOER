import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { to } from '../config';
import { DotMatrix } from '../components/DotMatrix';
import { BrowserWindow, IPhone } from '../components/Devices';
import { Reveal } from '../components/Fx';
import { Footer, Header, StoreBadges } from '../components/Layout';

export const meta = {
  title: 'DOER — Lock in. No way out.',
  description:
    'One tap blocks porn, social media and every distraction for 1 to 10 hours, on your iPhone and in your browser. It can’t be stopped early. Free.',
};

const ease = [0.22, 1, 0.36, 1];
const rise = (delay) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease, delay },
});

function Hero() {
  return (
    <section className="hero">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <motion.p className="eyebrow" {...rise(0)}>Free for iPhone and every browser</motion.p>
          <motion.h1 {...rise(0.06)}>
            Lock in.<br /><span className="dim">No way out.</span>
          </motion.h1>
          <motion.p className="lede" {...rise(0.12)}>
            One tap blocks porn, social media and every distraction for hours. It can’t be stopped early, so the work you keep
            putting off finally gets done.
          </motion.p>
          <motion.div {...rise(0.18)}>
            <StoreBadges />
          </motion.div>
        </div>
        <motion.div className="hero-visual" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.1, ease, delay: 0.1 }}>
          <IPhone src="img/shots/iphone-home.jpg" priority
            alt="DOER on iPhone: locked, 2 hours 47 minutes left, 2 of 4 to-dos done, a 5-day streak." />
        </motion.div>
      </div>
      <Reveal className="wrap works-on" y={8}>
        <span>Works on</span>
        {['iPhone', 'Chrome', 'Arc', 'Edge', 'Brave', 'Comet', 'Opera', 'Firefox', 'Safari'].map((b) => <b key={b}>{b}</b>)}
      </Reveal>
    </section>
  );
}

/**
 * A 19-second recording of the real extension: write a goal, lock for 3 hours, x.com gets blocked,
 * YouTube still finds work videos. Plays muted and looping only while on screen, never for people
 * who ask for reduced motion, and can always be paused.
 */
const DEMO_STEPS = [
  [0, 'Write your goal'],
  [3.4, 'Pick the hours and lock'],
  [7.3, 'Distractions are blocked'],
  [12.0, 'YouTube for work only'],
];

function Demo() {
  const video = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [time, setTime] = useState(0);
  const step = DEMO_STEPS.findLastIndex(([at]) => time >= at);

  useEffect(() => {
    const v = video.current;
    if (!v || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !userPaused) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.4 });
    io.observe(v);
    return () => io.disconnect();
  }, [userPaused]);

  const toggle = () => {
    const v = video.current;
    if (v.paused) { setUserPaused(false); v.play().catch(() => {}); }
    else { setUserPaused(true); v.pause(); }
  };

  return (
    <section className="demo" id="demo" aria-labelledby="demo-title">
      <div className="wrap">
        <Reveal className="section-head">
          <p className="kicker">See it in action</p>
          <h2 id="demo-title">Twenty seconds to locked in.</h2>
          <p className="section-sub">Write your goal, pick the hours, lock. Then try opening something you shouldn’t.</p>
        </Reveal>
        <Reveal className="demo-frame" delay={0.05}>
          <video ref={video} src={to('video/doer-demo.mp4')} poster={to('video/doer-demo-poster.jpg')} width="1440" height="900"
            muted loop playsInline preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            aria-label="Demo: writing the goal “Ship the pricing page” in DOER, locking for 3 hours, x.com showing DOER’s block page with the countdown, and YouTube in Focus mode with a search for “how to raise a seed round”." />
          <button type="button" className="demo-toggle" onClick={toggle} aria-label={playing ? 'Pause the demo' : 'Play the demo'}>
            {playing ? (
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="3.5" y="2.5" width="3" height="11" rx="1" /><rect x="9.5" y="2.5" width="3" height="11" rx="1" /></svg>
            ) : (
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4.5 2.8v10.4a.8.8 0 0 0 1.2.7l8.4-5.2a.8.8 0 0 0 0-1.4L5.7 2.1a.8.8 0 0 0-1.2.7Z" /></svg>
            )}
          </button>
        </Reveal>
        <Reveal as="ol" className="demo-steps" delay={0.1}>
          {DEMO_STEPS.map(([at, label], i) => (
            <li key={label} className={i === step ? 'on' : ''}>
              <button type="button" onClick={() => {
                const v = video.current;
                v.currentTime = at;
                if (v.paused) { setUserPaused(false); v.play().catch(() => {}); }
              }}>
                <span className="demo-num">{i + 1}</span>{label}
              </button>
            </li>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

const PEOPLE = [
  {
    id: 'founder',
    tab: 'Building a company',
    site: 'x.com',
    title: 'Ship, not scroll.',
    body: 'Lock X, Reddit, LinkedIn and the news for three hours. Your goal sits on every page you try to open, so you remember what you’re here for.',
    points: [
      'Videos on fundraising, sales, design and code still play',
      'Today’s to-dos are one click away in the toolbar',
      'Start it on your laptop, and your iPhone locks too',
    ],
    alt: 'A blocked x.com page: “Ship the MVP to our first 100 users”, 2:58:39 left. The DOER popup shows 2 of 4 to-dos done.',
  },
  {
    id: 'student',
    tab: 'Studying',
    site: 'instagram.com',
    title: 'The chapter gets finished.',
    body: 'Instagram, Netflix and the feed wait until the timer runs out. Lectures and one-shot revision videos still play.',
    points: [
      'Class 10 and 12, JEE, NEET, A level, GCSE and more',
      'Shorts and recommendations stay hidden',
      'Porn is blocked, always',
    ],
    alt: 'A blocked instagram.com page: “Finish physics chapter 2”, with the countdown and today’s study to-dos.',
  },
  {
    id: 'creator',
    tab: 'Creating',
    site: 'netflix.com',
    title: 'The video goes out.',
    body: 'Netflix and the feeds wait. Tutorials for your editor and your research still load, so the upload goes out on time.',
    points: [
      'Premiere, DaVinci Resolve and Blender tutorials play',
      'Pick which kinds of sites to block',
      'Add any site of your own to the list',
    ],
    alt: 'A blocked netflix.com page: “Edit and publish this week’s video”, with the countdown and the editing to-dos.',
  },
];

function Who() {
  const [active, setActive] = useState(0);
  const p = PEOPLE[active];
  return (
    <section className="who" id="who" aria-labelledby="who-title">
      <div className="wrap">
        <Reveal className="section-head">
          <p className="kicker">Who it’s for</p>
          <h2 id="who-title">For anyone with real work to do.</h2>
          <p className="section-sub">Founders, people at a job, creators and students. Whatever you’re building, the feed can wait.</p>
        </Reveal>

        <Reveal className="segmented" role="tablist" aria-label="Who it’s for">
          {PEOPLE.map((x, i) => (
            <button key={x.id} role="tab" type="button" aria-selected={i === active} aria-controls="who-panel"
              className={i === active ? 'on' : ''} onClick={() => setActive(i)}>
              {i === active && <motion.span layoutId="seg" className="seg-thumb" transition={{ duration: 0.35, ease }} />}
              <span className="seg-label">{x.tab}</span>
            </button>
          ))}
        </Reveal>

        <Reveal className="who-grid" id="who-panel" role="tabpanel" delay={0.05}>
          <div className="who-copy">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.3, ease }}>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
                <ul className="points">{p.points.map((t) => <li key={t}>{t}</li>)}</ul>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="who-visual">
            <BrowserWindow url={p.site} extensionActive>
              {PEOPLE.map((x, i) => (
                <img key={x.id} className={'fade-layer' + (i === active ? ' on' : '')} src={to(`img/shots/block-${x.id}.jpg`)}
                  alt={i === active ? x.alt : ''} aria-hidden={i !== active} width="2200" height="1375" loading="lazy" />
              ))}
            </BrowserWindow>
            <div className="popup" aria-hidden="true">
              {PEOPLE.map((x, i) => (
                <img key={x.id} className={'fade-layer' + (i === active ? ' on' : '')} src={to(`img/shots/popup-${x.id}.png`)}
                  alt="" width="720" height="1280" loading="lazy" />
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const STEPS = [
  ['1', 'Write your goal', '“Ship the pricing page.” “Finish physics chapter 2.” It’s on every page you try to escape to.'],
  ['2', 'Pick your time', '1, 3, 5 or 10 hours in the browser. 5 hours on iPhone.'],
  ['3', 'Lock in', 'Everything’s blocked until the timer ends. No pause, no cancel, no “just five minutes”.'],
];
const CATEGORIES = ['Social media', 'YouTube', 'Video and streaming', 'Music', 'News', 'Shopping', 'VPNs and proxies', 'Your own sites'];

function How() {
  return (
    <section className="how" id="how" aria-labelledby="how-title">
      <div className="wrap">
        <Reveal className="section-head">
          <p className="kicker">How it works</p>
          <h2 id="how-title">Three steps. Then nothing to decide.</h2>
        </Reveal>
        <div className="steps">
          {STEPS.map(([n, title, body], i) => (
            <Reveal key={n} delay={i * 0.06} className="step">
              <DotMatrix className="step-num" text={n} on="#fff" off="#222" />
              <h3>{title}</h3>
              <p>{body}</p>
            </Reveal>
          ))}
        </div>
        <Reveal className="blocked-list">
          <span>You choose what’s blocked</span>
          <div className="chips">{CATEGORIES.map((c) => <span key={c}>{c}</span>)}</div>
        </Reveal>
      </div>
    </section>
  );
}

const SEARCHES = [
  ['how to raise a seed round', true],
  ['cold email for B2B sales', true],
  ['figma auto layout tutorial', true],
  ['organic chemistry class 12 one shot', true],
  ['davinci resolve colour grading', true],
  ['Shorts', false],
  ['music videos and gaming', false],
  ['vlogs, trailers and the home feed', false],
];

function Check({ ok }) {
  return ok ? (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#30d158" /><path d="m6 10.2 2.6 2.6L14 7.4" fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ) : (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#3a3a3c" /><path d="m7 7 6 6m0-6-6 6" stroke="#9a9a9e" strokeWidth="2" strokeLinecap="round" /></svg>
  );
}

function Feature({ id, kicker, title, body, children, visual, flip, className = '' }) {
  return (
    <section className={'feature ' + className + (flip ? ' flip' : '')} id={id}>
      <div className="wrap feature-grid">
        <Reveal className="feature-copy">
          <p className="kicker">{kicker}</p>
          <h2>{title}</h2>
          <p className="feature-body">{body}</p>
          {children}
        </Reveal>
        <Reveal className="feature-visual" delay={0.08}>{visual}</Reveal>
      </div>
    </section>
  );
}

function Features() {
  return (
    <div id="features">
      <Feature
        kicker="YouTube Focus mode"
        title="YouTube for work and study. Nothing else."
        body="During a lock, YouTube becomes a blank page with a search bar. Search for what you’re working on. Videos of 4 minutes or more that are clearly about a subject or a skill play. The rest stays dark."
        visual={
          <BrowserWindow url="youtube.com">
            <img src={to('img/shots/yt-home.jpg')} width="2000" height="1250" loading="lazy"
              alt="YouTube in Focus mode: only a search bar and the words “Search for what you’re studying or working on”." />
          </BrowserWindow>
        }
      >
        <ul className="searches" aria-label="Examples">
          {SEARCHES.map(([q, ok]) => (
            <li key={q} className={ok ? '' : 'no'}><Check ok={ok} /><span>{q}</span><small>{ok ? 'Plays' : 'Hidden'}</small></li>
          ))}
        </ul>
      </Feature>

      <Feature
        flip
        kicker="Porn Shield"
        title="Porn blocked. All the time."
        body="Not just during a lock. Porn Shield stays on for good, so the hard moments aren’t a decision you have to make."
        visual={<Shield />}
      />

      <Feature
        className="sync-feature"
        kicker="iPhone and browser"
        title="Lock one. Lock them all."
        body="Start a lock on your iPhone and every browser you’ve signed in to locks too. Your to-dos and settings follow you."
        visual={
          <div className="phone-stage">
            <IPhone src="img/shots/iphone-todos.jpg"
              alt="DOER’s to-do list on iPhone: “Ship onboarding flow” with steps, some done, and “Reply to 3 investor emails” checked off." />
          </div>
        }
      >
        <ul className="points">
          <li>Sign in with Google, only if you want sync</li>
          <li>Opening a blocked app brings you back to DOER</li>
          <li>Settings can’t change while a lock runs</li>
        </ul>
      </Feature>
    </div>
  );
}

function Shield() {
  return (
    <div className="shield">
      <div className="shield-big">
        <span className="shield-num">500,000+</span>
        <span>adult sites blocked, always</span>
      </div>
      <div className="shield-rows">
        <div><b>Page check</b><span>New sites no list knows yet are caught from what’s on the page.</span></div>
        <div><b>SafeSearch forced</b><span>On Google, Bing and DuckDuckGo, with YouTube Restricted Mode.</span></div>
        <div><b>Can’t be switched off</b><span>Not during a lock, not after. That’s the point.</span></div>
      </div>
    </div>
  );
}

const PRIVATE = [
  ['On your device', 'Every block, page check and YouTube check happens in your browser or on your phone.'],
  ['No history, ever', 'DOER never sends the sites you visit anywhere. Not to us, not to anyone.'],
  ['No ads, no trackers', 'No analytics, no ad networks, nothing sold. It’s free and it stays that way.'],
];

function Private() {
  return (
    <section className="private" id="privacy" aria-labelledby="private-title">
      <div className="wrap">
        <Reveal className="section-head">
          <p className="kicker">Private by design</p>
          <h2 id="private-title">What you’re fighting is your business.</h2>
        </Reveal>
        <div className="private-grid">
          {PRIVATE.map(([title, body], i) => (
            <Reveal key={title} delay={i * 0.06} className="private-card">
              <h3>{title}</h3>
              <p>{body}</p>
            </Reveal>
          ))}
        </div>
        <Reveal className="center"><a className="text-link" href={to('privacy/')}>Read the privacy policy</a></Reveal>
      </div>
    </section>
  );
}

export const FAQ = [
  ['Can I stop a lock early?', 'No. That’s what makes it work. Once a lock starts, it runs until the timer ends, even if you restart your browser or your phone.'],
  ['Is DOER only for students?', 'No. It’s for anyone with work that matters more than the feed: founders, people at a job, creators and students.'],
  ['Is DOER free?', 'Yes. No ads, no subscription, no premium tier.'],
  ['Which browsers does it work in?', 'Chrome, Arc, Comet, Edge, Brave and Opera, plus Firefox and Safari. Install it in every browser you use, since a browser without DOER isn’t blocked.'],
  ['Do I need an account?', 'No. Everything works without one. Signing in with Google is only for syncing a lock, your to-dos and settings between your iPhone and your browsers.'],
  ['Can I still watch study or work videos on YouTube?', 'Yes. In Focus mode a video plays when it’s 4 minutes or longer and clearly about a school subject or a work skill, like fundraising, sales, design, code or editing. Shorts and recommendations stay hidden.'],
  ['What about VPNs?', 'During a lock, DOER switches off VPN and proxy extensions in your browser and switches them back on afterwards. VPN sites are blocked too.'],
  ['Does DOER see what I browse?', 'No. Pages are checked on your device and nothing about your browsing leaves it.'],
];

function Faq() {
  return (
    <section className="faq" id="faq" aria-labelledby="faq-title">
      <div className="wrap narrow">
        <Reveal className="section-head">
          <p className="kicker">FAQ</p>
          <h2 id="faq-title">Questions</h2>
        </Reveal>
        <div className="faq-list">
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}<span aria-hidden="true" /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Get() {
  return (
    <section className="get" id="get" aria-labelledby="get-title">
      <div className="wrap">
        <Reveal className="get-card">
          <DotMatrix className="get-clock" text="5:00:00" on="#fff" off="#1c1c1c" label="5 hours" />
          <h2 id="get-title">Five hours from now, you’ll be glad you did.</h2>
          <StoreBadges center />
        </Reveal>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <main id="main">
        <Hero />
        <Demo />
        <Who />
        <How />
        <Features />
        <Private />
        <Faq />
        <Get />
      </main>
      <Footer />
    </>
  );
}
