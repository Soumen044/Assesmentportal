'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import AdminNav from '../../../../../components/AdminNav';
import AdminPageGuard from '../../../../../components/AdminPageGuard';
import api from '../../../../../lib/api';

const ALL_COLUMNS = [
  { key: 'rank', label: 'Rank' },
  { key: 'name', label: 'Name' },
  { key: 'phone', label: 'Phone' },
  { key: 'status', label: 'Status' },
  { key: 'score', label: 'Score' },
  { key: 'correct', label: 'Correct' },
  { key: 'accuracy', label: 'Accuracy' },
  { key: 'violations', label: 'Violations' },
  { key: 'violationTypes', label: 'Violation Types' }
];

async function parseBlobError(err, fallback) {
  try {
    const data = err?.response?.data;
    if (data instanceof Blob) {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.error) return parsed.error;
    }
    return err?.response?.data?.error || fallback;
  } catch {
    return fallback;
  }
}

export default function PdfReportStudioPage() {
  const router = useRouter();
  const params = useParams();
  const sessionId = Array.isArray(params?.sessionId) ? params.sessionId[0] : params?.sessionId;

  const [assessment, setAssessment] = useState(null);
  const [students, setStudents] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  // Customization state
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [orientation, setOrientation] = useState('landscape');
  const [includeHeader, setIncludeHeader] = useState(true);
  const [includeSummaryStats, setIncludeSummaryStats] = useState(true);
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [includeAssessmentDate, setIncludeAssessmentDate] = useState(true);
  const [includeQuestionAnalysis, setIncludeQuestionAnalysis] = useState(true);
  const [selectedColumns, setSelectedColumns] = useState(ALL_COLUMNS.map((c) => c.key));
  const [excludedStudentIds, setExcludedStudentIds] = useState([]);
  const [customRows, setCustomRows] = useState([]);
  const [newRow, setNewRow] = useState({
    rank: '',
    name: '',
    phone: '',
    status: 'manual',
    score: '',
    correct: '',
    accuracy: '',
    violations: '0',
    violationTypes: 'None'
  });

  // PDF Preview state
  const [previewMode, setPreviewMode] = useState('screen'); // 'screen' | 'pdf'
  const [pdfUrl, setPdfUrl] = useState('');
  const [generatingPdf, setGeneratingPdf] = useState(false);

  useEffect(() => {
    if (!sessionId) return;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/admin/session/${sessionId}/overview`);
        setAssessment(res.data.assessment || null);
        setStudents(res.data.students || []);
        setQuestions(res.data.questions || []);
        setTitle(res.data.assessment?.name || 'Assessment Results');
      } catch (err) {
        setMessage(err.response?.data?.error || 'Unable to load session data.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [sessionId]);

  useEffect(() => {
    return () => {
      if (pdfUrl) window.URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const visibleStudents = useMemo(
    () => students.filter((s) => !excludedStudentIds.includes(s.studentId)),
    [students, excludedStudentIds]
  );

  const avgAccuracy = useMemo(() => {
    if (!visibleStudents.length) return 0;
    return Math.round(visibleStudents.reduce((sum, s) => sum + Number(s.accuracy || 0), 0) / visibleStudents.length);
  }, [visibleStudents]);

  const topScore = useMemo(
    () => visibleStudents.reduce((max, s) => Math.max(max, Number(s.score || 0)), 0),
    [visibleStudents]
  );

  const toggleColumn = (key) => {
    setSelectedColumns((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((k) => k !== key) : prev) : [...prev, key]
    );
  };

  const toggleExcludeStudent = (studentId) => {
    setExcludedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleAddCustomRow = () => {
    if (!newRow.name.trim()) {
      setMessage('Enter a name for the custom row.');
      return;
    }
    setCustomRows((prev) => [...prev, { ...newRow, id: `custom-${Date.now()}` }]);
    setNewRow({
      rank: '',
      name: '',
      phone: '',
      status: 'manual',
      score: '',
      correct: '',
      accuracy: '',
      violations: '0',
      violationTypes: 'None'
    });
    setMessage('');
  };

  const buildPayload = (isPreview) => ({
    title: title.trim() || assessment?.name || 'Assessment Results',
    subtitle: subtitle.trim(),
    orientation,
    includeHeader,
    includeSummaryStats,
    includePageNumbers,
    includeAssessmentDate,
    includeQuestionAnalysis,
    columns: selectedColumns,
    excludedStudentIds,
    customRows,
    preview: isPreview
  });

  const handleGeneratePdfPreview = async () => {
    if (!sessionId) return;
    setGeneratingPdf(true);
    setMessage('');
    try {
      const res = await api.post(`/api/admin/export-pdf/${sessionId}`, buildPayload(true), {
        responseType: 'blob'
      });
      if (pdfUrl) window.URL.revokeObjectURL(pdfUrl);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      setPdfUrl(url);
      setPreviewMode('pdf');
    } catch (err) {
      setMessage(await parseBlobError(err, 'Failed to generate PDF preview.'));
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!sessionId) return;
    setGeneratingPdf(true);
    setMessage('');
    try {
      const res = await api.post(`/api/admin/export-pdf/${sessionId}`, buildPayload(false), {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${sessionId}-custom-report.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setMessage(await parseBlobError(err, 'Failed to download PDF.'));
    } finally {
      setGeneratingPdf(false);
    }
  };

  const getCellValue = (student, key) => {
    switch (key) {
      case 'rank': return student.rank ?? '-';
      case 'name': return student.name ?? '-';
      case 'phone': return student.phone ?? '-';
      case 'status': return student.status ?? '-';
      case 'score': return student.score ?? 0;
      case 'correct': return `${student.correctCount ?? 0}/${student.totalQuestions ?? 0}`;
      case 'accuracy': return `${student.accuracy ?? 0}%`;
      case 'violations': return student.violationCount ?? 0;
      case 'violationTypes': {
        const entries = Object.entries(student.violationSummary || {});
        return entries.length ? entries.map(([k, v]) => `${k} (${v})`).join(', ') : 'None';
      }
      default: return '-';
    }
  };

  return (
    <AdminPageGuard>
      <main className="page-shell surface-grid">
        <div className="page-wrap">
          <AdminNav />
          {message && <div className="glass-banner mb-3 text-xs text-rose-700">{message}</div>}

          <section className="compact-stack fade-rise">
            <div className="card-strong">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="badge-blue">PDF Report Studio</div>
                  <h1 className="section-title mt-2">Customize & Preview PDF Report</h1>
                  <p className="mt-1 text-compact text-slate-600">
                    {assessment ? `${assessment.name} (${assessment.sessionId})` : 'Loading assessment...'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-outline" onClick={() => router.push(`/admin/previous/${sessionId}`)}>
                    Back to Results
                  </button>
                  <button className="btn-outline" onClick={handleGeneratePdfPreview} disabled={generatingPdf || loading}>
                    {generatingPdf ? 'Generating...' : 'Full PDF Preview'}
                  </button>
                  <button className="btn-primary" onClick={handleDownloadPdf} disabled={generatingPdf || loading}>
                    {generatingPdf ? 'Exporting...' : 'Download Custom PDF'}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
              {/* Left Sidebar: Customization Controls */}
              <div className="card space-y-4">
                <div>
                  <p className="section-kicker">Report Details</p>
                  <div className="mt-2 space-y-2">
                    <div>
                      <label className="label">Report Title</label>
                      <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
                    </div>
                    <div>
                      <label className="label">Subtitle / Note (Optional)</label>
                      <input
                        className="input"
                        placeholder="e.g. Final Batch Evaluation"
                        value={subtitle}
                        onChange={(e) => setSubtitle(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label">Page Orientation</label>
                      <select className="input" value={orientation} onChange={(e) => setOrientation(e.target.value)}>
                        <option value="landscape">Landscape (Recommended)</option>
                        <option value="portrait">Portrait</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <p className="section-kicker">Layout Options</p>
                  <div className="mt-2 space-y-2 text-xs text-slate-700">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={includeHeader} onChange={(e) => setIncludeHeader(e.target.checked)} />
                      <span>Include NSIC TSC Howrah Header & Logo</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={includeSummaryStats} onChange={(e) => setIncludeSummaryStats(e.target.checked)} />
                      <span>Include Summary Stats Bar</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={includePageNumbers} onChange={(e) => setIncludePageNumbers(e.target.checked)} />
                      <span>Include Page Numbers</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={includeAssessmentDate} onChange={(e) => setIncludeAssessmentDate(e.target.checked)} />
                      <span>Include Assessment Date</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={includeQuestionAnalysis} onChange={(e) => setIncludeQuestionAnalysis(e.target.checked)} />
                      <span>Include Question by Question Analysis</span>
                    </label>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <p className="section-kicker">Columns ({selectedColumns.length}/{ALL_COLUMNS.length})</p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs text-slate-700">
                    {ALL_COLUMNS.map((col) => (
                      <label key={col.key} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                        <input
                          type="checkbox"
                          checked={selectedColumns.includes(col.key)}
                          onChange={() => toggleColumn(col.key)}
                        />
                        <span className="truncate">{col.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <p className="section-kicker">Add Custom Row</p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <input className="input text-xs" placeholder="Rank" value={newRow.rank} onChange={(e) => setNewRow({ ...newRow, rank: e.target.value })} />
                    <input className="input text-xs" placeholder="Name *" value={newRow.name} onChange={(e) => setNewRow({ ...newRow, name: e.target.value })} />
                    <input className="input text-xs" placeholder="Phone" value={newRow.phone} onChange={(e) => setNewRow({ ...newRow, phone: e.target.value })} />
                    <input className="input text-xs" placeholder="Score" value={newRow.score} onChange={(e) => setNewRow({ ...newRow, score: e.target.value })} />
                    <input className="input text-xs" placeholder="Correct (e.g. 8/10)" value={newRow.correct} onChange={(e) => setNewRow({ ...newRow, correct: e.target.value })} />
                    <input className="input text-xs" placeholder="Accuracy (e.g. 80%)" value={newRow.accuracy} onChange={(e) => setNewRow({ ...newRow, accuracy: e.target.value })} />
                  </div>
                  <button className="btn-outline mt-2 w-full text-xs" onClick={handleAddCustomRow}>
                    + Add Row to Report
                  </button>
                </div>
              </div>

              {/* Right Pane: On-Screen Preview & Full PDF Preview */}
              <div className="card flex flex-col">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div className="flex gap-2">
                    <button
                      className={`tab-chip ${previewMode === 'screen' ? 'tab-chip-active' : ''}`}
                      onClick={() => setPreviewMode('screen')}
                    >
                      On-Screen Preview
                    </button>
                    <button
                      className={`tab-chip ${previewMode === 'pdf' ? 'tab-chip-active' : ''}`}
                      onClick={handleGeneratePdfPreview}
                    >
                      {generatingPdf ? 'Rendering PDF...' : 'PDF Document Preview'}
                    </button>
                  </div>
                  {excludedStudentIds.length > 0 && (
                    <button
                      className="text-xs font-medium text-blue-600 hover:underline"
                      onClick={() => setExcludedStudentIds([])}
                    >
                      Restore {excludedStudentIds.length} removed row(s)
                    </button>
                  )}
                </div>

                {previewMode === 'pdf' && pdfUrl ? (
                  <iframe src={pdfUrl} title="Custom PDF Preview" className="h-[72vh] w-full rounded-xl border border-slate-200" />
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-inner">
                    {includeHeader && (
                      <div className="mb-4 flex items-center gap-3 border-b border-slate-200 pb-3">
                        <img src="/logo0300.png" alt="NSIC TSC Howrah" className="h-12 w-12 rounded-lg border border-slate-200 object-contain p-0.5" />
                        <div>
                          <h2 className="text-sm font-bold text-slate-900">NSIC TSC HOWRAH</h2>
                          <p className="text-[11px] text-slate-600">National Small Industries Corporation • Technical Services Centre</p>
                          <p className="text-[11px] text-slate-500">Japangate, Balitikuri, Howrah – 711113 • E-Assessment Portal Report</p>
                        </div>
                      </div>
                    )}

                    <h3 className="text-base font-bold text-slate-900">{title || 'Assessment Results'}</h3>
                    {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
                    {includeAssessmentDate && <p className="mt-1 text-xs text-slate-500">Assessment date: {assessment?.createdAt ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'long' }).format(new Date(assessment.createdAt)) : '—'}</p>}

                    {includeSummaryStats && (
                      <p className="mt-1 text-xs text-slate-600">
                        Session ID: {assessment?.sessionId || sessionId} | Questions: {questions.length} | Participants: {visibleStudents.length} | Top Score: {topScore} | Avg Accuracy: {avgAccuracy}%
                      </p>
                    )}

                    <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-blue-50/70 text-slate-700">
                          <tr>
                            {selectedColumns.map((key) => (
                              <th key={key} className="px-2.5 py-2 font-semibold">
                                {ALL_COLUMNS.find((c) => c.key === key)?.label}
                              </th>
                            ))}
                            <th className="px-2.5 py-2 text-right font-semibold">Row</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleStudents.map((student) => (
                            <tr key={student.studentId} className="border-t border-slate-100 hover:bg-slate-50">
                              {selectedColumns.map((key) => (
                                <td key={key} className="px-2.5 py-2 text-slate-700">
                                  {getCellValue(student, key)}
                                </td>
                              ))}
                              <td className="px-2.5 py-2 text-right">
                                <button
                                  className="text-[11px] text-rose-600 hover:underline"
                                  onClick={() => toggleExcludeStudent(student.studentId)}
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))}
                          {customRows.map((row) => (
                            <tr key={row.id} className="border-t border-slate-100 bg-amber-50/40">
                              {selectedColumns.map((key) => (
                                <td key={key} className="px-2.5 py-2 text-slate-700">
                                  {row[key] ?? ''}
                                </td>
                              ))}
                              <td className="px-2.5 py-2 text-right">
                                <button
                                  className="text-[11px] text-rose-600 hover:underline"
                                  onClick={() => setCustomRows((prev) => prev.filter((r) => r.id !== row.id))}
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                          {!visibleStudents.length && !customRows.length && (
                            <tr>
                              <td colSpan={selectedColumns.length + 1} className="px-3 py-4 text-center text-slate-500">
                                No rows in report.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {includeQuestionAnalysis && questions.length > 0 && (
                      <div className="mt-4 rounded-xl border border-slate-200 p-3">
                        <h4 className="font-bold text-slate-800">Question by Question Analysis</h4>
                        <ol className="mt-2 space-y-1 text-xs text-slate-600">
                          {questions.map((question, index) => <li key={question.id || index} className="border-t border-slate-100 py-1"><span className="mr-2 font-semibold">Q{index + 1}</span>{String(question.question || '').replace(/\s+/g, ' ').trim()}</li>)}
                        </ol>
                      </div>
                    )}

                    {includePageNumbers && (
                      <p className="mt-4 text-center text-[10px] text-slate-400">
                        Page 1 of 1 • NSIC TSC Howrah E-Assessment Portal
                      </p>
                    )}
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
