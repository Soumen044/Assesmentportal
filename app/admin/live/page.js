'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onValue, ref } from 'firebase/database';
import AdminNav from '../../../components/AdminNav';
import AdminPageGuard from '../../../components/AdminPageGuard';
import LiveStudentList from '../../../components/LiveStudentList';
import api from '../../../lib/api';
import { rtdb } from '../../../lib/firebaseClient';

function formatViolationSummary(summary = {}) {
  const entries = Object.entries(summary);
  if (!entries.length) {
    return 'None';
  }
  return entries.map(([type, count]) => `${type} (${count})`).join(', ');
}

function formatDateTime(value) {
  if (!value) {
    return '-';
  }
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value));
}

export default function LivePage() {
  const router = useRouter();
  const [preferredSessionId, setPreferredSessionId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [sessions, setSessions] = useState([]);
  const [waitingRoster, setWaitingRoster] = useState([]);
  const [liveRoster, setLiveRoster] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [sessionMeta, setSessionMeta] = useState(null);
  const [message, setMessage] = useState('');
  const [launching, setLaunching] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [tab, setTab] = useState('rosters');
  const [rtdbLive, setRtdbLive] = useState({});
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    setPreferredSessionId(params.get('sessionId') || '');
  }, []);

  useEffect(() => {
    const loadSessions = async () => {
      try {
        const response = await api.get('/api/assessments');
        const activeSessions = (response.data.assessments || []).filter((assessment) => ['waiting_room', 'live'].includes(assessment.status));
        setSessions(activeSessions);
        if (preferredSessionId && activeSessions.some((assessment) => assessment.sessionId === preferredSessionId)) {
          setSessionId(preferredSessionId);
          return;
        }
        if (!sessionId && activeSessions[0]?.sessionId) {
          setSessionId(activeSessions[0].sessionId);
        }
      } catch (err) {
        setSessions([]);
      }
    };

    loadSessions();
    const intervalId = window.setInterval(loadSessions, 6000);
    return () => window.clearInterval(intervalId);
  }, [preferredSessionId, sessionId]);

  useEffect(() => {
    if (!sessionId) {
      setWaitingRoster([]);
      setLiveRoster([]);
      setLeaderboard([]);
      setSessionMeta(null);
      return undefined;
    }

    let active = true;
    const loadLiveSession = async () => {
      try {
        const response = await api.get(`/api/admin/live/${sessionId}`);
        if (!active) {
          return;
        }
        setWaitingRoster(response.data.waitingRoster || []);
        setLiveRoster(response.data.liveRoster || []);
        setLeaderboard(response.data.leaderboard || []);
        setSessionMeta(response.data.session || null);
        setMessage('');
      } catch (err) {
        if (active) {
          setMessage(err.response?.data?.error || 'Unable to load live session');
        }
      }
    };

    loadLiveSession();
    const intervalId = window.setInterval(loadLiveSession, 8000);

    const liveRef = ref(rtdb, `liveSessions/${sessionId}`);
    const unsubscribeRtdb = onValue(liveRef, (snapshot) => {
      if (!active) return;
      setRtdbLive(snapshot.exists() ? snapshot.val() || {} : {});
    });

    return () => {
      active = false;
      window.clearInterval(intervalId);
      unsubscribeRtdb();
    };
  }, [sessionId]);

  const mergedWaitingRoster = useMemo(() => waitingRoster.map((s) => ({
    ...s,
    ...(rtdbLive[s.studentId] || {}),
    studentId: s.studentId
  })).filter((s) => (s.status || 'waiting') === 'waiting'), [waitingRoster, rtdbLive]);

  const mergedLiveRoster = useMemo(() => liveRoster.map((s) => ({
    ...s,
    ...(rtdbLive[s.studentId] || {}),
    studentId: s.studentId
  })), [liveRoster, rtdbLive]);

  const selectedSession = sessions.find((item) => item.sessionId === sessionId);
  const joinCode = sessionMeta?.shortCode || selectedSession?.shortCode || sessionId;
  const joinUrl = typeof window !== 'undefined' && joinCode
    ? `${window.location.origin}/student?code=${encodeURIComponent(joinCode)}`
    : '';

  const handleCopyJoinLink = async () => {
    if (!joinUrl || !navigator.clipboard) return;
    await navigator.clipboard.writeText(joinUrl);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const activeStudentCount = liveRoster.length;
  const waitingStudentCount = waitingRoster.length;
  const joinedStudentCount = waitingStudentCount + activeStudentCount;
  const totalLiveScore = liveRoster.reduce((sum, student) => sum + Number(student.score || 0), 0);
  const highestScore = liveRoster.reduce((max, student) => Math.max(max, Number(student.score || 0)), 0);
  const sessionDate = useMemo(() => formatDateTime(sessionMeta?.createdAt || selectedSession?.createdAt), [selectedSession?.createdAt, sessionMeta?.createdAt]);

  const handleStopSession = async () => {
    if (!selectedSession) {
      return;
    }
    setStopping(true);
    setMessage('');
    try {
      await api.post(`/api/assessments/${selectedSession.sessionId}/stop`);
      setMessage('Session stopped. All active candidates were submitted and removed from the live exam flow.');
      setWaitingRoster([]);
      setLiveRoster([]);
      setLeaderboard([]);
      setSessionId('');
      const response = await api.get('/api/assessments');
      setSessions((response.data.assessments || []).filter((assessment) => ['waiting_room', 'live'].includes(assessment.status)));
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to stop session');
    } finally {
      setStopping(false);
    }
  };

  const handleLaunchSession = async () => {
    if (!selectedSession || selectedSession.status === 'live') {
      return;
    }
    setLaunching(true);
    setMessage('');
    try {
      const response = await api.post(`/api/assessments/${selectedSession.sessionId}/launch`);
      const nextAssessment = response.data.assessment || {};
      setSessionMeta((current) => ({ ...(current || {}), ...nextAssessment, status: 'live' }));
      setSessions((current) => current.map((assessment) => (
        assessment.sessionId === selectedSession.sessionId
          ? { ...assessment, ...nextAssessment, status: 'live' }
          : assessment
      )));
      setMessage('Session launched. Waiting candidates can now enter the live exam.');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to launch the live exam');
    } finally {
      setLaunching(false);
    }
  };

  return (
    <AdminPageGuard>
      <main className="page-shell surface-grid">
        <div className="page-wrap">
          <AdminNav />
          {message && <div className="glass-banner mb-4 text-xs text-slate-700">{message}</div>}
          <section className="grid gap-3 xl:grid-cols-[0.84fr_1.16fr] fade-rise">
          <div className="compact-stack min-w-0">
            <div className="card-strong">
              <div className="badge-orange">Live Assessments</div>
              <h1 className="section-title mt-2">Active session monitor</h1>
              <p className="mt-2 text-compact text-slate-600">Pick a session and keep the waiting and live rosters visible without leaving this screen.</p>
            </div>

            <div className="card">
              <label className="label">Load by Session ID</label>
              <input className="input" value={sessionId} onChange={(event) => setSessionId(event.target.value)} placeholder="Enter or pick an active session ID" />
            </div>

              <div className="grid gap-2">
              {sessions.map((session) => (
                <button
                  key={session.sessionId}
                  className={`card w-full text-left transition ${session.sessionId === sessionId ? 'ring-2 ring-[rgba(29,114,255,0.22)]' : 'hover:-translate-y-1'}`}
                  onClick={() => {
                    setSessionId(session.sessionId);
                    router.replace(`/admin/live?sessionId=${encodeURIComponent(session.sessionId)}`, { scroll: false });
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{session.name}</p>
                      <p className="mt-1 text-xs text-slate-500">Session ID: {session.sessionId}</p>
                    </div>
                    <span className="badge-blue">{session.studentCount || 0} joined</span>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-4">
                    <div className="stat-card">
                      <p className="section-kicker">Questions</p>
                      <p className="mt-2 text-sm font-semibold">{session.questionCount || 0}</p>
                    </div>
                    <div className="stat-card">
                      <p className="section-kicker">Date</p>
                      <p className="mt-2 text-xs font-semibold">{formatDateTime(session.createdAt)}</p>
                    </div>
                    <div className="stat-card">
                      <p className="section-kicker">Status</p>
                      <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em]">{session.status}</p>
                    </div>
                    <div className="stat-card">
                      <p className="section-kicker">Password</p>
                      <p className="mt-2 break-all text-xs font-semibold tracking-[0.1em]">{session.password}</p>
                    </div>
                  </div>
                </button>
              ))}
              {!sessions.length && <div className="table-shell p-3 text-sm text-slate-500">No active sessions found.</div>}
            </div>
          </div>

          <div className="compact-stack min-w-0">
            <div className="card-strong">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="section-kicker">Selected Session</p>
                  <h2 className="section-title mt-1">{selectedSession ? selectedSession.name : 'Waiting for a session selection'}</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="badge-blue">{waitingStudentCount} waiting</span>
                  <span className="badge-orange">{activeStudentCount} live</span>
                </div>
              </div>
              {selectedSession && (
                <>
                  <div className="mt-4 grid gap-3 md:grid-cols-6">
                    <div className="stat-card">
                      <p className="section-kicker">Session ID</p>
                      <p className="mt-2 text-sm font-semibold">{selectedSession.sessionId}</p>
                    </div>
                    <div className="stat-card">
                      <p className="section-kicker">Password</p>
                      <p className="mt-2 break-all text-xs font-semibold tracking-[0.1em]">{selectedSession.password}</p>
                    </div>
                    <div className="stat-card">
                      <p className="section-kicker">Status</p>
                      <p className="mt-2 text-sm font-semibold">{sessionMeta?.status || selectedSession.status}</p>
                    </div>
                    <div className="stat-card">
                      <p className="section-kicker">Questions</p>
                      <p className="mt-2 text-sm font-semibold">{selectedSession.questionCount || 0}</p>
                    </div>
                    <div className="stat-card">
                      <p className="section-kicker">Session Date</p>
                      <p className="mt-2 text-xs font-semibold">{sessionDate}</p>
                    </div>
                    <div className="stat-card">
                      <p className="section-kicker">Joined</p>
                      <p className="mt-2 text-sm font-semibold">{joinedStudentCount}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[rgba(29,114,255,0.14)] bg-white/80 p-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {joinUrl && (
                        <img
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=84x84&data=${encodeURIComponent(joinUrl)}`}
                          alt="Join QR"
                          className="h-20 w-20 rounded-xl border border-slate-200 bg-white p-1"
                        />
                      )}
                      <div className="space-y-1">
                        <p className="section-kicker">Instant Student Join</p>
                        <p className="text-sm font-bold tracking-[0.12em] text-blue-700">
                          Code: {joinCode}
                        </p>
                        <p className="text-xs text-slate-600">
                          Password: <span className="font-semibold text-slate-900">{selectedSession.password}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button className="btn-outline" onClick={handleCopyJoinLink}>
                        {copiedLink ? 'Copied Link!' : 'Copy Join Link'}
                      </button>
                      {(sessionMeta?.status || selectedSession.status) === 'waiting_room' && (
                        <button className="btn-primary" onClick={handleLaunchSession} disabled={launching}>
                          {launching ? 'Launching...' : 'Make Assessment Live'}
                        </button>
                      )}
                      <button className="btn-accent" onClick={handleStopSession} disabled={stopping}>
                        {stopping ? 'Stopping...' : 'Stop Session'}
                      </button>
                    </div>
                  </div>
                  {(sessionMeta?.status || selectedSession.status) === 'waiting_room' && (
                    <div className="mt-3 rounded-[16px] border border-[rgba(255,138,42,0.16)] bg-[rgba(255,138,42,0.08)] px-3 py-2 text-xs text-slate-700">
                      Review waiting-room participants below, then make the assessment live from this panel.
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="card">
              <div className="panel-tabs">
                {[
                  ['overview', 'Overview'],
                  ['rosters', 'Rosters'],
                  ['matrix', `Live Matrix (${mergedLiveRoster.length})`],
                  ['leaderboard', `Leaderboard (${leaderboard.length})`]
                ].map(([key, label]) => (
                  <button key={key} className={`tab-chip ${tab === key ? 'tab-chip-active' : ''}`} onClick={() => setTab(key)}>
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'overview' && (
                <div className="mt-4 grid gap-3 md:grid-cols-4">
                  <div className="stat-card">
                    <p className="section-kicker">Waiting Room</p>
                    <p className="mt-2 text-lg font-semibold">{waitingStudentCount}</p>
                  </div>
                  <div className="stat-card">
                    <p className="section-kicker">Live Candidates</p>
                    <p className="mt-2 text-lg font-semibold">{activeStudentCount}</p>
                  </div>
                  <div className="stat-card">
                    <p className="section-kicker">Total Live Score</p>
                    <p className="mt-2 text-lg font-semibold">{totalLiveScore}</p>
                  </div>
                  <div className="stat-card">
                    <p className="section-kicker">Top Score</p>
                    <p className="mt-2 text-lg font-semibold">{highestScore}</p>
                  </div>
                </div>
              )}

              {tab === 'matrix' && (
              <div className="mt-4">
                <div className="table-shell compact-scroll">
                  <table className="min-w-full text-xs">
                    <thead>
                      <tr className="border-b border-[rgba(17,33,61,0.08)] text-left text-slate-500">
                        <th className="px-3 py-2 font-medium">Candidate</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 font-medium">Current Q</th>
                        <th className="px-3 py-2 font-medium">Answered</th>
                        <th className="px-3 py-2 font-medium">Violations</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mergedLiveRoster.map((student) => {
                        const ansCount = Object.keys(student.answers || {}).length;
                        const vCount = (student.violations || []).length;
                        return (
                          <tr key={student.studentId} className="border-b border-[rgba(17,33,61,0.06)]">
                            <td className="px-3 py-2 font-semibold text-slate-900">{student.name}</td>
                            <td className="px-3 py-2">
                              <span className={student.status === 'started' ? 'badge-blue' : 'badge-slate'}>
                                {student.status}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-semibold">Q{(student.currentQuestion ?? 0) + 1}</td>
                            <td className="px-3 py-2">{ansCount} / {selectedSession?.questionCount || '-'}</td>
                            <td className="px-3 py-2">
                              <span className={vCount > 0 ? 'badge-orange' : 'badge-slate'}>{vCount}</span>
                            </td>
                          </tr>
                        );
                      })}
                      {!mergedLiveRoster.length && (
                        <tr>
                          <td colSpan={5} className="px-3 py-4 text-slate-500">No live candidates in progress.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'rosters' && (
                <div className="mt-4 compact-stack">
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <p className="section-kicker">Waiting Room Roster</p>
                      <span className="badge-blue">{waitingRoster.length} waiting</span>
                    </div>
                    <LiveStudentList
                      data={Object.fromEntries(waitingRoster.map((student) => [student.studentId, student]))}
                      emptyMessage="No waiting candidates yet."
                    />
                  </div>
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <p className="section-kicker">Live Exam Roster</p>
                      <span className="badge-orange">{liveRoster.length} active</span>
                    </div>
                    <LiveStudentList
                      data={Object.fromEntries(liveRoster.map((student) => [student.studentId, student]))}
                      emptyMessage="No live candidates yet."
                    />
                  </div>
                </div>
              )}

              {tab === 'leaderboard' && (
                <div className="mt-4 table-shell compact-scroll">
                  <table className="min-w-[960px] text-[11px]">
                    <thead>
                      <tr className="border-b border-[rgba(17,33,61,0.08)] text-left text-slate-500">
                        <th className="px-3 py-2 font-medium">Rank</th>
                        <th className="px-3 py-2 font-medium">Name</th>
                        <th className="px-3 py-2 font-medium">Phone</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 font-medium">Score</th>
                        <th className="px-3 py-2 font-medium">Correct</th>
                        <th className="px-3 py-2 font-medium">Accuracy</th>
                        <th className="px-3 py-2 font-medium">Violations</th>
                        <th className="px-3 py-2 font-medium">Violation Types</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaderboard.map((student) => (
                        <tr key={student.studentId} className="border-b border-[rgba(17,33,61,0.06)] align-top text-slate-700">
                          <td className="px-3 py-2 font-semibold text-slate-900">{student.rank}</td>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-slate-900">{student.name}</div>
                            {student.attemptedFullscreenExit && <div className="mt-1 text-[11px] font-semibold text-orange-700">Attempted fullscreen exit</div>}
                          </td>
                          <td className="px-3 py-2">{student.phone || '-'}</td>
                          <td className="px-3 py-2">{student.status}</td>
                          <td className="px-3 py-2 font-semibold text-slate-900">{student.score}</td>
                          <td className="px-3 py-2">{student.correctCount}/{student.totalQuestions}</td>
                          <td className="px-3 py-2">{student.accuracy}%</td>
                          <td className="px-3 py-2">{student.violationCount}</td>
                          <td className="px-3 py-2">{formatViolationSummary(student.violationSummary)}</td>
                        </tr>
                      ))}
                      {!leaderboard.length && (
                        <tr>
                          <td className="px-3 py-4 text-slate-500" colSpan={9}>No ranked students yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
          </section>
        </div>
      </main>
    </AdminPageGuard>
  );
}
