'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, LoadingSpinner, Alert, Modal } from '@/components/ui';
import { examService } from '@/services/examService';
import { questionService } from '@/services/questionService';
import { Exam, Question } from '@/types/api';

export default function ExamDetailsPage() {
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const params = useParams();
  const router = useRouter();
  const examId = params.id as string;

  const [bulkModal, setBulkModal] = useState(false);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [bulkResult, setBulkResult] = useState<{ created: number; errors: { row: number; error: string }[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (examId) {
      fetchExam();
    }
  }, [examId]);

  const fetchExam = async () => {
    try {
      const [data, qs] = await Promise.all([
        examService.getExamById(examId),
        questionService.getQuestionsByExamId(examId),
      ]);
      setExam(data);
      setQuestions(qs);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load exam');
    } finally {
      setLoading(false);
    }
  };

  const handlePublishToggle = async () => {
    if (!exam) return;
    
    try {
      const updatedExam = await examService.publishExam(exam.id);
      setExam(updatedExam);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to update exam status');
    }
  };

  const downloadTemplate = () => {
    const csv = 'questionText,optionA,optionB,optionC,optionD,correctAnswer,marks\n"What is 2+2?","3","4","5","6","B",5\n"Capital of France?","London","Paris","Berlin","Madrid","B",5';
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'questions_template.csv';
    a.click();
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setBulkUploading(true);
    setBulkResult(null);
    setError('');

    try {
      const text = await file.text();
      const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) throw new Error('CSV must have a header row and at least one question');

      const answerMap: Record<string, number> = { A: 0, B: 1, C: 2, D: 3, '0': 0, '1': 1, '2': 2, '3': 3 };

      // Parse CSV (handles quoted fields with commas)
      const parseRow = (row: string): string[] => {
        const result: string[] = [];
        let current = '';
        let inQuotes = false;
        for (const ch of row) {
          if (ch === '"') { inQuotes = !inQuotes; }
          else if (ch === ',' && !inQuotes) { result.push(current.trim()); current = ''; }
          else { current += ch; }
        }
        result.push(current.trim());
        return result;
      };

      const questions = lines.slice(1).map(line => {
        const cols = parseRow(line);
        if (cols.length < 6) throw new Error(`Row has ${cols.length} columns, need at least 6`);
        const correctKey = cols[5].toUpperCase();
        const correctAnswerIndex = answerMap[correctKey];
        if (correctAnswerIndex === undefined) throw new Error(`Invalid correctAnswer "${cols[5]}" — use A/B/C/D`);
        return {
          questionText: cols[0],
          options: [cols[1], cols[2], cols[3], cols[4]],
          correctAnswerIndex,
          marks: parseInt(cols[6]) || 5,
        };
      });

      const result = await questionService.bulkUpload(examId, questions);
      setBulkResult({ created: result.created, errors: result.errors });
      if (result.created > 0) fetchExam();
    } catch (err: any) {
      setError(err.message || 'Failed to parse CSV');
    } finally {
      setBulkUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const getStatusBadge = (status: string) => {
    const colors: Record<string, string> = {
      draft: 'bg-gray-100 text-gray-800',
      published: 'bg-green-100 text-green-800',
      archived: 'bg-red-100 text-red-800',
    };
    return colors[status] || colors.draft;
  };

  if (loading) {
    return (
      <AdminRoute>
        <MainLayout>
          <div className="flex justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        </MainLayout>
      </AdminRoute>
    );
  }

  if (error || !exam) {
    return (
      <AdminRoute>
        <MainLayout>
          <Alert type="error" message={error || 'Exam not found'} />
        </MainLayout>
      </AdminRoute>
    );
  }

  return (
    <AdminRoute>
      <MainLayout>
        <div className="space-y-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{exam.title}</h1>
              <p className="text-gray-600 mt-1">{exam.description}</p>
            </div>
            <div className="flex space-x-2">
              <Link href={`/admin/exams/${exam.id}/edit`}>
                <Button variant="secondary">Edit Exam</Button>
              </Link>
              <Button
                variant={exam.status === 'published' ? 'secondary' : 'primary'}
                onClick={handlePublishToggle}
              >
                {exam.status === 'published' ? 'Unpublish' : 'Publish'}
              </Button>
            </div>
          </div>

          {error && <Alert type="error" message={error} onClose={() => setError('')} />}

          {/* Exam Information */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Exam Information</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-500">Status</label>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadge(exam.status)}`}>
                  {exam.status}
                </span>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500">Duration</label>
                <p className="text-sm text-gray-900">{exam.durationMinutes || exam.duration} minutes</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500">Total Marks</label>
                <p className="text-sm text-gray-900">{exam.maxMarks || exam.totalMarks}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-500">Created</label>
                <p className="text-sm text-gray-900">
                  {new Date(exam.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>
          </div>

          {/* Questions Section */}
          <div className="bg-white p-6 rounded-lg shadow">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-medium text-gray-900">Questions</h2>
              <div className="space-x-2">
                <Link href={`/admin/exams/${exam.id}/questions/new`}>
                  <Button size="sm">Add Question</Button>
                </Link>
                <Button size="sm" variant="secondary" onClick={() => setBulkModal(true)}>
                  Bulk Upload
                </Button>
                <Link href={`/admin/exams/${exam.id}/questions/generate`}>
                  <Button variant="secondary" size="sm">Generate with AI</Button>
                </Link>
              </div>
            </div>
            
            {questions.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>No questions added yet</p>
                <p className="text-sm">Add questions to complete this exam</p>
              </div>
            ) : (
              <div className="space-y-3">
                {questions.map((q, i) => (
                  <div key={q.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium text-gray-900">Q{i + 1}: {q.questionText}</p>
                        <div className="mt-2 grid grid-cols-2 gap-1 text-sm">
                          {q.options.map((opt, oi) => (
                            <span key={oi} className={oi === q.correctAnswerIndex ? 'text-green-700 font-medium' : 'text-gray-600'}>
                              {String.fromCharCode(65 + oi)}. {opt} {oi === q.correctAnswerIndex && '✓'}
                            </span>
                          ))}
                        </div>
                      </div>
                      <span className="text-sm text-gray-500">{q.marks} marks</span>
                    </div>
                  </div>
                ))}
                <p className="text-sm text-gray-500 text-right">
                  Total: {questions.length} questions | {questions.reduce((s, q) => s + q.marks, 0)} marks
                </p>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-between">
            <Button
              variant="secondary"
              onClick={() => router.push('/admin/exams')}
            >
              Back to Exams
            </Button>
            <div className="space-x-2">
              <Link href={`/admin/exams/${exam.id}/analytics`}>
                <Button variant="secondary">View Analytics</Button>
              </Link>
              <Link href={`/admin/exams/${exam.id}/results`}>
                <Button variant="secondary">View Results</Button>
              </Link>
            </div>
          </div>

          {/* Bulk Upload Modal */}
          <Modal isOpen={bulkModal} onClose={() => { setBulkModal(false); setBulkResult(null); }} title="Bulk Upload Questions">
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                Upload a CSV file with questions. Download the template to see the required format.
              </p>
              <div className="bg-gray-50 p-3 rounded text-xs font-mono">
                questionText,optionA,optionB,optionC,optionD,correctAnswer,marks<br/>
                &quot;What is 2+2?&quot;,&quot;3&quot;,&quot;4&quot;,&quot;5&quot;,&quot;6&quot;,B,5
              </div>
              <p className="text-xs text-gray-500">
                • correctAnswer: A, B, C, or D<br/>
                • marks: optional (default 5)<br/>
                • Use quotes for text with commas
              </p>
              <div className="flex space-x-2">
                <Button variant="secondary" size="sm" onClick={downloadTemplate}>
                  Download Template
                </Button>
                <label className="cursor-pointer">
                  <Button size="sm" loading={bulkUploading} onClick={() => fileInputRef.current?.click()}>
                    {bulkUploading ? 'Uploading...' : 'Upload CSV'}
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv"
                    className="hidden"
                    onChange={handleBulkUpload}
                    disabled={bulkUploading}
                  />
                </label>
              </div>
              {bulkResult && (
                <div className={`p-3 rounded text-sm ${bulkResult.errors.length ? 'bg-yellow-50' : 'bg-green-50'}`}>
                  <p className="font-medium">✓ {bulkResult.created} questions created</p>
                  {bulkResult.errors.length > 0 && (
                    <div className="mt-2 text-red-600">
                      <p className="font-medium">Errors:</p>
                      {bulkResult.errors.slice(0, 5).map((e, i) => (
                        <p key={i}>Row {e.row}: {e.error}</p>
                      ))}
                      {bulkResult.errors.length > 5 && <p>...and {bulkResult.errors.length - 5} more</p>}
                    </div>
                  )}
                </div>
              )}
            </div>
          </Modal>
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
