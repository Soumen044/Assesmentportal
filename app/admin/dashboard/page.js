'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import AdminNav from '../../../components/AdminNav';
import AdminPageGuard from '../../../components/AdminPageGuard';
import api from '../../../lib/api';

function formatDate(value) {
  if (!value) {
    return '-';
  }
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(new Date(value));
}

export default function AdminDashboardPage() {
  const [assessments, setAssessments] = useState([]);
  const [papers, setPapers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [message, setMessage] = useState('');
  const [tab, setTab] = useState('sessions');
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const [removingNotificationId, setRemovingNotificationId] = useState('');
  const [user, setUser] = useState(null);
  const [profileForm, setProfileForm] = useState({ name: '', organization: '', currentPassword: '', newPassword: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    api.get('/api/auth/me').then((response) => {
      setUser(response.data.user);
      setProfileForm((form) => ({ ...form, name: response.data.user.name || '', organization: response.data.user.organization || '' }));
      localStorage.setItem('adminUser', JSON.stringify(response.data.user));
    }).catch(() => {
      const cached = localStorage.getItem('adminUser');
      if (cached) {
        try {
          const cachedUser = JSON.parse(cached);
          setUser(cachedUser);
          setProfileForm((form) => ({ ...form, name: cachedUser.name || '', organization: cachedUser.organization || '' }));
        } catch { /* Ignore malformed cached account data. */ }
      }
    }).finally(() => setProfileLoading(false));
    const loadAssessments = async () => {
      try {
        const response = await api.get('/api/assessments');
        setAssessments(response.data.assessments || []);
      } catch (error) {
        setAssessments([]);
        setMessage('Unable to load dashboard data.');
      }
    };

    loadAssessments();
    api.get('/api/papers').then((response) => setPapers(response.data.papers || [])).catch(() => setPapers([]));
  }, []);

  const saveProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const response = await api.put('/api/auth/me', profileForm);
      setUser(response.data.user);
      localStorage.setItem('adminUser', JSON.stringify(response.data.user));
      setProfileForm((form) => ({ ...form, currentPassword: '', newPassword: '' }));
      setMessage('Profile updated.');
      setEditingProfile(false);
    } catch (error) { setMessage(error.response?.data?.error || 'Unable to update profile.'); }
    finally { setSavingProfile(false); }
  };

  const beginProfileEdit = async () => {
    setProfileLoading(true);
    let account = user;
    try {
      const response = await api.get('/api/auth/me');
      account = response.data.user;
      setUser(account);
      localStorage.setItem('adminUser', JSON.stringify(account));
    } catch {
      // Use the currently displayed profile if a refresh is temporarily unavailable.
    } finally {
      setProfileForm({
        name: account?.name || account?.username || '',
        organization: account?.organization || '',
        currentPassword: '',
        newPassword: ''
      });
      setProfileLoading(false);
      setEditingProfile(true);
    }
  };

  const deleteSession = async (assessment) => {
    const password = window.prompt(`Enter your password to delete "${assessment.name}".`);
    if (!password) return;
    try {
      await api.delete(`/api/assessments/${assessment.sessionId}`, { data: { password } });
      setAssessments((list) => list.filter((item) => item.sessionId !== assessment.sessionId));
      setMessage('Session deleted.');
    } catch (error) { setMessage(error.response?.data?.error || 'Unable to delete session.'); }
  };

  useEffect(() => {
    if (tab !== 'notifications' || notificationsLoaded || loadingNotifications) {
      return;
    }

    const loadNotifications = async () => {
      setLoadingNotifications(true);
      try {
        const response = await api.get('/api/admin/notifications');
        setNotifications(response.data.notifications || []);
        setNotificationsLoaded(true);
      } catch (error) {
        setMessage('Unable to load notifications.');
      } finally {
        setLoadingNotifications(false);
      }
    };

    loadNotifications();
  }, [loadingNotifications, notificationsLoaded, tab]);

  const activeCount = assessments.filter((assessment) => assessment.status === 'live').length;
  const waitingCount = assessments.filter((assessment) => assessment.status === 'waiting_room').length;
  const recentSessions = useMemo(() => assessments.slice(0, 9), [assessments]);

  const handleDeleteNotification = async (notificationId) => {
    const previousNotifications = notifications;
    setRemovingNotificationId(notificationId);
    setNotifications((current) => current.filter((notification) => notification.id !== notificationId));
    try {
      await api.delete(`/api/admin/notifications/${notificationId}`);
    } catch (error) {
      setNotifications(previousNotifications);
      setMessage(error.response?.data?.error || 'Unable to delete notification.');
    } finally {
      setRemovingNotificationId('');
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
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="badge-blue">Admin Dashboard</div>
                  <h1 className="section-title mt-2">Compact session grid</h1>
                </div>
                <Link href="/admin/create" className="btn-primary">New Session</Link>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="stat-card">
                  <p className="section-kicker">Sessions</p>
                  <p className="mt-1 text-xl font-semibold text-slate-900">{assessments.length}</p>
                </div>
                <div className="stat-card">
                  <p className="section-kicker">Live</p>
                  <p className="mt-1 text-xl font-semibold text-blue-700">{activeCount}</p>
                </div>
                <div className="stat-card">
                  <p className="section-kicker">Waiting</p>
                  <p className="mt-1 text-xl font-semibold text-orange-600">{waitingCount}</p>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="assessment-tabs">
                  {[
                    ['sessions', 'Sessions'],
                    ['papers', `Question Papers (${papers.length})`],
                    ['notifications', `Notifications (${notifications.length})`],
                    ['actions', 'Actions'],
                    ['profile', 'My Profile']
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      className={`tab-chip ${tab === key ? 'tab-chip-active' : ''}`}
                      onClick={() => setTab(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {tab === 'sessions' && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {recentSessions.map((assessment) => (
                    <div key={assessment.sessionId} className="table-shell p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link title="Open assessment results and reporting." href={`/admin/previous/${assessment.sessionId}`} className="truncate font-semibold text-slate-900 hover:text-blue-700">{assessment.name}</Link>
                          <p className="text-compact text-slate-500">{assessment.sessionId}</p>
                        </div>
                        <span className={assessment.status === 'live' ? 'badge-orange' : assessment.status === 'waiting_room' ? 'badge-blue' : 'badge-slate'}>
                          {assessment.status}
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        <div className="stat-card">
                          <p className="section-kicker">Date</p>
                          <p className="mt-1 text-compact font-semibold text-slate-900">{formatDate(assessment.createdAt)}</p>
                        </div>
                        <div className="stat-card">
                          <p className="section-kicker">Questions</p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">{assessment.questionCount || 0}</p>
                        </div>
                        <div className="stat-card">
                          <p className="section-kicker">Creator</p>
                          <p className="mt-1 text-compact font-semibold text-slate-900">{assessment.createdBy || '-'}</p>
                        </div>
                      </div>
                      <div className="mt-2 flex justify-end"><button title="Delete this session and its assessment data." className="btn-outline text-red-600" onClick={() => deleteSession(assessment)}>Delete session</button></div>
                    </div>
                  ))}
                  {!recentSessions.length && <div className="table-shell p-3 text-xs text-slate-500">No sessions yet.</div>}
                </div>
              )}

              {tab === 'notifications' && (
                <div className="mt-3 compact-stack">
                  {loadingNotifications && <div className="table-shell p-3 text-xs text-slate-500">Loading notifications...</div>}
                  {!loadingNotifications && notifications.map((notification) => (
                    <div key={notification.id} className="table-shell p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">{notification.title}</p>
                          <p className="mt-1 text-compact text-slate-600">{notification.description}</p>
                          <div className="mt-2 flex flex-wrap gap-2 text-[10px] uppercase tracking-[0.12em] text-slate-500">
                            <span>{notification.sessionId || 'No Session'}</span>
                            <span>{formatDate(notification.createdAt)}</span>
                          </div>
                        </div>
                        <button
                          className="btn-outline"
                          onClick={() => handleDeleteNotification(notification.id)}
                          disabled={removingNotificationId === notification.id}
                        >
                          {removingNotificationId === notification.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  ))}
                  {!loadingNotifications && !notifications.length && (
                    <div className="table-shell p-3 text-xs text-slate-500">No notifications.</div>
                  )}
                </div>
              )}

              {tab === 'papers' && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {papers.map((paper) => (
                    <div key={paper.paperId} className="table-shell p-3">
                      <Link title="Open this saved paper to edit questions, settings or launch an assessment." href={`/admin/library/${paper.paperId}`} className="font-semibold text-slate-900 hover:text-blue-700">{paper.title}</Link>
                      <p className="mt-1 text-compact text-slate-500">{paper.subject || 'General'} · {paper.questionCount || 0} questions</p>
                      <p className="mt-2 text-xs text-slate-500">Updated {formatDate(paper.updatedAt || paper.createdAt)}</p>
                    </div>
                  ))}
                  {!papers.length && <div className="table-shell p-3 text-xs text-slate-500">No saved papers. <Link className="text-blue-700 underline" href="/admin/library">Create a paper</Link></div>}
                </div>
              )}

              {tab === 'actions' && (
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  <Link href="/admin/create" className="table-shell p-3 transition hover:-translate-y-0.5">
                    <p className="font-semibold text-slate-900">Create</p>
                    <p className="mt-1 text-compact text-slate-600">Build or edit a session.</p>
                  </Link>
                  <Link href="/admin/live" className="table-shell p-3 transition hover:-translate-y-0.5">
                    <p className="font-semibold text-slate-900">Live</p>
                    <p className="mt-1 text-compact text-slate-600">Monitor active exams.</p>
                  </Link>
                  <Link href="/admin/previous" className="table-shell p-3 transition hover:-translate-y-0.5">
                    <p className="font-semibold text-slate-900">Archive</p>
                    <p className="mt-1 text-compact text-slate-600">Open previous assessments.</p>
                  </Link>
                </div>
              )}

              {tab === 'profile' && (
                <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div><p className="font-bold text-slate-900">Account details</p><p className="text-xs text-slate-500">View and manage your examiner profile.</p></div>
                    {!editingProfile && <button className="btn-primary" onClick={beginProfileEdit} disabled={profileLoading || !user}>{profileLoading ? 'Loading...' : 'Edit profile'}</button>}
                  </div>
                  {!editingProfile ? (
                    <dl className="grid gap-3 sm:grid-cols-2"><div><dt className="section-kicker">Full name</dt><dd className="mt-1 font-semibold text-slate-900">{user?.name || '—'}</dd></div><div><dt className="section-kicker">Organization</dt><dd className="mt-1 font-semibold text-slate-900">{user?.organization || '—'}</dd></div><div><dt className="section-kicker">Username</dt><dd className="mt-1 font-semibold text-slate-900">{user?.username || '—'}</dd></div><div><dt className="section-kicker">Email</dt><dd className="mt-1 font-semibold text-slate-900">{user?.email || '—'}</dd></div><div><dt className="section-kicker">Role</dt><dd className="mt-1 font-semibold capitalize text-slate-900">{user?.role || 'examiner'}</dd></div><div><dt className="section-kicker">Password</dt><dd className="mt-1 font-semibold text-slate-700">Hidden for your security</dd></div></dl>
                  ) : (
                <form onSubmit={saveProfile} className="max-w-2xl space-y-3">
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full min-w-[440px] text-left text-sm">
                      <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600"><tr><th className="px-3 py-2">Account field</th><th className="px-3 py-2">Value</th></tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        <tr><th className="w-40 px-3 py-2 text-xs font-semibold text-slate-700">Full name</th><td className="px-3 py-2"><input className="input" value={profileForm.name} onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))} required maxLength={100} /></td></tr>
                        <tr><th className="px-3 py-2 text-xs font-semibold text-slate-700">Organization</th><td className="px-3 py-2"><input className="input" value={profileForm.organization} onChange={(e) => setProfileForm((f) => ({ ...f, organization: e.target.value }))} maxLength={120} /></td></tr>
                        <tr><th className="px-3 py-2 text-xs font-semibold text-slate-700">Username</th><td className="px-3 py-2 text-slate-600">{user?.username || '—'} <span className="text-xs text-slate-400">(account ID)</span></td></tr>
                        <tr><th className="px-3 py-2 text-xs font-semibold text-slate-700">Email</th><td className="px-3 py-2 text-slate-600">{user?.email || '—'} <span className="text-xs text-slate-400">(verified sign-in address)</span></td></tr>
                        <tr><th className="px-3 py-2 text-xs font-semibold text-slate-700">Role</th><td className="px-3 py-2 capitalize text-slate-600">{user?.role || 'examiner'}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-slate-500">Signed in as {user?.name || user?.username || 'examiner'}. Passwords are never displayed; leave password fields empty to keep your current password.</p>
                  <div className="grid gap-2 sm:grid-cols-2"><input className="input" type="password" autoComplete="current-password" placeholder="Current password (to change password)" value={profileForm.currentPassword} onChange={(e) => setProfileForm((f) => ({ ...f, currentPassword: e.target.value }))} /><input className="input" type="password" autoComplete="new-password" minLength={8} placeholder="New password (8+ characters)" value={profileForm.newPassword} onChange={(e) => setProfileForm((f) => ({ ...f, newPassword: e.target.value }))} /></div>
                  <div className="flex gap-2"><button className="btn-primary" disabled={savingProfile}>{savingProfile ? 'Saving...' : 'Save profile'}</button><button type="button" className="btn-outline" onClick={() => { setEditingProfile(false); setProfileForm((f) => ({ ...f, currentPassword: '', newPassword: '' })); }}>Cancel</button></div>
                </form>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </AdminPageGuard>
  );
}
