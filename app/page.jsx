'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

// ─── Date helpers ─────────────────────────────────────────────────────────────

const MONTHS_TO_SHOW = [
  { year: 2026, month: 3, label: 'April' },
  { year: 2026, month: 4, label: 'May' },
  { year: 2026, month: 5, label: 'June' },
  { year: 2026, month: 6, label: 'July' },
  { year: 2026, month: 7, label: 'August' },
];

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toDateStr(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isInRange(ds) {
  return ds >= '2026-04-30' && ds <= '2026-08-01';
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function firstDayOfMonth(year, month) {
  return new Date(year, month, 1).getDay();
}

function formatHoverDate(ds) {
  return new Date(ds + 'T00:00:00').toLocaleDateString('en-SG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

// ─── Colour helpers ───────────────────────────────────────────────────────────

function heatBg(count, total) {
  if (!total || count === 0) return '#f9fafb'; // gray-50
  const r = count / total;
  if (r < 0.25) return '#d1fae5'; // emerald-100
  if (r < 0.5)  return '#6ee7b7'; // emerald-300
  if (r < 0.75) return '#10b981'; // emerald-500
  return '#065f46';               // emerald-800
}

function heatText(count, total) {
  if (!total || count === 0) return '#9ca3af'; // gray-400
  const r = count / total;
  return r >= 0.5 ? '#ffffff' : '#064e3b';
}

function heatCountText(count, total) {
  if (!total || count === 0) return 'transparent';
  const r = count / total;
  return r >= 0.5 ? '#a7f3d0' : '#059669';
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function Home() {
  const [inputName, setInputName]   = useState('');
  const [name, setName]             = useState('');
  const [availability, setAvail]    = useState({});
  const [myDates, setMyDates]       = useState(new Set());
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [hoveredDate, setHovered]   = useState(null);
  const [, forceRender]             = useState(0);

  // Drag refs (avoid stale closures)
  const dragging    = useRef(false);
  const dragMode    = useRef('add');   // 'add' | 'remove'
  const pending     = useRef(new Set());
  const myDatesRef  = useRef(new Set());
  const nameRef     = useRef('');
  const availRef    = useRef({});

  // Keep refs in sync with state
  useEffect(() => { myDatesRef.current = myDates; },   [myDates]);
  useEffect(() => { nameRef.current    = name; },      [name]);
  useEffect(() => { availRef.current   = availability; }, [availability]);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    try {
      const res  = await fetch('/api/availability');
      const data = await res.json();
      setAvail(data);
      availRef.current = data;
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => { fetchData().finally(() => setLoading(false)); }, [fetchData]);

  // ── Global mouseup: commit drag ────────────────────────────────────────────
  useEffect(() => {
    const onMouseUp = async () => {
      if (!dragging.current) return;
      dragging.current = false;

      const newDates = new Set(myDatesRef.current);
      pending.current.forEach((ds) => {
        if (dragMode.current === 'add') newDates.add(ds);
        else newDates.delete(ds);
      });
      pending.current = new Set();
      forceRender((n) => n + 1);

      const n = nameRef.current;
      if (!n) return;

      setMyDates(newDates);
      myDatesRef.current = newDates;

      setSaving(true);
      try {
        await fetch('/api/availability', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ name: n, dates: [...newDates] }),
        });
        await fetchData();
      } finally {
        setSaving(false);
      }
    };

    document.addEventListener('mouseup', onMouseUp);
    return () => document.removeEventListener('mouseup', onMouseUp);
  }, [fetchData]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  function handleLogin(e) {
    e.preventDefault();
    const n = inputName.trim();
    if (!n) return;
    setName(n);
    nameRef.current = n;
    const existing = new Set(availRef.current[n] || []);
    setMyDates(existing);
    myDatesRef.current = existing;
  }

  function onCellDown(ds) {
    if (!nameRef.current) return;
    dragging.current = true;
    dragMode.current = myDatesRef.current.has(ds) ? 'remove' : 'add';
    pending.current  = new Set([ds]);
    forceRender((n) => n + 1);
  }

  function onCellEnter(ds) {
    if (dragging.current && nameRef.current) {
      pending.current.add(ds);
      forceRender((n) => n + 1);
    } else {
      setHovered(ds);
    }
  }

  function getEffectiveSelected(ds) {
    if (pending.current.has(ds)) return dragMode.current === 'add';
    return myDatesRef.current.has(ds);
  }

  function getCount(ds) {
    return Object.values(availRef.current).filter((dates) => dates.includes(ds)).length;
  }

  // ── Derived data ───────────────────────────────────────────────────────────
  const participants  = Object.keys(availability);
  const totalPeople   = participants.length;

  const hoveredNames = hoveredDate
    ? Object.entries(availability)
        .filter(([, dates]) => dates.includes(hoveredDate))
        .map(([n]) => n)
    : [];

  // Best dates for the summary card
  const dateCounts = {};
  Object.values(availability).forEach((dates) =>
    dates.forEach((ds) => { dateCounts[ds] = (dateCounts[ds] || 0) + 1; })
  );
  const bestDates = Object.entries(dateCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p style={{ fontFamily: "'Syne', sans-serif", color: '#f97316', fontSize: 28 }}>
          Loading...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      {/* ── Header ── */}
      <header
        style={{
          background: 'linear-gradient(135deg, #f97316 0%, #fb923c 40%, #fbbf24 100%)',
          boxShadow: '0 4px 24px rgba(249,115,22,0.3)',
        }}
        className="text-white"
      >
        <div className="max-w-4xl mx-auto px-4 py-10 text-center">
          <div style={{ fontSize: 56, lineHeight: 1 }}>✈️</div>
          <h1
            style={{ fontFamily: "'Syne', sans-serif", fontSize: 48, fontWeight: 800, letterSpacing: '-1px', marginTop: 8 }}
          >
            Grad Trip
          </h1>
          <p style={{ color: '#fed7aa', marginTop: 6, fontSize: 15, letterSpacing: '0.02em' }}>
            30 Apr – 1 Aug 2026 · Click or drag the dates you&apos;re free
          </p>

          {name && (
            <div
              style={{
                marginTop: 16,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
                background: 'rgba(255,255,255,0.2)',
                borderRadius: 999,
                padding: '8px 20px',
                backdropFilter: 'blur(8px)',
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 600 }}>
                Editing as&nbsp;<strong>{name}</strong>
              </span>
              <span style={{ color: '#fed7aa' }}>·</span>
              <button
                onClick={() => { setName(''); setInputName(''); }}
                style={{ fontSize: 13, textDecoration: 'underline', color: '#fef3c7', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                Change
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        {/* ── Name entry ── */}
        {!name && (
          <div
            className="bg-white rounded-3xl shadow-lg p-8 max-w-md mx-auto text-center"
            style={{ border: '2px solid #fed7aa' }}
          >
            <div style={{ fontSize: 40 }}>👋</div>
            <h2
              style={{ fontFamily: "'Syne', sans-serif", fontSize: 22, fontWeight: 700, color: '#1c1917', marginTop: 8 }}
            >
              Who are you?
            </h2>
            <p style={{ color: '#78716c', fontSize: 14, marginTop: 4, marginBottom: 20 }}>
              Enter your name, then drag to mark the dates you&apos;re free!
            </p>
            <form onSubmit={handleLogin} style={{ display: 'flex', gap: 10 }}>
              <input
                value={inputName}
                onChange={(e) => setInputName(e.target.value)}
                placeholder="Your name..."
                autoFocus
                style={{
                  flex: 1,
                  border: '2px solid #e7e5e4',
                  borderRadius: 14,
                  padding: '12px 16px',
                  fontSize: 15,
                  outline: 'none',
                  color: '#1c1917',
                  transition: 'border-color 0.15s',
                }}
                onFocus={(e) => (e.target.style.borderColor = '#f97316')}
                onBlur={(e)  => (e.target.style.borderColor = '#e7e5e4')}
              />
              <button
                type="submit"
                style={{
                  background: 'linear-gradient(135deg, #f97316, #fbbf24)',
                  color: 'white',
                  border: 'none',
                  borderRadius: 14,
                  padding: '12px 22px',
                  fontWeight: 700,
                  fontSize: 15,
                  cursor: 'pointer',
                  fontFamily: "'Syne', sans-serif",
                  whiteSpace: 'nowrap',
                }}
              >
                Let&apos;s go →
              </button>
            </form>
          </div>
        )}

        {/* ── Participants ── */}
        {participants.length > 0 && (
          <div className="bg-white rounded-2xl shadow-md p-5" style={{ border: '1.5px solid #fde8d0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: '#1c1917' }}>
                {totalPeople} participant{totalPeople !== 1 ? 's' : ''}
              </span>
              {saving && (
                <span style={{ fontSize: 12, color: '#f97316', fontWeight: 600 }}>Saving…</span>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {participants.map((p) => (
                <span
                  key={p}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 999,
                    fontSize: 13,
                    fontWeight: 600,
                    background: p === name ? '#fff7ed' : '#f5f5f4',
                    color:      p === name ? '#ea580c' : '#57534e',
                    border:     p === name ? '2px solid #fb923c' : '2px solid transparent',
                  }}
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── Best dates summary ── */}
        {bestDates.length > 0 && totalPeople > 0 && (
          <div className="bg-white rounded-2xl shadow-md p-5" style={{ border: '1.5px solid #fde8d0' }}>
            <p style={{ fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: 15, color: '#1c1917', marginBottom: 10 }}>
              🏆 Most popular dates
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {bestDates.map(([ds, count]) => (
                <div
                  key={ds}
                  style={{
                    background: '#f0fdf4',
                    border: '1.5px solid #6ee7b7',
                    borderRadius: 12,
                    padding: '6px 14px',
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#065f46',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span>{new Date(ds + 'T00:00:00').toLocaleDateString('en-SG', { day: 'numeric', month: 'short' })}</span>
                  <span
                    style={{
                      background: '#10b981',
                      color: 'white',
                      borderRadius: 999,
                      padding: '1px 8px',
                      fontSize: 11,
                    }}
                  >
                    {count}/{totalPeople}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Legend ── */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 20px', fontSize: 12, color: '#78716c', paddingLeft: 4 }}>
          <span style={{ fontWeight: 700, color: '#57534e' }}>Availability:</span>
          {[
            { bg: '#f9fafb', label: '0' },
            { bg: '#d1fae5', label: '< 25%' },
            { bg: '#6ee7b7', label: '25–50%' },
            { bg: '#10b981', label: '50–75%' },
            { bg: '#065f46', label: '> 75%' },
          ].map(({ bg, label }) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 16, height: 16, borderRadius: 4, background: bg, border: '1px solid rgba(0,0,0,0.08)' }} />
              <span>{label}</span>
            </div>
          ))}
          {name && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 8 }}>
              <div style={{ width: 16, height: 16, borderRadius: 4, background: '#d1fae5', border: '2.5px solid #f97316' }} />
              <span>Your selection</span>
            </div>
          )}
        </div>

        {/* ── Calendars ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {MONTHS_TO_SHOW.map(({ year, month, label }) => {
            const dim      = daysInMonth(year, month);
            const firstDay = firstDayOfMonth(year, month);

            const cells = [];
            for (let i = 0; i < firstDay; i++) cells.push(null);
            for (let d = 1; d <= dim; d++) cells.push(d);

            return (
              <div
                key={`${year}-${month}`}
                className="bg-white rounded-2xl shadow-md"
                style={{ padding: '20px 20px 24px', border: '1.5px solid #fde8d0' }}
              >
                <h3
                  style={{
                    fontFamily: "'Syne', sans-serif",
                    fontWeight: 800,
                    fontSize: 20,
                    color: '#1c1917',
                    marginBottom: 16,
                    letterSpacing: '-0.3px',
                  }}
                >
                  {label} {year}
                </h3>

                {/* Day headers */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 4 }}>
                  {DAY_LABELS.map((d) => (
                    <div
                      key={d}
                      style={{
                        textAlign: 'center',
                        fontSize: 11,
                        fontWeight: 700,
                        color: '#a8a29e',
                        letterSpacing: '0.05em',
                        paddingBottom: 4,
                      }}
                    >
                      {d}
                    </div>
                  ))}
                </div>

                {/* Date cells */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
                  {cells.map((day, i) => {
                    if (day === null) return <div key={`pad-${i}`} />;

                    const ds      = toDateStr(year, month, day);
                    const inRange = isInRange(ds);

                    if (!inRange) {
                      return (
                        <div
                          key={ds}
                          style={{
                            aspectRatio: '1',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 13,
                            color: '#e7e5e4',
                            borderRadius: 10,
                          }}
                        >
                          {day}
                        </div>
                      );
                    }

                    const count    = getCount(ds);
                    const selected = getEffectiveSelected(ds);
                    const bg       = heatBg(count, totalPeople);
                    const txtColor = heatText(count, totalPeople);
                    const cntColor = heatCountText(count, totalPeople);

                    return (
                      <div
                        key={ds}
                        data-ds={ds}
                        onMouseDown={() => onCellDown(ds)}
                        onMouseEnter={() => onCellEnter(ds)}
                        onMouseLeave={() => setHovered(null)}
                        style={{
                          aspectRatio: '1',
                          display:         'flex',
                          flexDirection:   'column',
                          alignItems:      'center',
                          justifyContent:  'center',
                          borderRadius:    10,
                          cursor:          name ? 'pointer' : 'default',
                          background:      bg,
                          outline:         selected && name ? '2.5px solid #f97316' : 'none',
                          outlineOffset:   '2px',
                          transition:      'transform 0.06s, filter 0.06s',
                          fontSize:        13,
                          fontWeight:      600,
                          color:           txtColor,
                          position:        'relative',
                        }}
                        onMouseOver={(e) => { if (name) e.currentTarget.style.filter = 'brightness(0.92)'; }}
                        onMouseOut={(e)  => { e.currentTarget.style.filter = ''; }}
                      >
                        {day}
                        {count > 0 && (
                          <span style={{ fontSize: 9, color: cntColor, lineHeight: 1, marginTop: 1 }}>
                            {count}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Instruction ── */}
        {name && (
          <p style={{ textAlign: 'center', fontSize: 12, color: '#a8a29e' }}>
            Click or drag to toggle your dates · saves automatically ✓
          </p>
        )}
      </main>

      {/* ── Hover tooltip (bottom bar) ── */}
      {hoveredDate && !dragging.current && (
        <div
          style={{
            position:     'fixed',
            bottom:       24,
            left:         '50%',
            transform:    'translateX(-50%)',
            background:   'rgba(28,25,23,0.92)',
            backdropFilter: 'blur(12px)',
            color:        'white',
            borderRadius: 999,
            padding:      '10px 22px',
            fontSize:     13,
            fontWeight:   600,
            zIndex:       50,
            display:      'flex',
            alignItems:   'center',
            gap:          12,
            whiteSpace:   'nowrap',
            boxShadow:    '0 8px 32px rgba(0,0,0,0.25)',
          }}
        >
          <span style={{ color: '#fdba74' }}>{formatHoverDate(hoveredDate)}</span>
          <span style={{ color: '#57534e' }}>·</span>
          <span>
            {hoveredNames.length === 0
              ? 'Nobody free yet'
              : hoveredNames.length === totalPeople && totalPeople > 0
                ? `🎉 Everyone's free!`
                : hoveredNames.join(', ')}
          </span>
        </div>
      )}
    </div>
  );
}
