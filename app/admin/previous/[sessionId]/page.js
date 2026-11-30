'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import AdminNav from '../../../../components/AdminNav';
import AdminPageGuard from '../../../../components/AdminPageGuard';
import MathText from '../../../../components/MathText';
import api from '../../../../lib/api';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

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

function formatViolationSummary(summary = {}) {
  const entries = Object.entries(summary);
  if (!entries.length) {
    return 'None';
  }
  return entries.map(([type, count]) => `${type} (${count})`).join(', ');
}

function formatAnswerCell(answerRecord) {
  if (!answerRecord) {
    return 'SKIPPED';
  }
  if (typeof answerRecord === 'object') {
    if (answerRecord.skipped) {
      return answerRecord.timedOut ? 'SKIPPED (T)' : 'SKIPPED';
    }
    return answerRecord.selectedOption || 'SKIPPED';
  }
  return String(answerRecord || 'SKIPPED');
}

export default function PreviousAssessmentDetailPage() {
  const router = useRouter();
  const params = useParams();
  const sessionId = Array.isArray(params?.sessionId) ? params.sessionId[0] : params?.sessionId;

  const [assessment, setAssessment] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [students, setStudents] = useState([]);
  const [itemAnalysis, setItemAnalysis] = useState([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('summary');
  const [downloadingId, setDownloadingId] = useState('');
  const [downloadingPdfId, setDownloadingPdfId] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!sessionId) {
      return;
    }

    const loadOverview = async () => {
      setLoading(true);
      try {
        const response = await api.get(`/api/admin/session/${sessionId}/overview`);
        setAssessment(response.data.assessment || null);
        setQuestions(response.data.questions || []);
        setStudents(response.data.students || []);
        setItemAnalysis(response.data.itemAnalysis || []);
      } catch (err) {
        setMessage(err.response?.data?.error || 'Unable to load assessment overview.');
      } finally {
        setLoading(false);
      }
    };

    loadOverview();
  }, [sessionId]);

  const topScore = useMemo(
    () => students.reduce((max, student) => Math.max(max, Number(student.score || 0)), 0),
    [students]
  );
  const totalViolations = useMemo(
    () => students.reduce((sum, student) => sum + Number(student.violationCount || 0), 0),
    [students]
  );
  const topStudents = useMemo(() => students.slice(0, 8), [students]);
  const violationChartHeight = useMemo(() => Math.max(280, students.length * 34), [students.length]);
  const violationChart = useMemo(() => ({
    labels: students.map((student) => student.name || student.studentId),
    datasets: [
      {
        label: 'Violations',
        data: students.map((student) => student.violationCount || 0),
        backgroundColor: '#ff8a2a',
        borderRadius: 8
      }
    ]
  }), [students]);

  const handleExport = async () => {
    if (!sessionId) {
      return;
    }
    setDownloadingId(sessionId);
    try {
      const response = await api.get(`/api/admin/export/${sessionId}`, {
        responseType: 'blob'
      });
      const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${sessionId}-results.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Export failed.');
    } finally {
      setDownloadingId('');
    }
  };

  const handleDownloadCertificate = async (studentId, studentName) => {
    try {
      const response = await api.get(`/api/admin/certificate/${sessionId}/${studentId}`, {
        responseType: 'blob'
      });
      const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${studentName || studentId}-certificate.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Certificate download failed.');
    }
  };

  const handleExportPdf = async () => {
    if (!sessionId) {
      return;
    }
    setDownloadingPdfId(sessionId);
    try {
      const response = await api.get(`/api/admin/export-pdf/${sessionId}`, {
        responseType: 'blob'
      });
      const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${sessionId}-results.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setMessage(err.response?.data?.error || 'PDF export failed.');
    } finally {
      setDownloadingPdfId('');
    }
  };

  const handleDelete = async () => {
    if (!sessionId || !assessment) {
      return;
    }

    const password = window.prompt('Enter the creator admin password to delete this session.');
    if (!password) {
      return;
    }

    setDeleting(true);
    try {
      await api.delete(`/api/assessments/${sessionId}`, {
        data: { password }
      });
      router.push('/admin/previous');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to delete session.');
      setDeleting(false);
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
                  <div className="badge-blue">Assessment Detail</div>
                  <h1 className="section-title mt-2">{assessment?.name || 'Loading assessment...'}</h1>
                  {assessment && <p className="mt-1 text-compact text-slate-600">{assessment.sessionId}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-outline" onClick={() => router.push('/admin/previous')}>Back</button>
                  <button className="btn-primary" onClick={handleExport} disabled={downloadingId === sessionId || loading}>
                    {downloadingId === sessionId ? 'Exporting...' : 'Export CSV'}
                  </button>
                  <button className="btn-outline" onClick={handleExportPdf} disabled={downloadingPdfId === sessionId || loading}>
                    {downloadingPdfId === sessionId ? 'Exporting...' : 'Export PDF'}
                  </button>
                  <button className="btn-accent" onClick={handleDelete} disabled={deleting || loading}>
                    {deleting ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="panel-tabs">
                {[
                  ['summary', 'Summary'],
                  ['analysis', `Item Analysis (${itemAnalysis.length})`],
                  ['questions', `Questions (${questions.length})`],
                  ['results', `Results (${students.length})`]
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

              {loading && <div className="mt-3 table-shell p-3 text-xs text-slate-500">Loading assessment view...</div>}

              {!loading && assessment && (
                <>
                  <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-5">
                    <button className="stat-card text-left" onClick={() => setTab('summary')}>
                      <p className="section-kicker">Date</p>
                      <p className="mt-1 text-compact font-semibold text-slate-900">{formatDateTime(assessment.createdAt)}</p>
                    </button>
                    <button className="stat-card text-left" onClick={() => setTab('questions')}>
                      <p className="section-kicker">Questions</p>
                      <p className="mt-1 text-base font-semibold text-slate-900">{questions.length}</p>
                    </button>
                    <button className="stat-card text-left" onClick={() => setTab('results')}>
                      <p className="section-kicker">Results</p>
                      <p className="mt-1 text-base font-semibold text-slate-900">{students.length}</p>
                    </button>
                    <button className="stat-card text-left" onClick={() => setTab('results')}>
                      <p className="section-kicker">Top Score</p>
                      <p className="mt-1 text-base font-semibold text-slate-900">{topScore}</p>
                    </button>
                    <button className="stat-card text-left" onClick={() => setTab('summary')}>
                      <p className="section-kicker">Violations</p>
                      <p className="mt-1 text-base font-semibold text-slate-900">{totalViolations}</p>
                    </button>
                  </div>

                  {tab === 'summary' && (
                  <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1fr]">
                    <div className="table-shell p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900">Violation chart</p>
                        <span className="badge-slate">{students.length} students</span>
                      </div>
                      <div className="mt-3 compact-scroll">
                        {students.length ? (
                          <div style={{ minWidth: '100%', height: `${violationChartHeight}px` }}>
                            <Bar
                              data={violationChart}
                              options={{
                                indexAxis: 'y',
                                maintainAspectRatio: false,
                                responsive: true,
                                plugins: { legend: { display: false } },
                                scales: {
                                  x: { ticks: { precision: 0 } },
                                  y: { ticks: { autoSkip: false } }
                                }
                              }}
                            />
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">No result data yet.</p>
                        )}
                      </div>
                    </div>

                    <div className="table-shell p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-slate-900">Top results</p>
                        <button className="btn-outline" onClick={() => setTab('results')}>Open Results</button>
                      </div>
                      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                        {topStudents.map((student) => (
                          <div key={student.studentId} className="min-w-[180px] rounded-[16px] border border-[rgba(17,33,61,0.08)] bg-white p-3">
                            <p className="truncate font-semibold text-slate-900">{student.name}</p>
                            <p className="mt-1 text-compact text-slate-500">{student.phone || '-'}</p>
                            <div className="mt-2 grid grid-cols-2 gap-2">
                              <div className="stat-card">
                                <p className="section-kicker">Score</p>
                                <p className="mt-1 text-sm font-semibold text-slate-900">{student.score || 0}</p>
                              </div>
                              <div className="stat-card">
                                <p className="section-kicker">Accuracy</p>
                                <p className="mt-1 text-sm font-semibold text-slate-900">{student.accuracy || 0}%</p>
                              </div>
                            </div>
                          </div>
                        ))}
                        {!topStudents.length && <p className="text-xs text-slate-500">No results.</p>}
                      </div>
                    </div>
                  </div>
                )}

                  {tab === 'analysis' && (
                    <div className="mt-3 space-y-2">
                      {itemAnalysis.map((item) => (
                        <div key={item.questionId} className="table-shell p-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-slate-900">
                                Q{item.index}. <MathText text={item.question} />
                              </p>
                              <p className="mt-1 text-[11px] text-slate-500">
                                Correct: <span className="font-semibold text-blue-700">{item.correctAnswer}</span> • Accuracy: <span className="font-semibold text-slate-900">{item.accuracy}%</span> ({item.correctCount}/{item.attempts}) • Skipped: {item.skippedCount}
                              </p>
                            </div>
                            <span className={item.difficulty === 'Easy' ? 'badge-blue' : item.difficulty === 'Medium' ? 'badge-slate' : 'badge-orange'}>
                              {item.difficulty}
                            </span>
                          </div>
                          <div className="mt-2 grid grid-cols-4 gap-1.5 text-[11px]">
                            {['A', 'B', 'C', 'D'].map((opt) => (
                              <div key={opt} className={`rounded-lg border px-2 py-1 ${opt === item.correctAnswer ? 'border-blue-300 bg-blue-50/70 font-semibold text-blue-900' : 'border-slate-200 bg-white/70 text-slate-600'}`}>
                                {opt}: {item.optionDistribution?.[opt] ?? 0}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                      {!itemAnalysis.length && <div className="table-shell p-3 text-xs text-slate-500">No item analysis available.</div>}
                    </div>
                  )}

                  {tab === 'questions' && (
                  <div className="mt-3">
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {questions.map((question, index) => (
                        <div key={question.id} className="min-w-[320px] max-w-[320px] table-shell p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-slate-900">Q{index + 1}</p>
                            <span className="badge-slate">{question.customTime ? `${question.customTime}s` : 'Default time'}</span>
                          </div>
                          <div className="mt-2 text-sm text-slate-800">
                            <MathText text={question.question} />
                          </div>
                          <div className="mt-3 grid gap-2">
                            {Object.entries(question.options || {}).map(([key, value]) => (
                              <div
                                key={key}
                                className={`rounded-xl px-2.5 py-2 text-xs ${
                                  question.answer === key
                                    ? 'bg-[rgba(29,114,255,0.1)] text-blue-900'
                                    : 'bg-slate-50 text-slate-600'
                                }`}
                              >
                                <span className="font-semibold">{key}.</span>{' '}
                                <MathText text={value} />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                      {!questions.length && <p className="text-xs text-slate-500">No questions.</p>}
                    </div>
                  </div>
                )}

                  {tab === 'results' && (
                  <div className="mt-3">
                    <div className="table-shell max-h-[70vh] overflow-auto">
                      <table className="min-w-max text-[11px]">
                        <thead>
                          <tr className="border-b border-[rgba(17,33,61,0.08)] text-left text-slate-500">
                            <th className="px-2.5 py-2 font-medium">Rank</th>
                            <th className="px-2.5 py-2 font-medium">Name</th>
                            <th className="px-2.5 py-2 font-medium">Phone</th>
                            <th className="px-2.5 py-2 font-medium">Status</th>
                            <th className="px-2.5 py-2 font-medium">Score</th>
                            <th className="px-2.5 py-2 font-medium">Correct</th>
                            <th className="px-2.5 py-2 font-medium">Accuracy</th>
                            <th className="px-2.5 py-2 font-medium">Violations</th>
                            <th className="px-2.5 py-2 font-medium">Violation Types</th>
                            {questions.map((question, index) => (
                              <th key={question.id} className="px-2.5 py-2 font-medium">{`Q${index + 1}`}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {students.map((student) => (
                            <tr key={student.studentId} className="border-b border-[rgba(17,33,61,0.06)] align-top text-slate-700">
                              <td className="px-2.5 py-2 font-semibold text-slate-900">{student.rank || '-'}</td>
                              <td className="px-2.5 py-2 whitespace-nowrap font-semibold text-slate-900">{student.name}</td>
                              <td className="px-2.5 py-2 whitespace-nowrap">{student.phone || '-'}</td>
                              <td className="px-2.5 py-2 whitespace-nowrap">{student.status || '-'}</td>
                              <td className="px-2.5 py-2 whitespace-nowrap font-semibold text-slate-900">{student.score || 0}</td>
                              <td className="px-2.5 py-2 whitespace-nowrap">{student.correctCount || 0}/{student.totalQuestions || 0}</td>
                              <td className="px-2.5 py-2 whitespace-nowrap">{student.accuracy || 0}%</td>
                              <td className="px-2.5 py-2 whitespace-nowrap">{student.violationCount || 0}</td>
                              <td className="px-2.5 py-2 whitespace-nowrap">{formatViolationSummary(student.violationSummary)}</td>
                              {questions.map((question) => (
                                <td key={question.id} className="px-2.5 py-2 whitespace-nowrap">
                                  {formatAnswerCell(student.answers?.[question.id])}
                                </td>
                              ))}
                            </tr>
                          ))}
                          {!students.length && (
                            <tr>
                              <td className="px-3 py-4 text-xs text-slate-500" colSpan={9 + questions.length}>No results.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                </>
              )}
            </div>
          </section>
        </div>
      </main>
    </AdminPageGuard>
  );
}
