import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { Link, navigate, parseHash } from '../router.jsx';
import { useSession } from '../session.jsx';
import { useForm, useSubmit } from '../hooks.js';
import { ErrorList, FlashBox, PasswordChecklist, PasswordField } from './ui.jsx';

// Log in is a pop-up now (there is no log-in page). Any link or button can open it with <LoginLink>,
// and the old "#/login" address (used by redirects and the "please log in" guard) opens it over the home page.

const Ctx = createContext({ open: () => {}, close: () => {} });
export const useAuthModal = () => useContext(Ctx);

// Only same-site paths are allowed as a "go back to" target (like safe_next() in the PHP page).
const safeNext = (n) => (typeof n === 'string' && /^\/[^/\\:]/.test(n) ? n : '/dashboard');

export function AuthModalProvider({ children }) {
  const [state, setState] = useState({ open: false, next: null });
  const open = useCallback((opts = {}) => setState({ open: true, next: opts.next || null }), []);
  const hide = useCallback(() => setState((s) => ({ ...s, open: false })), []);
  const close = useCallback(() => {
    hide();
    if (parseHash(window.location.hash).path === '/login') navigate('/', { replace: true });
  }, [hide]);
  const value = useMemo(() => ({ open, close, isOpen: state.open }), [open, close, state.open]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {state.open && <LoginModal next={state.next} onClose={close} onHide={hide} />}
    </Ctx.Provider>
  );
}

/** A normal link that opens the log-in pop-up instead of going to a page. */
export function LoginLink({ children, next, onClick, ...rest }) {
  const { open } = useAuthModal();
  return (
    <a href="#/login" {...rest} onClick={(e) => { e.preventDefault(); onClick?.(e); open({ next }); }}>{children}</a>
  );
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';

function LoginModal({ next, onClose, onHide }) {
  const { config, user, refresh } = useSession();
  const [mode, setMode] = useState('login');          // login | forgot | reset
  const [masked, setMasked] = useState('');
  const [devCode, setDevCode] = useState(null);
  const [info, setInfo] = useState('');
  const card = useRef(null);
  const [leaving, setLeaving] = useState(false);

  const login = useForm({ email: '', password: '' });
  const forgot = useForm({ email: '' });
  const reset = useForm({ code: '', password: '', password2: '' });
  const sLogin = useSubmit();
  const sSend = useSubmit();
  const sReset = useSubmit();

  const close = useCallback(() => {
    setLeaving(true);
    setTimeout(onClose, 160);
  }, [onClose]);

  // Focus handling, Escape, Tab trap and page scroll lock while the pop-up is open.
  useEffect(() => {
    const before = document.activeElement;
    const html = document.documentElement;
    const gap = window.innerWidth - html.clientWidth;
    const prev = { overflow: html.style.overflow, pad: html.style.paddingRight };
    html.style.overflow = 'hidden';
    if (gap > 0) html.style.paddingRight = gap + 'px';
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab' || !card.current) return;
      const items = [...card.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0]; const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      html.style.overflow = prev.overflow;
      html.style.paddingRight = prev.pad;
      if (before && before.focus) before.focus();
    };
  }, [close]);

  // Move focus to the first field whenever the view changes.
  useEffect(() => {
    const t = setTimeout(() => card.current?.querySelector('input')?.focus(), 30);
    return () => clearTimeout(t);
  }, [mode]);

  // Someone logged in elsewhere (or just now): nothing left to do here.
  useEffect(() => { if (user) onHide(); }, [user, onHide]);

  const go = (m) => { setMode(m); setInfo(''); sLogin.setErrors([]); sSend.setErrors([]); sReset.setErrors([]); };

  const submitLogin = (e) => {
    e.preventDefault();
    sLogin.run(async () => {
      await api.post('login', { email: login.values.email, password: login.values.password });
      await refresh();                      // load the new session (user + sidebar) before leaving
      navigate(safeNext(next));
    });
  };

  const sendCode = (e) => {
    e?.preventDefault();
    sSend.run(async () => {
      const d = await api.post('forgot', { do: 'send', email: forgot.values.email });
      setMasked(d.masked || forgot.values.email);
      setDevCode(d.devCode || null);
      setInfo(`If that email has an account, a 6-digit code is on its way. It expires in ${d.ttl || config.codeTtl} minutes.`);
      setMode('reset');
    });
  };

  const submitReset = (e) => {
    e.preventDefault();
    sReset.run(async () => {
      const d = await api.post('forgot', { do: 'reset', ...reset.values });
      login.setValues({ email: d.email || forgot.values.email, password: '' });
      reset.setValues({ code: '', password: '', password2: '' });
      setMode('login');
    });
  };

  const titleId = 'authm-title';
  return (
    <div className={'modal-root' + (leaving ? ' leaving' : '')}
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={card}>
        <button type="button" className="modal-x" aria-label="Close" onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>

        {mode === 'login' && (
          <form className="stack" onSubmit={submitLogin} key="login">
            <span className="modal-mark" aria-hidden="true">₱</span>
            <h2 id={titleId}>Welcome back</h2>
            <p className="muted">Log in with your school email, or the administrator email.</p>
            <FlashBox />
            <ErrorList errors={sLogin.errors} />
            <label><span>Email</span>
              <input type="email" {...login.bind('email')} required autoComplete="username" /></label>
            <label><span>Password</span>
              <PasswordField label="password" {...login.bind('password')} required autoComplete="current-password" /></label>
            <div className="modal-row">
              <button type="button" className="modal-link" onClick={() => { forgot.set('email', login.values.email); go('forgot'); }}>Forgot password?</button>
            </div>
            <button className="btn block" type="submit" disabled={sLogin.busy}>{sLogin.busy ? 'Logging in…' : 'Log in'}</button>
            <p className="muted small modal-foot">New here? <Link to="/signup" onClick={close}>Create an account</Link> with your <code>{config.allowedEmailDomain}</code> email.</p>
          </form>
        )}

        {mode === 'forgot' && (
          <form className="stack" onSubmit={sendCode} key="forgot">
            <span className="modal-mark" aria-hidden="true">?</span>
            <h2 id={titleId}>Forgot your password?</h2>
            <p className="muted">Enter your account email and we will send you a 6-digit code to choose a new one.</p>
            <ErrorList errors={sSend.errors} />
            <label><span>Email</span>
              <input type="email" {...forgot.bind('email')} required autoComplete="username" /></label>
            <button className="btn block" type="submit" disabled={sSend.busy}>{sSend.busy ? 'Sending…' : 'Send code'}</button>
            <p className="muted small modal-foot"><button type="button" className="modal-link" onClick={() => go('login')}>Back to log in</button></p>
          </form>
        )}

        {mode === 'reset' && (
          <form className="stack" onSubmit={submitReset} key="reset">
            <span className="modal-mark" aria-hidden="true">✉</span>
            <h2 id={titleId}>Check your email</h2>
            <p className="muted">{info || `We sent a code to ${masked}.`}</p>
            {masked && <p className="muted small">Sent to <strong>{masked}</strong></p>}
            {devCode && <div className="flash ok">Development mode, no email is sent. Your code is <strong>{devCode}</strong>.</div>}
            <ErrorList errors={sReset.errors} />
            {sSend.errors.length > 0 && <ErrorList errors={sSend.errors} />}
            <label><span>6-digit code</span>
              <input {...reset.bind('code')} inputMode="numeric" pattern="[0-9]*" maxLength={6} required autoComplete="one-time-code" className="modal-code" /></label>
            <label><span>New password</span>
              <PasswordField label="new password" {...reset.bind('password')} required minLength={8} maxLength={72} autoComplete="new-password" /></label>
            <label><span>Repeat new password</span>
              <PasswordField label="new password again" {...reset.bind('password2')} required minLength={8} maxLength={72} autoComplete="new-password" /></label>
            <PasswordChecklist password={reset.values.password} />
            <button className="btn block" type="submit" disabled={sReset.busy}>{sReset.busy ? 'Saving…' : 'Reset password'}</button>
            <p className="muted small modal-foot">
              <button type="button" className="modal-link" onClick={() => sendCode()} disabled={sSend.busy}>Send a new code</button>
              {' · '}
              <button type="button" className="modal-link" onClick={() => go('login')}>Back to log in</button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
