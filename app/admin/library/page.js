'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AdminNav from '../../../components/AdminNav';
import AdminPageGuard from '../../../components/AdminPageGuard';
import api from '../../../lib/api';

function formatDate(value) {
  if (!value) return '-';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(new Date(value));
}

export default function PaperLibraryPage() {
  const router = useRouter();
  const [papers, setPapers] = useState([]);
  const [scope, setScope] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  // Create paper modal/drawer state
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newPaper, setNewPaper] = useState({
    title: '',
    subject: '',
    description: '',
    visibility: 'private'
  });

  // Instant launch modal state
  const [launchTarget, setLaunchTarget] = useState(null);
  const [launching, setLaunching] = useState(false);
  const [launchForm, setLaunchForm] = useState({
    name: '',
    defaultQuestionTime: 60,
    shuffleQuestions: true,
    shuffleOptions: true,
    violationThreshold: 3
  });

  const loadPapers = async (activeScope = scope) => {
    setLoading(true);
    try {
      const response = await api.get(`/api/papers?scope=${activeScope}`);
      setPapers(response.data.papers || []);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to load question papers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPapers(scope);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  const filteredPapers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return papers;
    return papers.filter((p) => (
      String(p.title || '').toLowerCase().includes(q)
      || String(p.subject || '').toLowerCase().includes(q)
      || String(p.createdBy || '').toLowerCase().includes(q)
    ));
  }, [papers, search]);

  const handleCreatePaper = async (e) => {
    e.preventDefault();
    if (!newPaper.title.trim()) {
      setMessage('Enter a question paper title.');
      return;
    }
    setCreating(true);
    setMessage('');
    try {
      const response = await api.post('/api/papers', newPaper);
      const created = response.data.paper;
      setShowCreate(false);
      setNewPaper({ title: '', subject: '', description: '', visibility: 'private' });
      router.push(`/admin/library/${created.paperId}`);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to create question paper.');
    } finally {
      setCreating(false);
    }
  };

  const handleDuplicate = async (paperId) => {
    setMessage('');
    try {
      await api.post(`/api/papers/${paperId}/duplicate`);
      setMessage('Question paper duplicated.');
      loadPapers(scope);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to duplicate paper.');
    }
  };

  const handleDelete = async (paperId) => {
    setMessage('');
    try {
      await api.delete(`/api/papers/${paperId}`);
      setPapers((prev) => prev.filter((p) => p.paperId !== paperId));
      setMessage('Question paper deleted.');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to delete paper.');
    }
  };

  const openLaunchModal = (paper) => {
    setLaunchTarget(paper);
    setLaunchForm({
      name: paper.title,
      defaultQuestionTime: paper.settings?.defaultQuestionTime || 60,
      shuffleQuestions: paper.settings?.shuffleQuestions ?? true,
      shuffleOptions: paper.settings?.shuffleOptions ?? true,
      violationThreshold: paper.settings?.violationThreshold || 3
    });
  };

  const handleInstantLaunch = async () => {
    if (!launchTarget) return;
    setLaunching(true);
    setMessage('');
    try {
      const response = await api.post(`/api/papers/${launchTarget.paperId}/launch`, {
        name: launchForm.name || launchTarget.title,
        settings: {
          enableQuestionTimer: true,
          defaultQuestionTime: Number(launchForm.defaultQuestionTime || 60),
          shuffleQuestions: Boolean(launchForm.shuffleQuestions),
          shuffleOptions: Boolean(launchForm.shuffleOptions),
          violationThreshold: Number(launchForm.violationThreshold || 3)
        }
      });
      const { sessionId } = response.data;
      setLaunchTarget(null);
      router.push(`/admin/live?sessionId=${encodeURIComponent(sessionId)}`);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to launch instant test.');
    } finally {
      setLaunching(false);
    }
  };

  return (
    <AdminPageGuard>
      <main className="page-shell surface-grid">
        <div className="page-wrap">
          <AdminNav />
          {message && <div className="glass-banner mb-3 text-xs text-slate-700">{message}</div>}

          <section className="compact-stack fade-rise">
            <div className="card-strong">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="badge-blue">Assessment Studio</div>
                  <h1 className="section-title mt-1">Build, reuse and launch assessments</h1>
                  <p className="mt-1 max-w-2xl text-compact text-slate-600">Create a reusable question paper or build a one-time assessment. Both workflows are available from this studio.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button title="Create a reusable question paper that can be edited and launched again." className="btn-outline" onClick={() => setShowCreate((v) => !v)}>
                    {showCreate ? 'Close Paper Form' : '+ New Question Paper'}
                  </button>
                  <Link title="Open the guided builder for a new standalone assessment session." href="/admin/create" className="btn-primary">Build Live Assessment</Link>
                </div>
              </div>

              {showCreate && (
                <form onSubmit={handleCreatePaper} className="mt-3 grid gap-2 rounded-2xl border border-[rgba(29,114,255,0.14)] bg-white/80 p-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="label">Paper Title</label>
                    <input
                      className="input"
                      value={newPaper.title}
                      onChange={(e) => setNewPaper((p) => ({ ...p, title: e.target.value }))}
                      placeholder="e.g. Data Structures Mid-Term"
                    />
                  </div>
                  <div>
                    <label className="label">Subject / Topic</label>
                    <input
                      className="input"
                      value={newPaper.subject}
                      onChange={(e) => setNewPaper((p) => ({ ...p, subject: e.target.value }))}
                      placeholder="e.g. Computer Science"
                    />
                  </div>
                  <div>
                    <label className="label">Visibility</label>
                    <select
                      className="input"
                      value={newPaper.visibility}
                      onChange={(e) => setNewPaper((p) => ({ ...p, visibility: e.target.value }))}
                    >
                      <option value="private">Private (Only Me)</option>
                      <option value="organization">Organization Bank (Shared)</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button type="submit" className="btn-accent w-full" disabled={creating}>
                      {creating ? 'Creating...' : 'Create & Add Questions'}
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="panel-tabs">
                  {[
                    ['all', 'All Accessible'],
                    ['mine', 'My Papers'],
                    ['organization', 'Organization Bank']
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      className={`tab-chip ${scope === key ? 'tab-chip-active' : ''}`}
                      onClick={() => setScope(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <input
                  className="input max-w-xs"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title, subject, creator..."
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {loading && <div className="card text-xs text-slate-500">Loading question papers...</div>}
              {!loading && filteredPapers.map((paper) => (
                <div key={paper.paperId} className="card flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{paper.title}</p>
                        <p className="text-compact text-slate-500">{paper.subject || 'General'}</p>
                      </div>
                      <span className={paper.visibility === 'organization' ? 'badge-blue' : 'badge-slate'}>
                        {paper.visibility === 'organization' ? 'Org' : 'Private'}
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                      <div className="stat-card">
                        <p className="section-kicker">Questions</p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900">{paper.questionCount || 0}</p>
                      </div>
                      <div className="stat-card">
                        <p className="section-kicker">Creator</p>
                        <p className="mt-0.5 truncate text-compact font-semibold text-slate-900">{paper.createdBy || '-'}</p>
                      </div>
                      <div className="stat-card">
                        <p className="section-kicker">Updated</p>
                        <p className="mt-0.5 text-compact font-semibold text-slate-900">{formatDate(paper.updatedAt)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-[rgba(17,33,61,0.06)] pt-2">
                    <button
                      className="btn-accent flex-1"
                      onClick={() => openLaunchModal(paper)}
                      disabled={!paper.questionCount}
                      title={!paper.questionCount ? 'Add questions before launching' : 'Launch instant test'}
                    >
                      Instant Test
                    </button>
                    <Link href={`/admin/library/${paper.paperId}`} className="btn-primary">
                      Edit
                    </Link>
                    <button className="btn-outline" onClick={() => handleDuplicate(paper.paperId)}>
                      Clone
                    </button>
                    <button className="btn-outline text-red-600" onClick={() => handleDelete(paper.paperId)}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {!loading && !filteredPapers.length && (
                <div className="card text-xs text-slate-500">No question papers found. Create one above to get started.</div>
              )}
            </div>
          </section>

          {launchTarget && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(17,33,61,0.65)] px-4">
              <div className="card-strong w-full max-w-md space-y-3">
                <div className="flex items-center justify-between">
                  <div className="badge-orange">1-Click Instant Test</div>
                  <button className="btn-outline" onClick={() => setLaunchTarget(null)}>Close</button>
                </div>
                <h2 className="section-title text-lg">Launch: {launchTarget.title}</h2>
                <div className="space-y-2">
                  <div>
                    <label className="label">Session Name</label>
                    <input
                      className="input"
                      value={launchForm.name}
                      onChange={(e) => setLaunchForm((f) => ({ ...f, name: e.target.value }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label">Time / Question (sec)</label>
                      <input
                        className="input"
                        type="number"
                        min={10}
                        value={launchForm.defaultQuestionTime}
                        onChange={(e) => setLaunchForm((f) => ({ ...f, defaultQuestionTime: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="label">Violation Limit</label>
                      <input
                        className="input"
                        type="number"
                        min={1}
                        value={launchForm.violationThreshold}
                        onChange={(e) => setLaunchForm((f) => ({ ...f, violationThreshold: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 pt-1 text-xs text-slate-700">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={launchForm.shuffleQuestions}
                        onChange={(e) => setLaunchForm((f) => ({ ...f, shuffleQuestions: e.target.checked }))}
                      />
                      Shuffle Questions
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={launchForm.shuffleOptions}
                        onChange={(e) => setLaunchForm((f) => ({ ...f, shuffleOptions: e.target.checked }))}
                      />
                      Shuffle Options
                    </label>
                  </div>
                </div>
                <button className="btn-primary w-full" onClick={handleInstantLaunch} disabled={launching}>
                  {launching ? 'Opening Waiting Room...' : 'Open Waiting Room & Get Join Code'}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </AdminPageGuard>
  );
}
