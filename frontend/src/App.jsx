import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Ticket, Search, UserRound, LogOut, Plus, Minus, MapPin, Clock3, ShieldCheck, X, Menu, Sparkles, LayoutDashboard, ClipboardList } from "lucide-react";
import api, { getErrorMessage } from "./api";

const money = (value) => {
  const n = Number(value ?? 0);
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number.isFinite(n) ? n : 0);
};
const dateText = (value) => value ? new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "Date to be announced";
const eventArray = (data) => Array.isArray(data) ? data : data?.events || data?.data || data?.results || [];
const bookingArray = (data) => Array.isArray(data) ? data : data?.bookings || data?.data || [];

function readTokenUser(token, responseUser) {
  if (responseUser) return responseUser;
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(atob(part).split("").map(c => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("")));
  } catch { return {}; }
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("ticket_token") || "");
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("ticket_user") || "{}"); } catch { return {}; }
  });
  const [page, setPage] = useState("events");
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const isAdmin = String(user?.role || user?.user?.role || "").toUpperCase() === "ADMIN";

  const notify = (message) => { setNotice(message); window.setTimeout(() => setNotice(""), 4200); };

  async function loadEvents(search = false) {
    setBusy(true);
    try {
      const response = search && query.trim()
        ? await api.get("/api/events/search", { params: { q: query.trim(), name: query.trim(), category: category || undefined } })
        : await api.get("/api/events");
      setEvents(eventArray(response.data));
    } catch (error) { notify(getErrorMessage(error)); }
    finally { setBusy(false); }
  }

  async function loadBookings() {
    if (!token) { setAuthMode("login"); setAuthOpen(true); return; }
    setBusy(true);
    try {
      const response = await api.get("/api/bookings/me");
      setBookings(bookingArray(response.data));
    } catch (error) { notify(getErrorMessage(error)); }
    finally { setBusy(false); }
  }

  useEffect(() => { loadEvents(); }, []);
  useEffect(() => { if (page === "bookings" && token) loadBookings(); }, [page, token]);

  function logout() {
    localStorage.removeItem("ticket_token");
    localStorage.removeItem("ticket_user");
    setToken(""); setUser({}); setPage("events"); notify("You have been logged out.");
  }

  async function book(event) {
    if (!token) { setAuthMode("login"); setAuthOpen(true); return; }
    const available = Number(event.seatsAvailable ?? event.availableSeats ?? event.seats ?? 0);
    const input = window.prompt(`How many tickets would you like to book?${available ? ` (${available} available)` : ""}`, "1");
    if (input === null) return;
    const tickets = Number(input);
    if (!Number.isInteger(tickets) || tickets < 1) return notify("Enter a whole number of at least 1.");
    try {
      await api.post(`/api/events/${event.id}/book`, { tickets });
      notify("Booking confirmed successfully.");
      await loadEvents();
      if (page === "bookings") await loadBookings();
    } catch (error) { notify(getErrorMessage(error)); }
  }

  async function cancelBooking(booking) {
    if (!window.confirm("Cancel this booking?")) return;
    try {
      await api.post(`/api/bookings/${booking.id}/cancel`);
      notify("Booking cancelled and seats restored.");
      await loadBookings(); await loadEvents();
    } catch (error) { notify(getErrorMessage(error)); }
  }

  async function submitAuth(form) {
    setBusy(true);
    try {
      const payload = Object.fromEntries(new FormData(form).entries());
      const endpoint = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const response = await api.post(endpoint, payload);
      if (authMode === "register") {
        notify("Account created. Please sign in.");
        setAuthMode("login");
      } else {
        const newToken = response.data?.token || response.data?.accessToken;
        if (!newToken) throw new Error("Login response did not include a token.");
        const newUser = readTokenUser(newToken, response.data?.user || response.data?.data?.user);
        localStorage.setItem("ticket_token", newToken);
        localStorage.setItem("ticket_user", JSON.stringify(newUser));
        setToken(newToken); setUser(newUser); setAuthOpen(false);
        notify("Welcome back!");
      }
    } catch (error) { notify(getErrorMessage(error)); }
    finally { setBusy(false); }
  }

  async function saveEvent(form, eventId) {
    setBusy(true);
    try {
      const values = Object.fromEntries(new FormData(form).entries());
      const payload = { ...values, price: Number(values.price), seatsAvailable: Number(values.seatsAvailable), date: new Date(values.date).toISOString() };
      if (eventId) await api.put(`/api/events/${eventId}`, payload);
      else await api.post("/api/events", payload);
      notify(eventId ? "Event updated." : "Event created.");
      setAdminOpen(false); await loadEvents();
    } catch (error) { notify(getErrorMessage(error)); }
    finally { setBusy(false); }
  }

  async function deleteEvent(event) {
    if (!window.confirm(`Delete "${event.name}"?`)) return;
    try { await api.delete(`/api/events/${event.id}`); notify("Event deleted."); await loadEvents(); }
    catch (error) { notify(getErrorMessage(error)); }
  }

  async function addSeats(event) {
    const seats = Number(window.prompt("How many seats should be added?", "50"));
    if (!Number.isInteger(seats) || seats < 1) return;
    try { await api.post(`/api/events/${event.id}/add-seats`, { seats }); notify("Seats added."); await loadEvents(); }
    catch (error) { notify(getErrorMessage(error)); }
  }

  const filtered = useMemo(() => category ? events.filter(e => String(e.category || "").toLowerCase() === category.toLowerCase()) : events, [events, category]);

  return <div className="min-h-screen bg-[#f5f7fb] text-slate-900">
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <button className="flex items-center gap-2.5" onClick={() => setPage("events")}>
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200"><Ticket size={21}/></span>
          <span className="text-left"><span className="block text-lg font-black tracking-tight">evently<span className="text-indigo-600">.</span></span><span className="block -mt-1 text-[10px] font-semibold uppercase tracking-[.22em] text-slate-400">Find your next moment</span></span>
        </button>
        <nav className="hidden items-center gap-1 md:flex">
          <NavButton active={page === "events"} onClick={() => setPage("events")}>Explore events</NavButton>
          <NavButton active={page === "bookings"} onClick={() => { setPage("bookings"); if (!token) { setAuthMode("login"); setAuthOpen(true); } }}>My bookings</NavButton>
          {isAdmin && <NavButton active={page === "admin"} onClick={() => setPage("admin")}>Admin</NavButton>}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          {token ? <><span className="max-w-36 truncate text-sm font-semibold text-slate-600"><UserRound size={15} className="mr-1 inline"/> {user?.name || user?.email || "Account"}</span><button className="btn-quiet" onClick={logout}><LogOut size={16}/> Sign out</button></> : <><button className="btn-quiet" onClick={() => { setAuthMode("login"); setAuthOpen(true); }}>Log in</button><button className="btn-primary" onClick={() => { setAuthMode("register"); setAuthOpen(true); }}>Create account</button></>}
        </div>
        <button className="rounded-xl p-2 text-slate-600 md:hidden" onClick={() => setMobileOpen(!mobileOpen)}><Menu/></button>
      </div>
      {mobileOpen && <div className="grid gap-2 border-t border-slate-100 p-4 md:hidden"><NavButton active={page === "events"} onClick={() => { setPage("events"); setMobileOpen(false); }}>Explore events</NavButton><NavButton active={page === "bookings"} onClick={() => { setPage("bookings"); setMobileOpen(false); }}>My bookings</NavButton>{isAdmin && <NavButton active={page === "admin"} onClick={() => { setPage("admin"); setMobileOpen(false); }}>Admin</NavButton>}{!token && <button className="btn-primary" onClick={() => { setAuthOpen(true); setMobileOpen(false); }}>Log in / Register</button>}</div>}
    </header>

    <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      {page === "events" && <>
        <section className="hero relative overflow-hidden rounded-[2rem] bg-slate-950 px-6 py-10 text-white shadow-2xl shadow-indigo-100 sm:px-10 sm:py-14">
          <div className="hero-orb orb-one"></div><div className="hero-orb orb-two"></div>
          <div className="relative z-10 max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold tracking-wide text-indigo-100"><Sparkles size={14}/> LIVE EXPERIENCES, MADE EASY</div>
            <h1 className="text-4xl font-black leading-[1.08] tracking-tight sm:text-6xl">Make plans.<br/><span className="text-indigo-300">Make memories.</span></h1>
            <p className="mt-5 max-w-lg text-sm leading-6 text-slate-300 sm:text-base">Discover concerts, conferences, sports and experiences worth showing up for.</p>
            <div className="mt-8 flex max-w-xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-xl sm:flex-row">
              <div className="flex flex-1 items-center gap-2 px-3"><Search className="shrink-0 text-slate-400" size={19}/><input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === "Enter" && loadEvents(true)} placeholder="Search events, venues, categories..." className="w-full border-0 bg-transparent py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400"/></div>
              <button className="rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-indigo-700" onClick={() => loadEvents(true)}>Search events</button>
            </div>
          </div>
          <div className="absolute bottom-0 right-8 hidden opacity-20 lg:block"><CalendarDays size={210}/></div>
        </section>

        <section className="mt-10">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div><p className="eyebrow">YOUR NEXT EXPERIENCE</p><h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Upcoming events</h2><p className="mt-1 text-sm text-slate-500">Find something unforgettable.</p></div>
            <div className="flex flex-wrap gap-2"><select className="field !w-auto !py-2.5" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option><option>Concert</option><option>Conference</option><option>Sports</option><option>Theatre</option></select><button className="btn-quiet" onClick={() => { setQuery(""); setCategory(""); loadEvents(); }}>Reset filters</button></div>
          </div>
          {busy && <p className="py-8 text-center text-sm text-slate-500">Loading events…</p>}
          {!busy && filtered.length === 0 && <EmptyState title="No events found" detail="Try another search or check back soon."/>}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((event, i) => <EventCard key={event.id} event={event} index={i} isAdmin={isAdmin} onBook={() => book(event)} onEdit={() => setAdminOpen(event)} onDelete={() => deleteEvent(event)} onSeats={() => addSeats(event)}/>)}</div>
        </section>
      </>}

      {page === "bookings" && <section><div className="mb-8"><p className="eyebrow">YOUR TICKETS</p><h1 className="text-3xl font-black tracking-tight">My bookings</h1><p className="mt-2 text-slate-500">All your reservations, together in one place.</p></div>{!token ? <EmptyState title="Sign in to view your bookings" detail="Your tickets will appear here after you log in."/> : bookings.length === 0 ? <EmptyState title="No bookings yet" detail="Explore events and book your first experience."/> : <div className="grid gap-4">{bookings.map((b) => <BookingCard key={b.id} booking={b} onCancel={() => cancelBooking(b)}/>)}</div>}</section>}

      {page === "admin" && <section><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">MANAGE THE EXPERIENCE</p><h1 className="text-3xl font-black tracking-tight">Event administration</h1><p className="mt-2 text-slate-500">Create events and manage availability.</p></div><button className="btn-primary" onClick={() => setAdminOpen(true)}><Plus size={17}/> Add event</button></div>{!isAdmin ? <EmptyState title="Admin access required" detail="Sign in with an administrator account to manage events."/> : <div className="grid gap-3">{events.map(e => <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4" key={e.id}><div><b>{e.name}</b><p className="text-sm text-slate-500">{e.venue} · {dateText(e.date || e.eventDate)}</p></div><div className="flex flex-wrap gap-2"><button className="btn-quiet" onClick={() => addSeats(e)}>Add seats</button><button className="btn-quiet" onClick={() => setAdminOpen(e)}>Edit</button><button className="btn-danger" onClick={() => deleteEvent(e)}>Delete</button></div></div>)}</div>}</section>}
    </main>

    <footer className="border-t border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-7 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8"><span className="font-black tracking-tight text-slate-700">evently.</span><span>Discover events. Book with confidence.</span><span>Built for the Event Ticket Booking Kata</span></div></footer>

    {notice && <div className="fixed bottom-5 right-5 z-[70] max-w-sm rounded-2xl bg-slate-950 px-5 py-4 text-sm font-semibold text-white shadow-2xl">{notice}</div>}
    {authOpen && <AuthModal mode={authMode} setMode={setAuthMode} onClose={() => setAuthOpen(false)} onSubmit={submitAuth} busy={busy}/>}
    {adminOpen && <EventModal event={adminOpen === true ? null : adminOpen} onClose={() => setAdminOpen(false)} onSave={saveEvent} busy={busy}/>}
  </div>;
}

function NavButton({ active, onClick, children }) {
  return <button onClick={onClick} className={`rounded-xl px-4 py-2.5 text-sm font-bold transition ${active ? "bg-indigo-50 text-indigo-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`}>{children}</button>;
}
function EventCard({ event, index, isAdmin, onBook, onEdit, onDelete, onSeats }) {
  const date = event.date || event.eventDate || event.startsAt;
  const seats = Number(event.seatsAvailable ?? event.availableSeats ?? event.seats ?? 0);
  const started = date ? new Date(date).getTime() <= Date.now() : false;
  const soldOut = seats <= 0;
  const gradients = ["from-indigo-600 to-violet-500", "from-cyan-600 to-blue-500", "from-fuchsia-600 to-pink-500", "from-amber-500 to-orange-500"];
  return <article className="group overflow-hidden rounded-[1.6rem] border border-slate-200/80 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-100/60">
    <div className={`relative flex h-36 items-end overflow-hidden bg-gradient-to-br ${gradients[index % gradients.length]} p-5 text-white`}><div className="absolute -right-4 -top-10 h-40 w-40 rounded-full border-[22px] border-white/10"></div><div className="absolute right-16 top-10 h-20 w-20 rounded-full bg-white/10 blur-xl"></div><div className="relative"><span className="rounded-full bg-black/15 px-3 py-1 text-[10px] font-black uppercase tracking-[.16em]">{event.category || "Event"}</span><p className="mt-3 text-xs font-semibold text-white/80">{event.eventCode || "EVENT EXPERIENCE"}</p></div><Ticket className="absolute bottom-5 right-6 opacity-25" size={52}/></div>
    <div className="p-5"><h3 className="line-clamp-1 text-lg font-black tracking-tight">{event.name}</h3><div className="mt-3 space-y-2 text-sm text-slate-500"><p className="flex items-center gap-2"><MapPin size={15} className="text-indigo-500"/>{event.venue || "Venue to be announced"}</p><p className="flex items-center gap-2"><CalendarDays size={15} className="text-indigo-500"/>{dateText(date)}</p><p className="flex items-center gap-2"><Ticket size={15} className="text-indigo-500"/>{soldOut ? "Sold out" : `${seats} seats available`}</p></div>
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ticket price</p><p className="text-xl font-black">{money(event.price ?? event.ticketPrice)}</p></div><button disabled={soldOut || started} onClick={onBook} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-100 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">{started ? "Started" : soldOut ? "Sold out" : "Book tickets"}</button></div>
      {isAdmin && <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3"><button className="btn-quiet flex-1" onClick={onEdit}>Edit</button><button className="btn-quiet flex-1" onClick={onSeats}>Add seats</button><button className="btn-danger flex-1" onClick={onDelete}>Delete</button></div>}
    </div>
  </article>;
}
function BookingCard({ booking, onCancel }) {
  const event = booking.event || {};
  const status = String(booking.status || "CONFIRMED").toUpperCase();
  const start = event.date || event.eventDate || event.startsAt;
  const canCancel = status !== "CANCELLED" && (!start || new Date(start).getTime() > Date.now());
  return <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-black">{event.name || booking.eventName || `Booking #${booking.id}`}</h3><span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${status === "CANCELLED" ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-700"}`}>{status}</span></div><p className="mt-2 text-sm text-slate-500">{event.venue || "Venue"} · {dateText(start)}</p><p className="mt-1 text-sm text-slate-500">{booking.tickets ?? booking.ticketCount ?? booking.quantity} ticket(s) · {money(booking.totalPrice ?? booking.totalAmount)}</p></div>{canCancel && <button className="btn-danger" onClick={onCancel}>Cancel booking</button>}</div>;
}
function EmptyState({ title, detail }) {
  return <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><Ticket size={25}/></span><h3 className="mt-4 text-lg font-black">{title}</h3><p className="mt-1 text-sm text-slate-500">{detail}</p></div>;
}
function AuthModal({ mode, setMode, onClose, onSubmit, busy }) {
  return <div className="modal-backdrop"><div className="w-full max-w-md rounded-[1.8rem] bg-white p-6 shadow-2xl sm:p-8"><div className="flex items-start justify-between"><div><p className="eyebrow">WELCOME TO EVENTLY</p><h2 className="mt-1 text-2xl font-black">{mode === "login" ? "Welcome back" : "Create your account"}</h2><p className="mt-1 text-sm text-slate-500">{mode === "login" ? "Sign in to manage your tickets." : "Join and find your next experience."}</p></div><button onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"><X/></button></div>
    <form className="mt-6 space-y-4" onSubmit={e => { e.preventDefault(); onSubmit(e.currentTarget); }}>
      {mode === "register" && <Field label="Full name" name="name" placeholder="Your name" required/>}
      <Field label="Email address" name="email" type="email" placeholder="you@example.com" required/>
      <Field label="Password" name="password" type="password" placeholder="At least 8 characters" required/>
      <button disabled={busy} className="btn-primary w-full justify-center !py-3">{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
    </form>
    <p className="mt-5 text-center text-sm text-slate-500">{mode === "login" ? "New here?" : "Already have an account?"} <button className="font-bold text-indigo-600 hover:text-indigo-800" onClick={() => setMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
  </div></div>;
}
function Field({ label, name, type = "text", placeholder, required = false, defaultValue }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-600">{label}</span><input className="field" name={name} type={type} placeholder={placeholder} required={required} defaultValue={defaultValue}/></label>;
}
function EventModal({ event, onClose, onSave, busy }) {
  const initialDate = event?.date || event?.eventDate || event?.startsAt;
  const localDate = initialDate ? new Date(initialDate).toISOString().slice(0, 16) : "";
  return <div className="modal-backdrop"><div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[1.8rem] bg-white p-6 shadow-2xl sm:p-8"><div className="flex items-start justify-between"><div><p className="eyebrow">ADMIN WORKSPACE</p><h2 className="mt-1 text-2xl font-black">{event ? "Update event" : "Create an event"}</h2></div><button onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"><X/></button></div>
    <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); onSave(e.currentTarget, event?.id); }}>
      <Field label="Event code" name="eventCode" placeholder="EV-2026-001" required defaultValue={event?.eventCode}/>
      <Field label="Event name" name="name" placeholder="Summer music festival" required defaultValue={event?.name}/>
      <Field label="Venue" name="venue" placeholder="City arena" required defaultValue={event?.venue}/>
      <label className="block"><span className="mb-1.5 block text-xs font-bold text-slate-600">Category</span><select name="category" className="field" defaultValue={event?.category || "Concert"}><option>Concert</option><option>Conference</option><option>Sports</option><option>Theatre</option></select></label>
      <Field label="Date and time" name="date" type="datetime-local" required defaultValue={localDate}/>
      <Field label="Ticket price (INR)" name="price" type="number" required defaultValue={event?.price ?? event?.ticketPrice ?? 0}/>
      <Field label="Available seats" name="seatsAvailable" type="number" required defaultValue={event?.seatsAvailable ?? event?.availableSeats ?? 0}/>
      <div className="flex gap-2 pt-2 sm:col-span-2"><button type="button" className="btn-quiet flex-1 justify-center" onClick={onClose}>Close</button><button disabled={busy} className="btn-primary flex-1 justify-center">{busy ? "Saving…" : "Save event"}</button></div>
    </form>
  </div></div>;
}