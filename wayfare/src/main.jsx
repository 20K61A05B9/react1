import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, NavLink, Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, BusFront, ChevronDown, ChevronRight, CircleUserRound,
  Clock3, Compass, LayoutGrid, LogOut, MapPin, Menu, Route as RouteIcon, Search,
  ShieldCheck, Ticket,
} from 'lucide-react';
import { Bookings, Accounts } from './management.jsx';
import { api, money, clock, Dialog, Field, Feedback, PageTitle } from './shared.jsx';
import './style.css';

const initialData = { routes: [], demoMode: false, user: null };

function App() {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    Promise.allSettled([api('/routes'), api('/config'), api('/auth/me')]).then(([routes, config, user]) => {
      setData({
        routes: routes.value ?? [],
        demoMode: config.value?.demoMode ?? false,
        user: user.value ?? null,
      });
      if (routes.status === 'rejected') setError(routes.reason.message);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const { user, routes, demoMode } = data;
  const isAdmin = user?.role === 'admin';
  const page = location.pathname;
  const updateUser = (next) => setData((current) => ({ ...current, user: next }));

  async function signOut() {
    try {
      await api('/auth/logout', { method: 'POST' });
      window.location.replace('/');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (page === '/login' || page === '/register') {
    return <Auth key={page} register={page === '/register'} demoMode={demoMode} onLogin={updateUser} />;
  }

  const heading = { '/': 'Overview', '/routes': 'Bus Routes', '/tickets': 'My Tickets', '/admin': 'Bookings', '/admin/access': 'User Access' }[page] ?? 'Overview';

  return <div className="shell">
    {menuOpen && <button className="mobile-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close menu" />}
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <Brand />
      <div className="navigation">
        <p className="nav-label">Workspace</p>
        <NavItem to="/" icon={LayoutGrid}>Overview</NavItem>
        <NavItem to="/routes" icon={RouteIcon}>Bus Routes</NavItem>
        <NavItem to={isAdmin ? '/admin' : '/tickets'} icon={Ticket}>{isAdmin ? 'Bookings' : 'My Tickets'}</NavItem>
        {isAdmin && <><p className="nav-label management-label">Administration</p><NavItem to="/admin/access" icon={ShieldCheck}>User Access</NavItem></>}
      </div>
      <div className="sidebar-bottom">
        {!user && <div className="side-card">
          <div className="side-card-icon"><Ticket size={19} /></div>
          <strong>Already have a ticket?</strong>
          <p>Sign in to see your bookings in one place.</p>
          <Link to="/login">View my tickets <ArrowRight size={14} /></Link>
        </div>}
        <div className="profile">
          <div className={`avatar ${user ? 'avatar-user' : ''}`}>{user ? user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0].toUpperCase()).join('') : <CircleUserRound size={20} />}</div>
          <div className="profile-copy"><strong>{user?.name ?? 'Guest user'}</strong><span>{isAdmin ? 'Administrator' : user ? 'Passenger' : 'Public access'}</span></div>
          {user && <button type="button" className="icon-button" onClick={signOut} title="Sign out" aria-label="Sign out"><LogOut size={17} /></button>}
        </div>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="topbar-title">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
          <span>{heading}</span>
        </div>
        {user ? <span className="role-chip"><ShieldCheck size={15} /> {isAdmin ? 'Administrator' : 'Passenger'}</span> :
          <Link className="button button-light sign-in" to="/login">Sign in <ArrowRight size={15} /></Link>}
      </header>
      <main className="content">
        <Feedback error={error} />
        <Routes>
          <Route path="/" element={<Overview routes={routes} loading={loading} failed={Boolean(error)} />} />
          <Route path="/routes" element={<><PageTitle title="Bus routes" description="Browse our daily departures and find the right trip for you." /><RouteTable routes={routes} loading={loading} failed={Boolean(error)} /></>} />
          <Route path="/tickets" element={loading ? <p>Loading your account…</p> : user ? <Bookings key={user._id} routes={routes} /> : <Navigate to="/login" replace />} />
          <Route path="/admin" element={<AdminPage loading={loading} user={user}><Bookings key={user?._id} routes={routes} admin /></AdminPage>} />
          <Route path="/admin/access" element={<AdminPage loading={loading} user={user}><Accounts currentUser={user} /></AdminPage>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <footer className="footer"><span>© {new Date().getFullYear()} Wayfare</span><span>Intercity bus network</span></footer>
      </main>
    </div>
  </div>;
}

function AdminPage({ loading, user, children }) {
  if (loading) return <p>Loading your account…</p>;
  if (!user) return <Navigate to="/login?role=admin" replace />;
  if (user.role !== 'admin') return <Navigate to="/tickets" replace />;
  return children;
}

function Brand() {
  return <Link className="brand" to="/" aria-label="Wayfare home">
    <span className="brand-mark"><BusFront size={23} strokeWidth={2} /></span>
    <span>wayfare<span className="brand-dot">.</span></span>
  </Link>;
}

function NavItem({ to, icon: Icon, children }) {
  return <NavLink className="nav-item" to={to} end><Icon size={19} strokeWidth={1.8} />{children}</NavLink>;
}

function Overview({ routes, loading, failed }) {
  const cities = new Set(routes.flatMap((route) => [route.from, route.to]));
  const fare = routes.length ? money(Math.min(...routes.map((route) => route.fare))) : '—';
  return <>
    <section className="hero">
      <div className="hero-art" aria-hidden="true" />
      <div className="hero-content">
        <div className="hero-label"><span /> INTERCITY BUS TRAVEL</div>
        <h1>Good trips<br />start here<span>.</span></h1>
        <p>Find your next bus, explore city-to-city routes,<br className="hero-break" /> and keep all your tickets in one place.</p>
        <Link className="button button-accent" to="/routes">Explore routes <ArrowRight size={17} /></Link>
      </div>
    </section>
    <section className="stats" aria-label="Network at a glance">
      <Stat icon={BusFront} color="blue" label="Daily routes" value={loading || failed ? '—' : routes.length} note="Scheduled departures" />
      <Stat icon={MapPin} color="green" label="Cities connected" value={loading || failed ? '—' : cities.size} note="Across the United States" />
      <Stat icon={Ticket} color="yellow" label="Fares from" value={fare} note="Per passenger, one way" />
    </section>
    <RouteTable routes={routes} loading={loading} failed={failed} overview />
  </>;
}

function Stat({ icon: Icon, color, label, value, note }) {
  return <article className="stat">
    <div className={`stat-icon ${color}`}><Icon size={21} strokeWidth={1.9} /></div>
    <div><span className="stat-label">{label}</span><strong>{value}</strong><span className="stat-note">{note}</span></div>
  </article>;
}

function RouteTable({ routes, loading, failed, overview }) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [selected, setSelected] = useState(null);
  const filtered = routes.filter((route) => {
    const text = `${route.from} ${route.to} ${route.code}`.toLowerCase();
    return text.includes(search.trim().toLowerCase()) && (!type || route.type === type);
  });
  return <section className="panel route-panel">
    <div className="panel-heading">
      <div><h2>{overview ? 'Explore bus routes' : 'Daily departures'}</h2><p>Find a departure and view the trip details.</p></div>
      {overview && <Link to="/routes" className="inline-link">View all routes <ArrowRight size={15} /></Link>}
    </div>
    <div className="filters">
      <label className="search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by city or route…" aria-label="Search by city or route" /></label>
      <label className="select-wrap"><select value={type} onChange={(event) => setType(event.target.value)} aria-label="Filter by service"><option value="">All services</option><option>Express</option><option>Standard</option></select><ChevronDown size={15} /></label>
    </div>
    <div className="table-scroll"><table>
      <thead><tr><th>Route</th><th>Departure</th><th>Arrival</th><th>Service</th><th>Fare</th><th><span className="sr-only">Details</span></th></tr></thead>
      <tbody>{filtered.map((route) => <tr key={route.code}>
        <td><div className="route-cell"><span className="table-icon"><BusFront size={17} strokeWidth={1.8} /></span><div><strong>{route.from} <ArrowRight className="route-arrow" size={13} /> {route.to}</strong><small>{route.code}</small></div></div></td>
        <td>{clock(route.departure)}</td><td>{clock(route.arrival)}</td>
        <td><span className={`badge ${route.type.toLowerCase()}`}>{route.type}</span></td><td><strong>{money(route.fare)}</strong></td>
        <td className="row-actions"><button className="icon-button" type="button" title={`View ${route.code}`} aria-label={`View ${route.code}`} onClick={() => setSelected(route)}><ChevronRight size={19} /></button></td>
      </tr>)}</tbody>
    </table></div>
    {(!filtered.length || loading) && <p className="empty-state">{loading ? 'Loading routes…' : failed ? 'Routes are temporarily unavailable.' : 'No routes match your search.'}</p>}
    {!loading && filtered.length > 0 && <div className="table-footer">Showing {filtered.length} of {routes.length} routes</div>}
    {selected && <Dialog title={`${selected.from} to ${selected.to}`} close={() => setSelected(null)}>
      <p className="dialog-copy">{selected.code} · {selected.type} · Runs daily</p>
      <dl className="details"><div><dt><Clock3 size={17} /> Departure</dt><dd>{clock(selected.departure)}</dd></div><div><dt><MapPin size={17} /> Arrival</dt><dd>{clock(selected.arrival)}</dd></div><div><dt><Ticket size={17} /> One-way fare</dt><dd>{money(selected.fare)}</dd></div><div><dt><BusFront size={17} /> Vehicle capacity</dt><dd>{selected.seats} seats</dd></div></dl>
      <p className="dialog-copy">Times are local to each city. Bookings are managed by an administrator.</p>
    </Dialog>}
  </section>;
}

function Auth({ register, demoMode, onLogin }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const [loginType, setLoginType] = useState(new URLSearchParams(search).get('role') === 'admin' ? 'admin' : 'user');
  const [notice, setNotice] = useState(new URLSearchParams(search).has('registered') ? 'Your account is ready. Sign in to continue.' : '');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event, demo = false) {
    event?.preventDefault();
    setPending(true);
    setError('');
    setNotice('');
    const form = demo ? { email: `${loginType === 'admin' ? 'admin' : 'rider'}@wayfare.demo`, password: 'Wayfare123!' } :
      Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body: { ...form, loginType } });
      if (register) return navigate('/login?registered=1');
      onLogin(result);
      navigate(result.role === 'admin' ? '/admin' : '/tickets');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPending(false);
    }
  }

  return <main className="auth-layout">
    <div className="auth-main"><div className="auth-top"><Brand /><Link className="inline-link" to="/"><ArrowLeft size={15} /> Back to overview</Link></div>
      <section className="auth-card">
        <div className="auth-icon"><Ticket size={25} /></div>
        <h1>{register ? 'Create an account' : 'Welcome back'}</h1>
        <p>{register ? 'Register to view tickets assigned to you.' : 'Sign in to access your Wayfare workspace.'}</p>
        {!register && <div className="segmented" aria-label="Sign-in type">
          <button type="button" className={loginType === 'user' ? 'segment-active' : ''} aria-pressed={loginType === 'user'} onClick={() => { setLoginType('user'); setError(''); }}><CircleUserRound size={17} /> Passenger</button>
          <button type="button" className={loginType === 'admin' ? 'segment-active' : ''} aria-pressed={loginType === 'admin'} onClick={() => { setLoginType('admin'); setError(''); }}><ShieldCheck size={17} /> Admin</button>
        </div>}
        <Feedback error={error} notice={notice} />
        <form className="form" onSubmit={submit}>
          {register && <Field label="Full name"><input name="name" autoComplete="name" required minLength={2} maxLength={80} placeholder="Jamie Rivera" /></Field>}
          <Field label="Email address"><input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></Field>
          <Field label="Password"><input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={8} placeholder="At least 8 characters" /></Field>
          <button className="button button-primary auth-submit" disabled={pending}>{pending ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={16} /></button>
        </form>
        {!register && demoMode && <button className="button button-light demo-button" type="button" disabled={pending} onClick={() => submit(null, true)}>Try {loginType === 'admin' ? 'admin' : 'passenger'} demo</button>}
        <div className="auth-switch">{register ? 'Already have an account?' : 'New to Wayfare?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></div>
      </section>
    </div>
    <div className="auth-illustration"><div><Compass size={26} /><h2>Good trips<br />start here<span>.</span></h2></div></div>
  </main>;
}

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);
