import { useEffect, useState } from 'react';
import { matchPath, navigate, useRoute, Link } from './router.jsx';
import { useSession } from './session.jsx';
import { useBodyClass } from './hooks.js';
import { AppShell, PublicLayout } from './components/Layout.jsx';
import { Icon } from './components/ui.jsx';
import { useAuthModal } from './components/AuthModal.jsx';

import Landing from './pages/Landing.jsx';
import Signup from './pages/Signup.jsx';
import Verify from './pages/Verify.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Profile from './pages/Profile.jsx';
import Announcements from './pages/Announcements.jsx';
import Payments from './pages/Payments.jsx';
import Requests from './pages/Requests.jsx';
import Members from './pages/Members.jsx';
import Mayors from './pages/Mayors.jsx';
import Enrollments from './pages/Enrollments.jsx';
import Catalog from './pages/Catalog.jsx';
import CollegeLedger from './pages/CollegeLedger.jsx';
import UniversityLedger from './pages/UniversityLedger.jsx';
import Ledger from './pages/Ledger.jsx';
import Audit from './pages/Audit.jsx';
import Crud from './pages/Crud.jsx';

/**
 * One row per screen. `layout`: 'public' (top bar + footer) or 'app' (sidebar, needs a login).
 * `guest`: only for logged-out visitors (logged-in users are sent to the dashboard).
 * Each old *.php page became one hash route: payments.php -> #/payments, crud.php?t=budget -> #/crud/budget, ...
 */
const ROUTES = [
  { path: '/', page: Landing, layout: 'public' },
  { path: '/login', page: LoginRoute, layout: 'public', guest: true },   // no page any more: opens the log-in pop-up over the home page
  { path: '/signup', page: Signup, layout: 'public', guest: true },
  { path: '/verify', page: Verify, layout: 'public' },

  { path: '/dashboard', page: Dashboard, layout: 'app' },
  { path: '/profile', page: Profile, layout: 'app' },
  { path: '/announcements', page: Announcements, layout: 'app' },
  { path: '/payments', page: Payments, layout: 'app' },
  { path: '/requests', page: Requests, layout: 'app' },
  { path: '/members', page: Members, layout: 'app' },
  { path: '/mayors', page: Mayors, layout: 'app' },
  { path: '/enrollments', page: Enrollments, layout: 'app' },
  { path: '/catalog', page: Catalog, layout: 'app' },
  { path: '/college-ledger', page: CollegeLedger, layout: 'app' },
  { path: '/university-ledger', page: UniversityLedger, layout: 'app' },
  { path: '/ledger', page: Ledger, layout: 'app' },
  { path: '/audit', page: Audit, layout: 'app' },
  { path: '/crud/:t/new', page: Crud, layout: 'app' },
  { path: '/crud/:t/:id/edit', page: Crud, layout: 'app' },
  { path: '/crud/:t', page: Crud, layout: 'app' },
];

function find(path) {
  for (const r of ROUTES) {
    const params = matchPath(r.path, path);
    if (params) return { ...r, params };
  }
  return null;
}

function Notice({ title, children }) {
  return <div className="wrap"><div className="card authcard narrow" style={{ margin: '40px auto' }}><h1>{title}</h1>{children}</div></div>;
}


/** "#/login" (redirects, the "please log in" guard, old bookmarks) shows the home page with the log-in pop-up on top. */
function LoginRoute({ query }) {
  const { open } = useAuthModal();
  useEffect(() => { open({ next: query?.next }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Landing />;
}

// What the database error usually means and what to do about it (display only; nothing here changes how the system works).
function dbHelp(message) {
  const m = String(message || '');
  if (/2002|refused|timed out|No such file|getaddrinfo/i.test(m)) return ['MySQL/MariaDB is not running or not reachable.', ['Start MySQL in the XAMPP Control Panel (or start your MariaDB service).', 'Check DB_HOST and DB_PORT in config.php. XAMPP normally uses 127.0.0.1 and 3306.']];
  if (/1049|Unknown database/i.test(m)) return ['The database has not been created yet.', ['Open setup.php once and create the administrator account. It creates the student_council_funds database and its tables.']];
  if (/1045|Access denied/i.test(m)) return ['MySQL refused the user name or password.', ['Set DB_USER and DB_PASS in config.php to match your MySQL account. XAMPP\u2019s default is root with an empty password.']];
  if (/could not find driver/i.test(m)) return ['PHP is missing the MySQL driver.', ['Enable the pdo_mysql extension in php.ini, then restart PHP/Apache.']];
  if (/Cannot reach the server/i.test(m)) return ['The PHP back end is not answering.', ['Start it with npm run dev (or npm start), or start Apache in XAMPP.', 'Open the site from the address that command prints, not from a saved file.']];
  return ['The site could not talk to the database.', ['Check config.php, make sure MySQL/MariaDB is running, then open setup.php.']];
}

function DbNotice({ message, onRetry }) {
  const [what, steps] = dbHelp(message);
  const [busy, setBusy] = useState(false);
  const retry = async () => { setBusy(true); try { await onRetry(); } finally { setBusy(false); } };
  return (
    <div className="wrap">
      <div className="card authcard narrow dbnotice" role="alert">
        <span className="dbnotice-ico" aria-hidden="true"><Icon name="shield" /></span>
        <h1>Cannot reach the database</h1>
        <p className="dbnotice-what">{what}</p>
        <ol className="dbnotice-steps">{steps.map((t) => <li key={t}>{t}</li>)}</ol>
        <p className="dbnotice-raw"><span>Server said</span><code>{message}</code></p>
        <div className="dbnotice-actions">
          <button type="button" className="btn" onClick={retry} disabled={busy}>{busy ? 'Checking\u2026' : 'Try again'}</button>
          <a className="btn ghost" href="../setup.php">Open setup</a>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const route = useRoute();
  const { loading, user, dbError, refresh } = useSession();
  const hit = find(route.path);

  const needLogin = hit && hit.layout === 'app' && !user;
  const guestOnly = hit && hit.guest && user;
  useBodyClass(hit?.layout === 'app' ? '' : 'pub');

  useEffect(() => {
    if (loading) return;
    if (needLogin) navigate('/login', { replace: true });
    else if (guestOnly) navigate('/dashboard', { replace: true });
  }, [loading, needLogin, guestOnly]);

  if (loading) return <p className="muted" style={{ margin: '40px auto' }}>Loading…</p>;

  if (!hit) {
    const Wrap = user ? AppShell : PublicLayout;
    return <Wrap><Notice title="Page not found"><p>That page does not exist.</p><p><Link className="btn" to={user ? '/dashboard' : '/'}>Go back</Link></p></Notice></Wrap>;
  }
  if (needLogin || guestOnly) return null;

  const Layout = hit.layout === 'app' ? AppShell : PublicLayout;
  if (dbError && hit.path !== '/') {
    return (
      <PublicLayout>
        <DbNotice message={dbError} onRetry={refresh} />
      </PublicLayout>
    );
  }
  const Page = hit.page;
  // key = path: moving between two screens that share a component (e.g. two crud tables) starts it fresh
  return <Layout><Page key={route.path} params={hit.params} query={route.query} /></Layout>;
}
