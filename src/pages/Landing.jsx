import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, navigate, qs } from '../router.jsx';
import { useSession } from '../session.jsx';
import { usePageTitle } from '../hooks.js';
import { Icon } from '../components/ui.jsx';
import { LoginLink } from '../components/AuthModal.jsx';
import { goSection } from '../components/Layout.jsx';
import { Count, prefersReducedMotion, useReveal, useSpotlight } from '../fx.js';

/* ------------------------------------------------------------------ content (all of it describes real features of the system) */
const STEPS = [
  { icon: 'plus', title: 'Sign up', text: 'Enter your name, program and school details, and your school email.' },
  { icon: 'inbox', title: 'Enter the code', text: 'We email you a 6-digit code. Type it in to prove the email is yours.' },
  { icon: 'home', title: 'Log in', text: 'See the dashboard and your profile, including any council position you hold.' },
];

const TILES = [
  { cls: 't1 crimson', icon: 'home', title: 'Dashboard', text: 'Balance and activity at a glance' },
  { cls: 't2 blush', icon: 'receipt', title: 'Payments', text: 'Upload proof of payment' },
  { cls: 't3 grey', icon: 'inbox', title: 'Funding requests', text: 'Officers ask, the Mayor decides, and the reason stays on record' },
  { cls: 't4 dark', icon: 'user', title: 'Profiles', text: 'Photo, program, position' },
  { cls: 't5 blush', icon: 'book', title: 'Ledgers', text: 'College and university history' },
  { cls: 't6 grey', icon: 'bell', title: 'Announcements', text: 'University and college notices' },
  { cls: 't7 crimson', icon: 'shield', title: 'Audit trail', text: 'Every important action logged' },
];

const FAQ = (domain) => [
  ['Who can create an account?', `Any student with a ${domain} email address. A 6-digit code is sent to that mailbox and must be entered before the account is activated.`],
  ['How is a student’s annual fee divided?', 'Each verified payment is split 70% to the student’s college and 30% to the university central fund. The split is recorded separately, so the full fee is never counted twice.'],
  ['Who approves a funding request?', 'The College Mayor of that college approves or declines requests that officers submit. The administrator can review requests from every college.'],
  ['Can an officer approve their own request?', 'No. Officers submit requests; only the Mayor decides, and the decision and its reason stay attached to the request.'],
];

/* ------------------------------------------------------------------ small pieces */
function Eyebrow({ children, tone }) {
  return <span className={'bn-eyebrow' + (tone ? ' ' + tone : '')}><i aria-hidden="true" />{children}</span>;
}

/** Three steps shown as a carousel: buttons, dots, swipe, arrow keys and a gentle auto-advance that pauses on interaction. */
function Steps() {
  const n = STEPS.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const drag = useRef(null);
  const go = useCallback((d) => setI((v) => (v + d + n) % n), [n]);

  useEffect(() => {
    if (paused || prefersReducedMotion()) return undefined;
    const id = setInterval(() => go(1), 6500);
    return () => clearInterval(id);
  }, [paused, go]);

  const onKey = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  };
  const down = (e) => { drag.current = e.clientX; };
  const up = (e) => {
    if (drag.current == null) return;
    const dx = e.clientX - drag.current;
    drag.current = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  };

  return (
    <section className="bn-agenda bn-panel grey" id="how" aria-labelledby="how-title" data-reveal data-spot
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <header className="bn-head center">
        <Eyebrow>How it works</Eyebrow>
        <h2 id="how-title" className="bn-title">Get started in <em>three steps</em></h2>
        <p className="bn-sub">Registration takes a few minutes and only needs your school email.</p>
      </header>
      <div className="bn-carousel" role="group" aria-roledescription="carousel" aria-label="Steps to get started"
        tabIndex={0} onKeyDown={onKey} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
        <div className="bn-track">
          {STEPS.map((s, k) => {
            const off = ((k - i + 1 + n * 3) % n) - 1;     // -1 (left), 0 (centre), 1 (right)
            return (
              <article key={s.title} className={'bn-slide' + (off === 0 ? ' now' : '')} style={{ '--off': off }}
                aria-hidden={off !== 0} aria-label={`Step ${k + 1} of ${n}`}>
                <span className="bn-step">{k + 1}</span>
                <span className="bn-ico big"><Icon name={s.icon} /></span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </article>
            );
          })}
        </div>
      </div>
      <div className="bn-ctrl">
        <button type="button" className="bn-round" aria-label="Previous step" onClick={() => go(-1)}><span className="bn-chev l" /></button>
        <div className="bn-dots" role="tablist" aria-label="Choose a step">
          {STEPS.map((s, k) => (
            <button key={s.title} type="button" role="tab" aria-selected={k === i} aria-label={`Step ${k + 1}: ${s.title}`}
              className={k === i ? 'on' : ''} onClick={() => setI(k)} />
          ))}
        </div>
        <button type="button" className="bn-round" aria-label="Next step" onClick={() => go(1)}><span className="bn-chev r" /></button>
      </div>
    </section>
  );
}

/** The annual fee and where it goes. The segmented control only changes what is illustrated. */
function Fees({ cur, user }) {
  const [mode, setMode] = useState('both');
  const total = mode === 'both' ? 270 : mode === 'ins' ? 70 : 200;
  const fmt = (n) => `${cur}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const options = [['both', 'Both fees'], ['ins', 'Insurance'], ['csc', 'CSC']];
  return (
    <section className="bn-fees" aria-labelledby="fees-title">
      <div className="bn-panel blush bn-fee-main" data-reveal data-spot>
        <Eyebrow>Annual fees</Eyebrow>
        <h2 id="fees-title" className="bn-title">One fee, <em>fully traced</em></h2>
        <ul className="bn-checks">
          <li><Icon name="check" />Insurance {cur}70 + CSC {cur}200 per school year</li>
          <li><Icon name="check" />Upload proof as JPG, PNG or PDF (up to 5 MB)</li>
          <li><Icon name="check" />An officer verifies it and enters the physical receipt number</li>
          <li><Icon name="check" />Split recorded once: 70% college, 30% university</li>
        </ul>
        <div className="bn-price">
          <Count as="strong" to={270} prefix={cur} />
          <span>per school year</span>
        </div>
        {user
          ? <Link className="bn-btn" to="/payments">Open my payments</Link>
          : <Link className="bn-btn sm" to="/signup">Create account</Link>}
      </div>

      <div className="bn-panel dark bn-fee-split" data-reveal style={{ '--d': '120ms' }} data-spot>
        <div className="bn-seg" role="radiogroup" aria-label="Fee to illustrate">
          {options.map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={mode === k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{label}</button>
          ))}
        </div>
        <div className="bn-donut-wrap">
          <div className="bn-donut" style={{ '--p': 70 }} role="img" aria-label="70 percent college share, 30 percent university share">
            <div><small>Verified fee</small><strong>{fmt(total)}</strong></div>
          </div>
          <dl className="bn-split-list" aria-live="polite">
            <div><dt><i className="a" />College share · 70%</dt><dd>{fmt(total * 0.7)}</dd></div>
            <div><dt><i className="b" />University share · 30%</dt><dd>{fmt(total * 0.3)}</dd></div>
          </dl>
        </div>
        <p className="bn-note">Illustration of the rule above; real amounts come from verified payment records.</p>
      </div>
    </section>
  );
}

/** Accordion with an animated panel height. */
function Faq({ domain }) {
  const items = FAQ(domain);
  const [open, setOpen] = useState(0);
  return (
    <section className="bn-faq" id="faq" aria-labelledby="faq-title">
      <div className="bn-panel blush" data-reveal data-spot>
        <Eyebrow>FAQ</Eyebrow>
        <h2 id="faq-title" className="bn-title">Frequently <em>asked</em> questions</h2>
        <div className="bn-acc">
          {items.map(([q, a], k) => (
            <div key={q} className={'bn-acc-item' + (open === k ? ' open' : '')}>
              <h3>
                <button type="button" id={'faq-q' + k} aria-expanded={open === k} aria-controls={'faq-a' + k}
                  onClick={() => setOpen(open === k ? -1 : k)}>
                  <span>{q}</span><i aria-hidden="true" />
                </button>
              </h3>
              <div className="bn-acc-body" id={'faq-a' + k} role="region" aria-labelledby={'faq-q' + k}><div><p>{a}</p></div></div>
            </div>
          ))}
        </div>
      </div>
      <aside className="bn-panel crimson bn-faq-art" data-reveal style={{ '--d': '120ms' }} aria-hidden="true">
        <span className="bn-arc a1" /><span className="bn-arc a2" />
        <p>Every peso,<br /><em>accounted for.</em></p>
      </aside>
    </section>
  );
}

/** Email check: validates the school-email rule live, then carries the address into the sign-up form. */
function Join({ domain }) {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const suffix = domain.toLowerCase();
  const valid = /^[^\s@]+@[^\s@]+$/.test(email) && email.trim().toLowerCase().endsWith(suffix);
  const state = !email ? 'idle' : valid ? 'ok' : 'bad';
  const msg = !email ? `Use your ${domain} address.`
    : valid ? 'Looks good. We will email you a 6-digit code.'
      : `That is not a ${domain} address.`;
  const submit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    navigate('/signup' + qs({ email: email.trim() }));
  };
  return (
    <section className="bn-join" aria-labelledby="join-title">
      <div className="bn-panel crimson bn-join-form" data-reveal data-spot>
        <Eyebrow tone="light">Join</Eyebrow>
        <h2 id="join-title" className="bn-title">Join your <em>college</em></h2>
        <p className="bn-sub">Check your school email first, then continue to create your account.</p>
        <form onSubmit={submit} noValidate>
          <label className="bn-field">
            <span>School email</span>
            <input type="email" inputMode="email" autoComplete="email" placeholder={`you${domain}`} value={email}
              onChange={(e) => setEmail(e.target.value)} aria-invalid={touched && !valid} aria-describedby="join-msg" />
          </label>
          <p id="join-msg" className={'bn-hint ' + state} role="status">{msg}</p>
          <button className="bn-btn light" type="submit">Continue to sign up</button>
        </form>
      </div>
      <div className="bn-quick">
        <LoginLink className="bn-tile glassy" data-reveal data-spot><Icon name="user" /><b>Log in</b><small>Already registered</small></LoginLink>
        <Link className="bn-tile glassy" to="/signup" data-reveal style={{ '--d': '80ms' }} data-spot><Icon name="plus" /><b>Sign up</b><small>Create an account</small></Link>
        <a className="bn-tile glassy" href="#/" onClick={(e) => { e.preventDefault(); goSection('faq'); }} data-reveal style={{ '--d': '160ms' }} data-spot><Icon name="tag" /><b>Questions</b><small>Read the FAQ</small></a>
        <Link className="bn-tile dark" to="/verify" data-reveal style={{ '--d': '240ms' }} data-spot><Icon name="shield" /><b>Verify email</b><small>Enter your code</small></Link>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ page */
export default function Landing() {
  usePageTitle('Student council finance, made transparent');
  const { user, config } = useSession();
  const domain = config.allowedEmailDomain;
  const cur = config.currency || '₱';
  const root = useRef(null);
  useReveal(root);
  useSpotlight(root);

  return (
    <div className="wrap bn" ref={root}>
      {/* ---------------- hero */}
      <section className="bn-hero" id="hero" aria-labelledby="hero-title">
        <div className="bn-panel crimson bn-hero-main" data-spot>
          <span className="bn-arc a1" aria-hidden="true" /><span className="bn-arc a2" aria-hidden="true" /><span className="bn-arc a3" aria-hidden="true" />
          <div className="bn-hero-copy">
            <Eyebrow tone="light">WMSU student council finance</Eyebrow>
            <h1 id="hero-title">Know where every <em>peso</em> of the student council goes.</h1>
          </div>
          <aside className="bn-ledger" aria-label="Example of the dashboard">
            <div className="bn-ledger-top"><span>Fund balance</span><em>Example data</em></div>
            <Count as="strong" className="bn-ledger-num" to={18299.5} decimals={2} prefix={cur} />
            <div className="bn-meter"><i /></div>
            <div className="bn-ledger-rows">
              <div><span>Collected</span><b className="pos">{cur}30,450.00</b></div>
              <div><span>Spent</span><b className="neg">{cur}12,150.50</b></div>
            </div>
            <div className="bn-ledger-req">
              <div><span className="pill pending">Pending</span><strong>Leadership Training</strong><small>{cur}25,000.00 requested</small></div>
              <div><span className="pill approved">Approved</span><strong>Intramurals</strong><small>{cur}60,000.00 requested</small></div>
            </div>
          </aside>
        </div>

        <div className="bn-hero-row">
          <div className="bn-panel blush bn-fee" data-reveal data-spot>
            <small>Annual student fee</small>
            <Count as="strong" to={270} prefix={cur} />
            <span>Insurance {cur}70 + CSC {cur}200</span>
          </div>
          <div className="bn-panel bn-intro" data-reveal style={{ '--d': '100ms' }} data-spot>
            <p>Council Funds keeps collections, budgets, projects and expenses in one place. It is open to every verified student and managed by the officers you elected.</p>
            <div className="bn-actions">
              {user ? (
                <Link className="bn-btn" to="/dashboard">Open dashboard</Link>
              ) : (
                <>
                  <Link className="bn-btn sm" to="/signup">Create account</Link>
                  <LoginLink className="bn-btn ghost">Log in</LoginLink>
                </>
              )}
            </div>
            <ul className="bn-points">
              <li><Icon name="shield" />Verified school emails only</li>
              <li><Icon name="inbox" />College Mayor approval for funding</li>
            </ul>
          </div>
          <div className="bn-panel dark bn-split" data-reveal style={{ '--d': '200ms' }} data-spot>
            <span className="bn-arc a1" aria-hidden="true" />
            <small>College and university</small>
            <Count as="strong" to={70} suffix=" / 30" />
            <span>share of every verified fee</span>
          </div>
        </div>
      </section>

      {/* ---------------- features: six cards around a centre card */}
      <section className="bn-why" id="features" aria-labelledby="why-title">
        <article className="bn-panel crimson bn-why-center" data-reveal data-spot>
          <Eyebrow tone="light">Features</Eyebrow>
          <h2 id="why-title" className="bn-title">Everything the council needs, <em>nothing it doesn’t</em></h2>
          <p>One system for the money side of student government, from the first fee payment to the last receipt.</p>
        </article>
        {[
          ['shield', 'Verified students only', `Sign up with your ${domain} email and confirm it with a one-time code. No code, no account.`],
          ['wallet', 'Live fund balance', 'Total collected, total spent and what is left for each project, always calculated from the records and never typed in by hand.'],
          ['inbox', 'Funding requests', 'Officers submit proposals to their College Mayor. Decisions and reasons are kept with the request.'],
          ['book', 'Full ledger', 'Every peso in and out on one page. Filter by date or type to prepare reports.'],
          ['badge', 'Real profiles', 'Profile picture, college, program, school year and contact number, plus the council position each student holds.'],
          ['users', 'Role-based access', 'Students, officers and the administrator each see and do only what their role allows.'],
        ].map(([icon, title, text], k) => (
          <article key={title} className="bn-card" data-reveal style={{ '--d': `${(k % 3) * 90}ms` }} data-spot>
            <span className="bn-ico"><Icon name={icon} /></span>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>

      {/* ---------------- steps carousel */}
      <Steps />

      {/* ---------------- fees */}
      <Fees cur={cur} user={user} />

      {/* ---------------- tiles */}
      <section className="bn-gallery" aria-labelledby="gal-title">
        <header className="bn-head">
          <Eyebrow>Inside the system</Eyebrow>
          <h2 id="gal-title" className="bn-title">What you can <em>do together</em></h2>
        </header>
        <div className="bn-mosaic">
          {TILES.map((t, k) => (
            <article key={t.title} className={'bn-mtile ' + t.cls} data-reveal style={{ '--d': `${k * 70}ms` }} data-spot tabIndex={0}>
              <span className="bn-arc a1" aria-hidden="true" /><span className="bn-arc a2" aria-hidden="true" />
              <span className="bn-ico"><Icon name={t.icon} /></span>
              <div className="bn-mcap"><b>{t.title}</b><small>{t.text}</small></div>
            </article>
          ))}
        </div>
      </section>

      {/* ---------------- decision trail */}
      <section className="bn-trail" aria-labelledby="trail-title">
        <div className="bn-panel blush" data-reveal data-spot>
          <div className="bn-trail-head">
            <div>
              <Eyebrow>Accountability</Eyebrow>
              <h2 id="trail-title" className="bn-title">Every decision <em>leaves a trail</em></h2>
            </div>
            <span className="bn-tag">Example</span>
          </div>
          <div className="bn-thread">
            <article className="bn-msg" data-reveal>
              <span className="bn-avatar"><Icon name="badge" /></span>
              <div><b>Council officer</b><p>Submitted a funding request for <strong>Leadership Training</strong> ({cur}25,000.00) with the event details.</p></div>
              <span className="pill pending">Pending</span>
            </article>
            <article className="bn-msg right" data-reveal style={{ '--d': '120ms' }}>
              <span className="bn-avatar"><Icon name="users" /></span>
              <div><b>College Mayor</b><p>Reviewed the request against the college budget and recorded the decision with a reason.</p></div>
              <span className="pill approved">Approved</span>
            </article>
            <article className="bn-msg" data-reveal style={{ '--d': '240ms' }}>
              <span className="bn-avatar"><Icon name="book" /></span>
              <div><b>System</b><p>The action is written to the audit trail, and the college ledger shows the movement of funds.</p></div>
              <span className="pill">Logged</span>
            </article>
          </div>
        </div>
      </section>

      {/* ---------------- join + faq */}
      <Join domain={domain} />
      <Faq domain={domain} />
    </div>
  );
}
