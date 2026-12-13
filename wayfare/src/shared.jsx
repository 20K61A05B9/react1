import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Could not reach Wayfare. Please try again.');
  return data;
}

export const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
export const displayDate = (value) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(value));
export const clock = (value) => {
  const [hour, minute] = value.split(':');
  return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? 'AM' : 'PM'}`;
};
export const bookingRef = (booking) => 'BK-' + booking._id.slice(-8).toUpperCase();

export function Dialog({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  function handleCancel(event) {
    event.preventDefault();
    close();
  }
  return <dialog ref={ref} onCancel={handleCancel} aria-labelledby="dialog-title">
    <div className="dialog-heading"><h2 id="dialog-title">{title}</h2><button className="icon-button" type="button" onClick={close} aria-label="Close"><X size={20} /></button></div>
    {children}
  </dialog>;
}

export function Field({ label, children }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label>{React.cloneElement(children, { id })}</div>;
}

export function Feedback({ error, notice }) {
  return error ? <p className="feedback error" role="alert">{error}</p> : notice ? <p className="feedback success" role="status">{notice}</p> : null;
}

export function PageTitle({ title, description, action }) {
  return <div className="page-title"><div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}
