import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronRight, Pencil, Plus, Search, ShieldCheck, Ticket, Trash2 } from 'lucide-react';
import { api, bookingRef, Dialog, displayDate, Feedback, Field, money, PageTitle } from './shared.jsx';

const statuses = ['Confirmed', 'Pending', 'Cancelled'];

export function Bookings({ routes, admin = false }) {
  const [bookings, setBookings] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const [records, people] = await Promise.all([api('/bookings'), admin ? api('/users') : []]);
      setBookings(records);
      setAccounts(people);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [admin]);

  useEffect(() => { load(); }, [load]);

  const getRoute = (code) => routes.find((route) => route.code === code);
  const routeName = (code) => {
    const route = getRoute(code);
    return route ? `${route.from} → ${route.to}` : code;
  };
  const visible = bookings.filter((booking) =>
    (!status || booking.status === status) &&
    `${bookingRef(booking)} ${routeName(booking.route)} ${booking.passenger ?? ''}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  async function saved(message) {
    setDialog(null);
    setNotice(message);
    await load();
  }

  const selected = dialog?.booking;
  return <>
    <PageTitle title={admin ? 'Bookings' : 'My tickets'} description={admin ? 'Create, update, and track passenger bookings.' : 'View your booking details and trip status.'}
      action={admin && <button className="button button-primary" type="button" onClick={() => setDialog({ type: 'edit' })} disabled={!accounts.length || !routes.length}><Plus size={17} /> New booking</button>} />
    <Feedback error={error} notice={notice} />
    <section className="panel">
      <div className="panel-heading"><div><h2>{admin ? 'All bookings' : 'Your bookings'}</h2><p>Search by route, passenger, or booking reference.</p></div></div>
      <div className="filters">
        <label className="search"><Search size={17} /><input placeholder="Search bookings…" aria-label="Search bookings" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label className="select-wrap"><select aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{statuses.map((value) => <option key={value}>{value}</option>)}</select><ChevronDown size={15} /></label>
      </div>
      <div className="table-scroll"><table>
        <thead><tr><th>Booking</th>{admin && <th>Passenger</th>}<th>Travel date</th><th>Seat</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{visible.map((booking) => <tr key={booking._id}>
          <td><div className="route-cell"><span className="table-icon"><Ticket size={17} /></span><div><strong>{routeName(booking.route)}</strong><small>{bookingRef(booking)}</small></div></div></td>
          {admin && <td>{booking.passenger ?? 'Unknown'}</td>}<td>{displayDate(booking.date)}</td><td>{booking.seat}</td><td><Status value={booking.status} /></td>
          <td className="row-actions">
            <button className="icon-button" aria-label={`View ${bookingRef(booking)}`} title="View booking" onClick={() => setDialog({ type: 'view', booking })}><ChevronRight size={18} /></button>
            {admin && <>
              <button className="icon-button" aria-label={`Edit ${bookingRef(booking)}`} title="Edit booking" onClick={() => setDialog({ type: 'edit', booking })}><Pencil size={16} /></button>
              <button className="icon-button danger-icon" aria-label={`Delete ${bookingRef(booking)}`} title="Delete booking" onClick={() => setDialog({ type: 'delete', booking })}><Trash2 size={16} /></button>
            </>}
          </td>
        </tr>)}</tbody>
      </table></div>
      {!visible.length && <p className="empty-state">{loading ? 'Loading bookings…' : error ? 'Bookings could not be loaded.' : bookings.length ? 'No bookings match your search.' : 'There are no bookings yet.'}</p>}
      {!!visible.length && <div className="table-footer">Showing {visible.length} of {bookings.length} bookings</div>}
    </section>
    {dialog?.type === 'view' && <Dialog title={routeName(selected.route)} close={() => setDialog(null)}>
      <p className="dialog-copy">{bookingRef(selected)}</p>
      <dl className="details"><div><dt>Passenger</dt><dd>{selected.passenger}</dd></div><div><dt>Travel date</dt><dd>{displayDate(selected.date)}</dd></div><div><dt>Seat</dt><dd>{selected.seat}</dd></div><div><dt>Status</dt><dd><Status value={selected.status} /></dd></div>
        {getRoute(selected.route) && <div><dt>One-way fare</dt><dd>{money(getRoute(selected.route).fare)}</dd></div>}
      </dl>
    </Dialog>}
    {dialog?.type === 'edit' && <BookingForm booking={selected} routes={routes} accounts={accounts} close={() => setDialog(null)} saved={saved} />}
    {dialog?.type === 'delete' && <DeleteBooking booking={selected} close={() => setDialog(null)} saved={saved} />}
  </>;
}

function Status({ value }) {
  return <span className={`badge ${value.toLowerCase()}`}>{value}</span>;
}

function BookingForm({ booking, routes, accounts, close, saved }) {
  const [routeCode, setRouteCode] = useState(booking?.route ?? routes[0]?.code ?? '');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const route = routes.find((item) => item.code === routeCode);
  async function submit(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setPending(true);
    try {
      await api(booking ? '/bookings/' + booking._id : '/bookings', { method: booking ? 'PUT' : 'POST', body: { ...form, seat: Number(form.seat) } });
      await saved(booking ? 'Booking updated.' : 'Booking created.');
    } catch (requestError) {
      setError(requestError.message);
      setPending(false);
    }
  }
  return <Dialog title={booking ? 'Edit booking' : 'New booking'} close={() => { if (!pending) close(); }}>
    <p className="dialog-copy">Assign a passenger to a scheduled trip and seat.</p>
    <Feedback error={error} />
    <form className="form" onSubmit={submit}>
      <Field label="Passenger"><select name="userId" defaultValue={booking?.userId ?? ''} required><option value="" disabled>Select a passenger</option>{accounts.map((account) => <option key={account._id} value={account._id}>{account.name} ({account.email})</option>)}</select></Field>
      <Field label="Route"><select name="route" value={routeCode} onChange={(event) => setRouteCode(event.target.value)} required>{routes.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.from} to {item.to}</option>)}</select></Field>
      <div className="form-grid"><Field label="Travel date"><input type="date" name="date" defaultValue={booking?.date} required /></Field>
        <Field label={`Seat (1–${route?.seats ?? '—'})`}><input type="number" name="seat" min="1" max={route?.seats} defaultValue={booking?.seat} required /></Field></div>
      <Field label="Status"><select name="status" defaultValue={booking?.status ?? 'Confirmed'}>{statuses.map((value) => <option key={value}>{value}</option>)}</select></Field>
      <div className="dialog-actions"><button type="button" className="button button-light" onClick={close} disabled={pending}>Cancel</button><button className="button button-primary" disabled={pending}>{pending ? 'Saving…' : 'Save booking'}</button></div>
    </form>
  </Dialog>;
}

function DeleteBooking({ booking, close, saved }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  async function remove() {
    setPending(true);
    try {
      await api('/bookings/' + booking._id, { method: 'DELETE' });
      await saved('Booking deleted.');
    } catch (requestError) {
      setError(requestError.message);
      setPending(false);
    }
  }
  return <Dialog title="Delete booking?" close={() => { if (!pending) close(); }}>
    <p className="dialog-copy">Booking {bookingRef(booking)} will be removed and its seat will become available.</p>
    <Feedback error={error} />
    <div className="dialog-actions"><button className="button button-light" onClick={close} disabled={pending}>Cancel</button><button className="button button-danger" onClick={remove} disabled={pending}>{pending ? 'Deleting…' : 'Delete booking'}</button></div>
  </Dialog>;
}

export function Accounts({ currentUser }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function load() {
    try {
      setAccounts(await api('/users'));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);
  const visible = accounts.filter(({ name, email }) => `${name} ${email}`.toLowerCase().includes(search.trim().toLowerCase()));
  const promote = selected?.role === 'user';
  async function changeRole() {
    setPending(true);
    setError('');
    setNotice('');
    try {
      await api(`/users/${selected._id}/role`, { method: 'PATCH', body: { role: promote ? 'admin' : 'user' } });
      setNotice(promote ? 'Administrator access granted.' : 'Administrator access revoked.');
      setSelected(null);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPending(false);
    }
  }

  return <>
    <PageTitle title="User access" description="Manage who can administer bookings and update account roles." />
    <Feedback error={selected ? '' : error} notice={notice} />
    <section className="panel">
      <div className="panel-heading"><div><h2>Accounts</h2><p>Passengers can view their tickets. Administrators can manage all bookings and roles.</p></div></div>
      <div className="filters"><label className="search"><Search size={17} /><input aria-label="Search accounts" placeholder="Search by name or email…" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
      <div className="table-scroll"><table>
        <thead><tr><th>Name</th><th>Email address</th><th>Role</th><th>Access</th></tr></thead>
        <tbody>{visible.map((account) => <tr key={account._id}>
          <td><strong>{account.name}</strong>{account._id === currentUser._id && <small>Current account</small>}</td>
          <td>{account.email}</td><td><span className={`badge ${account.role === 'admin' ? 'express' : 'standard'}`}>{account.role === 'admin' ? 'Administrator' : 'Passenger'}</span></td>
          <td>{account.protected ? <span className="muted">Protected</span> : account._id === currentUser._id ? <span className="muted">Your account</span> : <button className="inline-link" onClick={() => { setError(''); setSelected(account); }}>{account.role === 'admin' ? 'Revoke access' : 'Grant admin access'} <ArrowRight size={14} /></button>}</td>
        </tr>)}</tbody>
      </table></div>
      {!visible.length && <p className="empty-state">{loading ? 'Loading accounts…' : 'No accounts match your search.'}</p>}
      {!!visible.length && <div className="table-footer">Showing {visible.length} of {accounts.length} accounts</div>}
    </section>
    {selected && <Dialog title={promote ? 'Grant administrator access?' : 'Revoke administrator access?'} close={() => { if (!pending) setSelected(null); }}>
      <p className="dialog-copy">{promote ? `${selected.name} will be able to manage all bookings and change account roles.` : `${selected.name} will return to passenger access and can only view their own tickets.`}</p>
      <Feedback error={error} />
      <div className="dialog-actions"><button className="button button-light" onClick={() => setSelected(null)} disabled={pending}>Cancel</button><button className="button button-primary" onClick={changeRole} disabled={pending}><ShieldCheck size={16} /> {pending ? 'Saving…' : promote ? 'Grant access' : 'Revoke access'}</button></div>
    </Dialog>}
  </>;
}
