import { useEffect, useMemo, useState } from 'react'
import { generatePlan, hasGeminiKey } from './lib/generator.js'

const BOARDS = ['Punjab', 'Sindh', 'Federal', 'KPK', 'Balochistan', 'Cambridge']
const SUBJECTS = ['Science', 'Mathematics', 'English', 'Urdu', 'Islamiat', 'Pakistan Studies', 'Computer Science', 'Biology', 'Chemistry', 'Physics']
const KEY = 'ta-plans-v1'
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] } }
const saveAll = (p) => localStorage.setItem(KEY, JSON.stringify(p))

const emptyForm = { subject: 'Science', classLevel: '8', topic: 'Photosynthesis', period: '40', board: 'Punjab', language: 'English' }

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  )
}
const inputCls = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500'

export default function App() {
  const [form, setForm] = useState(emptyForm)
  const [plans, setPlans] = useState(load)
  const [current, setCurrent] = useState(null) // {id, title, ...plan}
  const [view, setView] = useState('list') // list | view | edit
  const [printMode, setPrintMode] = useState('lesson') // lesson | test | key
  const [showKey, setShowKey] = useState(false)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [draft, setDraft] = useState(null)

  useEffect(() => saveAll(plans), [plans])
  const totalMins = useMemo(() => current?.activities?.reduce((s, a) => s + (a.minutes || 0), 0) || 0, [current])
  const dir = current?.meta?.language === 'Urdu' ? 'rtl' : 'ltr'

  async function onGenerate(e) {
    e.preventDefault()
    if (!form.topic.trim()) return
    setLoading(true); setNotice('')
    try {
      const plan = await generatePlan(form)
      const item = { id: Date.now().toString(), title: `${form.topic} — Class ${form.classLevel} ${form.subject}`, ...plan }
      setPlans((p) => [item, ...p])
      setCurrent(item); setView('view'); setShowKey(false)
      setNotice(plan.source === 'gemini' ? 'Generated with Gemini AI.' : plan.source === 'local-fallback' ? 'Gemini failed — generated with the built-in local generator.' : 'Generated with the built-in local generator (demo mode — add VITE_GEMINI_API_KEY for full AI mode).')
    } finally { setLoading(false) }
  }

  function startEdit() { setDraft(JSON.parse(JSON.stringify(current))); setView('edit') }
  function saveEdit() {
    setPlans((ps) => ps.map((p) => (p.id === draft.id ? draft : p)))
    setCurrent(draft); setView('view'); setNotice('Plan saved.')
  }
  function duplicate(p) { const c = { ...JSON.parse(JSON.stringify(p)), id: Date.now().toString(), title: p.title + ' (copy)' }; setPlans((ps) => [c, ...ps]) }
  function remove(id) { if (confirm('Delete this plan?')) { setPlans((ps) => ps.filter((p) => p.id !== id)); if (current?.id === id) { setCurrent(null); setView('list') } } }
  function copyQuiz() {
    if (!current) return
    const text = current.mcqs.map((m, i) => `${i + 1}. ${m.question}\n${m.options.map((o, j) => `   ${'ABCD'[j]}. ${o}`).join('\n')}`).join('\n\n')
    navigator.clipboard?.writeText(text).then(() => setNotice('Quiz copied to clipboard.'))
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="no-print bg-emerald-700 text-white">
        <div className="mx-auto max-w-5xl px-4 py-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">AI Teacher Assistant</h1>
            <p className="text-xs text-emerald-100">Lesson plan + quiz generator for teachers in Pakistan</p>
          </div>
          <span className="rounded-full bg-emerald-800 px-3 py-1 text-xs">
            {hasGeminiKey ? 'Gemini AI mode' : 'Demo mode — no API key needed'}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {notice && <p className="no-print mb-4 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-800">{notice}</p>}

        {view === 'list' && (
          <>
            <form onSubmit={onGenerate} className="no-print rounded-xl bg-white p-4 shadow-sm border grid gap-3 sm:grid-cols-2">
              <Field label="Subject">
                <select className={inputCls} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select>
              </Field>
              <Field label="Class (1–12)">
                <select className={inputCls} value={form.classLevel} onChange={(e) => setForm({ ...form, classLevel: e.target.value })}>{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1}</option>)}</select>
              </Field>
              <Field label="Topic">
                <input className={inputCls} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="e.g. Photosynthesis" required />
              </Field>
              <Field label="Period length (minutes)">
                <input type="number" min="20" max="90" className={inputCls} value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} required />
              </Field>
              <Field label="Board">
                <select className={inputCls} value={form.board} onChange={(e) => setForm({ ...form, board: e.target.value })}>{BOARDS.map((b) => <option key={b}>{b}</option>)}</select>
              </Field>
              <Field label="Language">
                <select className={inputCls} value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}><option>English</option><option>Urdu</option></select>
              </Field>
              <button disabled={loading} className="sm:col-span-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                {loading ? 'Generating…' : 'Generate lesson plan + quiz'}
              </button>
              <p className="sm:col-span-2 text-xs text-slate-500">Generates objectives, timed activities, materials, assessment, homework, 10 MCQs and 5 short questions — all saved in your browser (localStorage, no account needed).</p>
            </form>

            <h2 className="no-print mt-8 mb-3 text-lg font-semibold">Saved plans ({plans.length})</h2>
            {plans.length === 0 && <p className="no-print text-sm text-slate-500">No plans yet — generate your first one above. Try the default: Photosynthesis, Class 8.</p>}
            <div className="no-print grid gap-3 sm:grid-cols-2">
              {plans.map((p) => (
                <article key={p.id} className="rounded-xl bg-white border p-4 shadow-sm">
                  <h3 className="font-semibold">{p.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">{p.meta?.board} Board · {p.meta?.period} min · {p.meta?.language} · {p.mcqs?.length || 0} MCQs · {p.source === 'gemini' ? 'Gemini' : 'Local generator'}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <button className="rounded bg-emerald-600 px-3 py-1.5 text-white" onClick={() => { setCurrent(p); setView('view'); setShowKey(false) }}>Open</button>
                    <button className="rounded bg-slate-200 px-3 py-1.5" onClick={() => duplicate(p)}>Duplicate</button>
                    <button className="rounded bg-red-100 px-3 py-1.5 text-red-700" onClick={() => remove(p.id)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {(view === 'view' || view === 'edit') && current && (
          <div>
            <div className="no-print mb-4 flex flex-wrap gap-2 text-xs">
              <button className="rounded bg-slate-200 px-3 py-1.5" onClick={() => setView('list')}>← All plans</button>
              {view === 'view' && <button className="rounded bg-emerald-600 px-3 py-1.5 text-white" onClick={startEdit}>Edit plan</button>}
              {view === 'edit' && <button className="rounded bg-emerald-600 px-3 py-1.5 text-white" onClick={saveEdit}>Save changes</button>}
              <button className="rounded bg-slate-200 px-3 py-1.5" onClick={() => duplicate(current)}>Duplicate</button>
              <button className="rounded bg-slate-200 px-3 py-1.5" onClick={copyQuiz}>Copy quiz</button>
              <select className="rounded border px-2 py-1.5" value={printMode} onChange={(e) => setPrintMode(e.target.value)}>
                <option value="lesson">Print: lesson sheet</option>
                <option value="test">Print: test paper</option>
                <option value="key">Print: answer key</option>
              </select>
              <button className="rounded bg-slate-800 px-3 py-1.5 text-white" onClick={() => window.print()}>Print / Save as PDF</button>
              <button className="rounded bg-slate-200 px-3 py-1.5" onClick={() => setShowKey((s) => !s)}>{showKey ? 'Hide answer key' : 'Show answer key'}</button>
            </div>

            {view === 'edit' && draft ? (
              <div className="no-print rounded-xl bg-white border p-4 shadow-sm space-y-4">
                <Field label="Title"><input className={inputCls} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
                <Field label="Introduction"><textarea rows={3} className={inputCls} value={draft.introduction} onChange={(e) => setDraft({ ...draft, introduction: e.target.value })} /></Field>
                <Field label="Objectives (one per line)"><textarea rows={4} className={inputCls} value={draft.objectives.join('\n')} onChange={(e) => setDraft({ ...draft, objectives: e.target.value.split('\n').filter(Boolean) })} /></Field>
                <Field label="Assessment"><textarea rows={2} className={inputCls} value={draft.assessment} onChange={(e) => setDraft({ ...draft, assessment: e.target.value })} /></Field>
                <Field label="Homework"><textarea rows={2} className={inputCls} value={draft.homework} onChange={(e) => setDraft({ ...draft, homework: e.target.value })} /></Field>
                <h3 className="font-semibold">MCQs — edit question, options and correct answer</h3>
                {draft.mcqs.map((m, i) => (
                  <div key={i} className="rounded-lg border p-3 space-y-2">
                    <input className={inputCls} value={m.question} onChange={(e) => { const mc = [...draft.mcqs]; mc[i] = { ...mc[i], question: e.target.value }; setDraft({ ...draft, mcqs: mc }) }} />
                    {m.options.map((o, j) => (
                      <input key={j} className={inputCls} value={o} onChange={(e) => { const mc = [...draft.mcqs]; const opts = [...mc[i].options]; opts[j] = e.target.value; mc[i] = { ...mc[i], options: opts }; setDraft({ ...draft, mcqs: mc }) }} />
                    ))}
                    <label className="text-xs">Correct answer:
                      <select className="ml-2 rounded border px-2 py-1" value={m.answer} onChange={(e) => { const mc = [...draft.mcqs]; mc[i] = { ...mc[i], answer: Number(e.target.value) }; setDraft({ ...draft, mcqs: mc }) }}>
                        {m.options.map((_, j) => <option key={j} value={j}>{'ABCD'[j]}</option>)}
                      </select>
                    </label>
                  </div>
                ))}
                <button className="rounded bg-emerald-600 px-4 py-2 text-sm font-semibold text-white" onClick={saveEdit}>Save changes</button>
              </div>
            ) : (
              <div dir={dir} className="print-page rounded-xl bg-white border p-6 shadow-sm space-y-5">
                {printMode === 'test' ? (
                  <>
                    <div className="border-b pb-3">
                      <h2 className="text-xl font-bold">{current.title} — Test Paper</h2>
                      <p className="text-sm text-slate-600 mt-2">Name: ______________ &nbsp; Class: {current.meta?.classLevel} &nbsp; Date: ______________ &nbsp; Marks: 20</p>
                    </div>
                    <div><h3 className="font-semibold mb-2">Multiple Choice Questions (10 × 1 = 10)</h3>
                      {current.mcqs.map((m, i) => (
                        <div key={i} className="mb-3"><p className="text-sm"><b>{i + 1}.</b> {m.question}</p>
                          <div className="ml-5 text-sm text-slate-700">{m.options.map((o, j) => <p key={j}>{'ABCD'[j]}. {o}</p>)}</div></div>
                      ))}
                    </div>
                    <div><h3 className="font-semibold mb-2">Short Questions (5 × 2 = 10)</h3>
                      {current.shortQs.map((s, i) => <p key={i} className="text-sm mb-2"><b>{i + 1}.</b> {s.q}</p>)}
                    </div>
                  </>
                ) : printMode === 'key' ? (
                  <>
                    <h2 className="text-xl font-bold">{current.title} — Answer Key (for teacher only)</h2>
                    {current.mcqs.map((m, i) => <p key={i} className="text-sm"><b>{i + 1}.</b> {m.options[m.answer]} — {m.explanation}</p>)}
                    <h3 className="font-semibold mt-4">Short question model answers</h3>
                    {current.shortQs.map((s, i) => <p key={i} className="text-sm mb-2"><b>{i + 1}.</b> {s.q}<br />{s.a}</p>)}
                  </>
                ) : (
                  <>
                    <h2 className="text-xl font-bold">{current.title}</h2>
                    <p className="text-sm text-slate-500">{current.meta?.subject} · Class {current.meta?.classLevel} · {current.meta?.board} Board · {current.meta?.period} minutes · {current.meta?.language}</p>
                    <p className="text-sm">{current.introduction}</p>
                    <div><h3 className="font-semibold">Objectives</h3><ul className="list-disc ml-5 text-sm">{current.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul></div>
                    <div><h3 className="font-semibold">Activities — total {totalMins} minutes</h3>
                      {current.activities.map((a, i) => <p key={i} className="text-sm mb-2"><b>{a.name} ({a.minutes} min):</b> {a.description}</p>)}
                    </div>
                    <div><h3 className="font-semibold">Materials</h3><ul className="list-disc ml-5 text-sm">{current.materials.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
                    <div><h3 className="font-semibold">Assessment</h3><p className="text-sm">{current.assessment}</p></div>
                    <div><h3 className="font-semibold">Homework</h3><p className="text-sm">{current.homework}</p></div>
                    <div><h3 className="font-semibold">MCQs (10)</h3>
                      {current.mcqs.map((m, i) => (
                        <div key={i} className="mb-3 text-sm"><p><b>{i + 1}.</b> {m.question}</p>
                          <div className="ml-5 text-slate-700">{m.options.map((o, j) => <p key={j}>{'ABCD'[j]}. {o}</p>)}</div>
                          {showKey && <p className="ml-5 text-emerald-700">Answer: {m.options[m.answer]} — {m.explanation}</p>}
                        </div>
                      ))}
                    </div>
                    <div><h3 className="font-semibold">Short questions (5)</h3>
                      {current.shortQs.map((s, i) => <div key={i} className="mb-2 text-sm"><p><b>{i + 1}.</b> {s.q}</p>{showKey && <p className="ml-5 text-emerald-700">{s.a}</p>}</div>)}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </main>
      <footer className="no-print mx-auto max-w-5xl px-4 pb-6 text-xs text-slate-400">FYP — AI Teacher Assistant · Amaar Ahmed · Demo works without an API key; set VITE_GEMINI_API_KEY for full Gemini AI mode.</footer>
    </div>
  )
}
