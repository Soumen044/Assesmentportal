'use client';

import { useMemo, useState } from 'react';

function formatTime(timestamp) {
  if (!timestamp) {
    return '-';
  }
  return new Date(timestamp).toLocaleTimeString();
}

function formatViolationSummary(summary = {}) {
  const entries = Object.entries(summary);
  if (!entries.length) {
    return 'None';
  }
  return entries.map(([type, count]) => `${type} (${count})`).join(', ');
}

export default function LiveStudentList({ data, emptyMessage = 'No students yet.' }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const allEntries = useMemo(() => {
    return Object.entries(data || {}).sort(([, left], [, right]) => {
      const leftTime = Number(left?.joinedAt || left?.lastSeenAt || 0);
      const rightTime = Number(right?.joinedAt || right?.lastSeenAt || 0);
      return rightTime - leftTime;
    });
  }, [data]);

  const counts = useMemo(() => {
    let waiting = 0;
    let started = 0;
    let submitted = 0;
    allEntries.forEach(([, s]) => {
      const st = s?.status || 'waiting';
      if (st === 'waiting') waiting += 1;
      else if (st === 'submitted') submitted += 1;
      else started += 1;
    });
    return { total: allEntries.length, waiting, started, submitted };
  }, [allEntries]);

  const entries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter(([studentId, student]) => {
      const st = student?.status || 'waiting';
      if (statusFilter !== 'all' && st !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(student?.name || '').toLowerCase().includes(q)
        || String(studentId || '').toLowerCase().includes(q)
      );
    });
  }, [allEntries, search, statusFilter]);

  if (!allEntries.length) {
    return <p className="text-xs text-slate-500">{emptyMessage}</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-full px-2.5 py-1 font-medium transition ${statusFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            All ({counts.total})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('waiting')}
            className={`rounded-full px-2.5 py-1 font-medium transition ${statusFilter === 'waiting' ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'}`}
          >
            Waiting ({counts.waiting})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('started')}
            className={`rounded-full px-2.5 py-1 font-medium transition ${statusFilter === 'started' ? 'bg-orange-600 text-white' : 'bg-orange-50 text-orange-700 hover:bg-orange-100'}`}
          >
            In Progress ({counts.started})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('submitted')}
            className={`rounded-full px-2.5 py-1 font-medium transition ${statusFilter === 'submitted' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}
          >
            Submitted ({counts.submitted})
          </button>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search student name or ID..."
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-orange-400 sm:w-56"
        />
      </div>

      {!entries.length ? (
        <p className="text-xs text-slate-500">No matching students found.</p>
      ) : (
        <div className="compact-scroll pb-1">
          <div className="grid auto-cols-[minmax(238px,1fr)] grid-flow-col gap-2 xl:grid-flow-row xl:grid-cols-2 xl:auto-cols-auto">
        {entries.map(([studentId, student]) => (
          <div key={studentId} className="card fade-rise p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[clamp(0.82rem,1.7vw,0.95rem)] font-semibold text-slate-900">{student.name}</p>
              <p className="text-[11px] text-slate-500">ID: {studentId}</p>
            </div>
            <span className={student.status === 'waiting' ? 'badge-blue' : 'badge-orange'}>{student.status}</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="stat-card">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{student.status === 'waiting' ? 'Launch Ready' : 'Current Question'}</p>
              <p className="mt-1 text-[clamp(0.8rem,2vw,0.95rem)] font-semibold text-slate-900">{student.status === 'waiting' ? (student.launchReady ? 'Yes' : 'No') : ((student.currentQuestion ?? 0) + 1)}</p>
            </div>
            <div className="stat-card">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Score</p>
              <p className="mt-1 text-[clamp(0.8rem,2vw,0.95rem)] font-semibold text-slate-900">{student.score ?? 0}</p>
            </div>
            <div className="stat-card">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Answered</p>
              <p className="mt-1 text-[clamp(0.8rem,2vw,0.95rem)] font-semibold text-slate-900">{student.answeredCount ?? 0}</p>
            </div>
            <div className="stat-card">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Skipped</p>
              <p className="mt-1 text-[clamp(0.8rem,2vw,0.95rem)] font-semibold text-slate-900">{student.skippedCount ?? 0}</p>
            </div>
            <div className="stat-card">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Violations</p>
              <p className="mt-1 text-[clamp(0.8rem,2vw,0.95rem)] font-semibold text-slate-900">{(student.violations || []).length}</p>
            </div>
            <div className="stat-card">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Joined</p>
              <p className="mt-1 text-[clamp(0.8rem,2vw,0.95rem)] font-semibold text-slate-900">{formatTime(student.joinedAt)}</p>
            </div>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-xs">
            <div className="stat-card">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Last Seen</p>
              <p className="mt-1 text-[clamp(0.8rem,2vw,0.95rem)] font-semibold text-slate-900">{formatTime(student.lastSeenAt)}</p>
            </div>
            <div className="stat-card">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Resumes</p>
              <p className="mt-1 text-[clamp(0.8rem,2vw,0.95rem)] font-semibold text-slate-900">{student.resumeCount ?? 0}</p>
            </div>
          </div>
          <div className="mt-1.5 rounded-[16px] border border-[rgba(17,33,61,0.08)] bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Violation Types</p>
            <p className="mt-1 leading-4">{formatViolationSummary(student.violationSummary)}</p>
            {student.attemptedFullscreenExit && (
              <p className="mt-1 font-semibold text-orange-700">Attempted fullscreen exit detected</p>
            )}
          </div>
          </div>
        ))}
          </div>
        </div>
      )}
    </div>
  );
}
