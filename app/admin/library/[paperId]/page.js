'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import AdminNav from '../../../../components/AdminNav';
import AdminPageGuard from '../../../../components/AdminPageGuard';
import MathText from '../../../../components/MathText';
import api from '../../../../lib/api';

const emptyQuestion = {
  question: '',
  A: '',
  B: '',
  C: '',
  D: '',
  answer: 'A',
  image: ''
};

export default function PaperEditorPage() {
  const params = useParams();
  const router = useRouter();
  const paperId = Array.isArray(params?.paperId) ? params.paperId[0] : params?.paperId;

  const [paper, setPaper] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState(emptyQuestion);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [uploadingExcel, setUploadingExcel] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [editForm, setEditForm] = useState(emptyQuestion);

  const sampleTemplateUrl = `${process.env.NEXT_PUBLIC_API_BASE_URL || ''}/api/assessments/sample-template`;

  useEffect(() => {
    if (!paperId) return;
    const loadDetail = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/papers/${paperId}`);
        setPaper(res.data.paper || null);
        setQuestions(res.data.questions || []);
      } catch (err) {
        setMessage(err.response?.data?.error || 'Unable to load question paper.');
      } finally {
        setLoading(false);
      }
    };
    loadDetail();
  }, [paperId]);

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (!form.question.trim() || !form.A.trim() || !form.B.trim()) {
      setMessage('Question text and at least options A and B are required.');
      return;
    }
    setSavingQuestion(true);
    setMessage('');
    try {
      const res = await api.post(`/api/papers/${paperId}/questions`, {
        question: form.question,
        options: { A: form.A, B: form.B, C: form.C, D: form.D },
        answer: form.answer,
        image: form.image
      });
      setQuestions(res.data.questions || []);
      setForm(emptyQuestion);
      setMessage('Question added to paper.');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to add question.');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingExcel(true);
    setMessage('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post(`/api/papers/${paperId}/questions/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setQuestions(res.data.questions || []);
      setMessage(`Imported ${res.data.count || 0} questions from Excel.`);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Excel import failed.');
    } finally {
      setUploadingExcel(false);
      e.target.value = '';
    }
  };

  const handleDeleteQuestion = async (questionId) => {
    setMessage('');
    try {
      const res = await api.delete(`/api/papers/${paperId}/questions/${questionId}`);
      setQuestions(res.data.questions || []);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to delete question.');
    }
  };

  const beginEditQuestion = (question) => {
    setEditingId(question.id);
    setEditForm({
      question: question.question || '',
      A: question.options?.A || '',
      B: question.options?.B || '',
      C: question.options?.C || '',
      D: question.options?.D || '',
      answer: question.answer || 'A',
      image: question.image || ''
    });
  };

  const saveQuestionEdit = async (event) => {
    event.preventDefault();
    setSavingQuestion(true);
    setMessage('');
    try {
      const response = await api.put(`/api/papers/${paperId}/questions/${editingId}`, {
        question: editForm.question,
        options: { A: editForm.A, B: editForm.B, C: editForm.C, D: editForm.D },
        answer: editForm.answer,
        image: editForm.image
      });
      setQuestions(response.data.questions || []);
      setEditingId('');
      setMessage('Question updated.');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to update question.');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleInstantLaunch = async () => {
    if (!questions.length) {
      setMessage('Add at least one question before launching.');
      return;
    }
    setLaunching(true);
    setMessage('');
    try {
      const res = await api.post(`/api/papers/${paperId}/launch`, {
        name: paper?.title || 'Instant Assessment'
      });
      router.push(`/admin/live?sessionId=${encodeURIComponent(res.data.sessionId)}`);
    } catch (err) {
      setMessage(err.response?.data?.error || 'Unable to launch test.');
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
                  <div className="flex items-center gap-2">
                    <Link href="/admin/library" className="btn-outline">Back to Library</Link>
                    <div className="badge-blue">{paper?.subject || 'Paper Editor'}</div>
                  </div>
                  <h1 className="section-title mt-2">{loading ? 'Loading...' : paper?.title || 'Question Paper'}</h1>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="badge-slate">{questions.length} Questions</div>
                  <button title="Create a live session from this saved paper and open its waiting room."
                    className="btn-accent"
                    onClick={handleInstantLaunch}
                    disabled={launching || !questions.length}
                  >
                    {launching ? 'Launching...' : '1-Click Instant Test'}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-3 lg:grid-cols-[1fr_1.15fr]">
              <div className="card space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="section-title text-base">Add Question</h2>
                  <div className="flex items-center gap-2">
                    <a title="Download the Excel template with the required question and answer columns." href={sampleTemplateUrl} className="btn-outline">Sample .xlsx</a>
                    <label title="Import questions in bulk from a completed Excel template." className="btn-primary cursor-pointer">
                      {uploadingExcel ? 'Importing...' : 'Import Excel'}
                      <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleExcelUpload} disabled={uploadingExcel} />
                    </label>
                  </div>
                </div>

                <form onSubmit={handleAddQuestion} className="space-y-2">
                  <div>
                    <label className="label">Question Prompt (Supports $LaTeX$)</label>
                    <p className="mb-1 text-[11px] text-slate-500">Functions, fractions, roots, powers and symbols work inside $...$. Example: $f(x)=\frac{x^2+1}{2}$ or $$\int_0^1 x^2 dx$$</p>
                    <textarea
                      className="input min-h-[72px]"
                      value={form.question}
                      onChange={(e) => setForm((f) => ({ ...f, question: e.target.value }))}
                      placeholder="Enter question..."
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {['A', 'B', 'C', 'D'].map((opt) => (
                      <div key={opt}>
                        <label className="label">Option {opt}</label>
                        <input
                          className="input"
                          value={form[opt]}
                          onChange={(e) => setForm((f) => ({ ...f, [opt]: e.target.value }))}
                          placeholder={`Option ${opt}`}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="label">Correct Answer</label>
                      <select
                        className="input"
                        value={form.answer}
                        onChange={(e) => setForm((f) => ({ ...f, answer: e.target.value }))}
                      >
                        {['A', 'B', 'C', 'D'].map((opt) => (
                          <option key={opt} value={opt}>Option {opt}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button type="submit" className="btn-primary w-full" disabled={savingQuestion}>
                        {savingQuestion ? 'Saving...' : 'Add to Paper'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>

              <div className="card space-y-2">
                <h2 className="section-title text-base">Saved Questions ({questions.length})</h2>
                <div className="compact-scroll max-h-[520px] space-y-2 pr-1">
                  {questions.map((q, idx) => (
                    <div key={q.id} className="table-shell p-2.5">
                      {editingId === q.id ? (
                        <form onSubmit={saveQuestionEdit} className="space-y-2">
                          <textarea className="input min-h-[64px]" aria-label="Edit question text" value={editForm.question} onChange={(e) => setEditForm((f) => ({ ...f, question: e.target.value }))} />
                          <div className="grid grid-cols-2 gap-1.5">
                            {['A', 'B', 'C', 'D'].map((key) => <input key={key} className="input" aria-label={`Edit option ${key}`} placeholder={`Option ${key}`} value={editForm[key]} onChange={(e) => setEditForm((f) => ({ ...f, [key]: e.target.value }))} />)}
                          </div>
                          <div className="flex gap-2">
                            <select className="input" value={editForm.answer} onChange={(e) => setEditForm((f) => ({ ...f, answer: e.target.value }))}>{['A', 'B', 'C', 'D'].map((key) => <option key={key} value={key}>Correct: {key}</option>)}</select>
                            <button className="btn-primary" disabled={savingQuestion}>{savingQuestion ? 'Saving...' : 'Save'}</button>
                            <button type="button" className="btn-outline" onClick={() => setEditingId('')}>Cancel</button>
                          </div>
                        </form>
                      ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900">
                            Q{idx + 1}. <MathText text={q.question} />
                          </p>
                          <div className="mt-1.5 grid grid-cols-2 gap-1 text-[11px] text-slate-600">
                            {Object.entries(q.options || {}).map(([k, v]) => (
                              <span key={k} className={q.answer === k ? 'font-semibold text-blue-700' : ''}>
                                {k}. <MathText text={v} />
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                        <button title="Edit this saved question and its answer choices." className="btn-outline" onClick={() => beginEditQuestion(q)}>Edit</button>
                        <button title="Permanently remove this question from the saved paper." className="btn-outline text-red-600"
                          onClick={() => handleDeleteQuestion(q.id)}
                        >
                          Remove
                        </button>
                        </div>
                      </div>
                      )}
                    </div>
                  ))}
                  {!questions.length && (
                    <p className="text-xs text-slate-500">No questions yet. Add manually or import from Excel.</p>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </AdminPageGuard>
  );
}
