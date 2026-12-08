import { useEffect, useRef, useState } from 'react';
import { Link, navigate, useRoute } from '../router.jsx';
import { useSession } from '../session.jsx';
import { useBodyClass } from '../hooks.js';
import { useScrollState } from '../fx.js';
import { Avatar, FlashBox, Icon, Pill } from './ui.jsx';
import { LoginLink } from './AuthModal.jsx';

/** Scroll to a section of the landing page (hash URLs are taken by the router, so plain #anchors can't be used). */
export function goSection(id) {
  const scroll = () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  if (parseHashPath() !== '/') {
    navigate('/');
    setTimeout(scroll, 60);
  } else {
    scroll();
  }
}
const parseHashPath = () => (window.location.hash.replace(/^#/, '').split('?')[0] || '/');

/* ------------------------------------------------------------------ public pages: landing, login, sign up, verify */
export function PublicLayout({ children }) {
  const { user, config } = useSession();
  const { path } = useRoute();
  const [open, setOpen] = useState(false);          // mobile menu
  const scrolled = useScrollState();                // header look + scroll progress bar
  useBodyClass('pub');

  // The menu closes after every navigation and on Escape; the page behind it cannot scroll while it is open.
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('navlock');
    return () => { window.removeEventListener('keydown', onKey); document.body.classList.remove('navlock'); };
  }, [open]);

  const jump = (id) => (e) => { e.preventDefault(); setOpen(false); goSection(id); };
  return (
    <>
      <a className="skiplink" href="#main-content" onClick={(e) => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}>Skip to content</a>
      <div className="scrollprogress" aria-hidden="true" />
      <header className={'pubhead' + (scrolled ? ' scrolled' : '')}><div className="wrap pubbar">
        <div className="pubidentity">
          <a className="wmsu-link" href="https://wmsu.edu.ph/" aria-label="Western Mindanao State University website" title="Visit WMSU website" />
          <a className="brand" href="#/" onClick={jump('hero')}><span className="logo">₱</span><span>Council Funds</span></a>
        </div>
        <button type="button" className={'navtoggle' + (open ? ' on' : '')} aria-expanded={open} aria-controls="pubnav"
          aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((v) => !v)}>
          <span /><span /><span />
        </button>
        <nav id="pubnav" className={'pubnav' + (open ? ' open' : '')} aria-label="Main">
          <a className="home-link" href="#/" onClick={jump('hero')}>Home</a>
          <a href="#/" onClick={jump('features')}>Features</a>
          <a href="#/" onClick={jump('how')}>How it works</a>
          <a href="#/" onClick={jump('faq')}>FAQ</a>
          {user
            ? <Link className="btn" to="/dashboard">Open dashboard</Link>
            : <>
                <LoginLink className="keep" onClick={() => setOpen(false)}>Log in</LoginLink>
                <Link className="btn" to="/signup">Sign up</Link>
              </>}
        </nav>
      </div></header>
      {open && <div className="navscrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <main className="pubmain" id="main-content" tabIndex={-1}>{children}</main>
      <footer className="pubfoot"><div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <Link className="brand" to="/"><span className="logo">₱</span><span>Council Funds</span></Link>
            <p>Collections, budgets, projects and expenses of the student council in one transparent place.</p>
          </div>
          <nav aria-label="Explore">
            <h4>Explore</h4>
            <a href="#/" onClick={jump('features')}>Features</a>
            <a href="#/" onClick={jump('how')}>How it works</a>
            <a href="#/" onClick={jump('faq')}>Questions</a>
          </nav>
          <nav aria-label="Account">
            <h4>Account</h4>
            {user
              ? <Link to="/dashboard">Dashboard</Link>
              : <>
                  <LoginLink>Log in</LoginLink>
                  <Link to="/signup">Create an account</Link>
                </>}
          </nav>
        </div>
        <div className="foot-base">
          <span>&copy; {new Date().getFullYear()} Council Funds &middot; Western Mindanao State University</span>
          <span>Sign-ups are limited to <code>{config.allowedEmailDomain}</code> email addresses.</span>
        </div>
      </div></footer>
    </>
  );
}

/* ------------------------------------------------------------------ logged-in pages: sidebar + <main> */
function NavLink({ to, active, icon, children }) {
  return <Link to={to} className={active ? 'on' : ''}><Icon name={icon} />{children}</Link>;
}

export function AppShell({ children }) {
  const { user, nav, pending, signOut } = useSession();
  const { path } = useRoute();
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);
  const accountButtonRef = useRef(null);
  useBodyClass('');
  const on = (p) => path === p || path.startsWith(p + '/');
  const level = user?.level;
  const staff = ['admin', 'officer', 'mayor'].includes(level);
  const adminOrMayor = level === 'admin' || level === 'mayor';

  // keep the page at the top and the focus sensible after each navigation
  useEffect(() => {
    window.scrollTo(0, 0);
    setAccountMenuOpen(false);
  }, [path]);

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 900px)');
    const keepMobileNavigationVisible = () => {
      if (mobile.matches) setSidebarHidden(false);
    };
    keepMobileNavigationVisible();
    mobile.addEventListener('change', keepMobileNavigationVisible);
    return () => mobile.removeEventListener('change', keepMobileNavigationVisible);
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    const onPointerDown = (event) => {
      if (!accountMenuRef.current?.contains(event.target)) setAccountMenuOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
        accountButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountMenuOpen]);

  return (
    <>
      <aside className={`side${sidebarHidden ? ' is-collapsed' : ''}`} inert={sidebarHidden}>
        <Link className="brand" to="/dashboard"><span className="logo">₱</span><span>Council Funds<small>Student council finance</small></span></Link>
        <nav aria-label="Main">
          <NavLink to="/dashboard" active={on('/dashboard')} icon="home">Dashboard</NavLink>
          <NavLink to="/announcements" active={on('/announcements')} icon="bell">Announcements</NavLink>
          <NavLink to="/payments" active={on('/payments')} icon="receipt">{staff ? 'Payments' : 'My payments'}</NavLink>
          {staff && (
            <>
              <Link to="/requests" className={on('/requests') ? 'on' : ''}><Icon name="inbox" />Requests{pending ? <span className="badge">{pending}</span> : null}</Link>
              <NavLink to="/college-ledger" active={on('/college-ledger')} icon="book">College history</NavLink>
              {level === 'admin' && <NavLink to="/university-ledger" active={on('/university-ledger')} icon="wallet">University fund</NavLink>}
              {adminOrMayor && <NavLink to="/audit" active={on('/audit')} icon="shield">Audit trail</NavLink>}
              {adminOrMayor && <NavLink to="/members" active={on('/members')} icon="users">Members</NavLink>}
              {level === 'admin' && <NavLink to="/mayors" active={on('/mayors')} icon="shield">Mayor assignments</NavLink>}
              {level === 'admin' && <NavLink to="/enrollments" active={on('/enrollments')} icon="users">Enrollment records</NavLink>}
              {level === 'admin' && <NavLink to="/catalog" active={on('/catalog')} icon="book">College/program catalog</NavLink>}
              {adminOrMayor && nav.map((g) => (
                <div key={g.title}>
                  <div className="grp">{g.title}</div>
                  {g.items.map((it) => (
                    <NavLink key={it.key} to={`/crud/${it.key}`} active={on(`/crud/${it.key}`)} icon={it.icon}>{it.title}</NavLink>
                  ))}
                </div>
              ))}
            </>
          )}
        </nav>
        <div className="me" ref={accountMenuRef}>
          <button ref={accountButtonRef} className="me-who" type="button" aria-expanded={accountMenuOpen}
            aria-controls="account-menu" onClick={() => setAccountMenuOpen((open) => !open)}>
            <Avatar name={user.name} photo={user.profile_photo} />
            <span><strong>{user.name}</strong><Pill kind={user.level}>{user.label}</Pill></span>
          </button>
          {accountMenuOpen && (
            <div className="me-menu" id="account-menu">
              <Link to="/profile" onClick={() => setAccountMenuOpen(false)}><Icon name="user" />Profile</Link>
              <form onSubmit={(e) => { e.preventDefault(); setAccountMenuOpen(false); signOut(); }}>
                <button type="submit"><Icon name="logout" />Log out</button>
              </form>
            </div>
          )}
        </div>
      </aside>
      <main className={`main${sidebarHidden ? ' sidebar-expanded' : ''}`}>
        <button className={`sidebar-toggle${sidebarHidden ? ' is-collapsed' : ''}`} type="button"
          aria-label={sidebarHidden ? 'Show navigation sidebar' : 'Hide navigation sidebar'}
          aria-expanded={!sidebarHidden} onClick={() => setSidebarHidden((hidden) => !hidden)}>
          <Icon name="chevronLeft" />
        </button>
        <FlashBox />
        {children}
      </main>
    </>
  );
}
