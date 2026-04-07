'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, LoadingSpinner, Alert, Modal } from '@/components/ui';
import { questionService } from '@/services/questionService';
import { examService } from '@/services/examService';
import { Question, Exam } from '@/types/api';

export default function QuestionListPage() {
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; question: Question | null }>({
    isOpen: false,
    question: null,
  });
  const params = useParams();
  const examId = params.id as string;

  useEffect(() => {
    if (examId) {
      fetchData();
    }
  }, [examId]);

  const fetchData = async () => {
    try {
      const [examData, questionsData] = await Promise.all([
        examService.getExamById(examId),
        questionService.getQuestionsByExamId(examId),
      ]);
      setExam(examData);
      setQuestions(questionsData);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (question: Question) => {
    try {
      await questionService.deleteQuestion(question.id);
      setQuestions(questions.filter(q => q.id !== question.id));
      setDeleteModal({ isOpen: false, question: null });
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to delete question');
    }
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

  return (
    <AdminRoute>
      <MainLayout>
        <div className="space-y-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Questions - {exam?.title}</h1>
              <p className="text-gray-600">Manage questions for this exam</p>
            </div>
            <div className="flex space-x-2">
              <Link href={`/admin/exams/${examId}/questions/new`}>
                <Button>Add Question</Button>
              </Link>
              <Link href={`/admin/exams/${examId}/questions/generate`}>
                <Button variant="secondary">Generate with AI</Button>
              </Link>
            </div>
          </div>

          {error && <Alert type="error" message={error} onClose={() => setError('')} />}

          {questions.length === 0 ? (
            <div className="bg-white p-12 rounded-lg shadow text-center">
              <p className="text-gray-500 mb-4">No questions added yet</p>
              <div className="space-x-2">
                <Link href={`/admin/exams/${examId}/questions/new`}>
                  <Button>Add First Question</Button>
                </Link>
                <Link href={`/admin/exams/${examId}/questions/generate`}>
                  <Button variant="secondary">Generate with AI</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((question, index) => (
                <div key={question.id} className="bg-white p-6 rounded-lg shadow">
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="text-lg font-medium text-gray-900">
                      Question {index + 1}
                    </h3>
                    <div className="flex space-x-2">
                      <Link href={`/admin/questions/${question.id}/edit`}>
                        <Button variant="secondary" size="sm">Edit</Button>
                      </Link>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteModal({ isOpen: true, question })}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                  
                  <p className="text-gray-900 mb-4">{question.questionText}</p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
                    {question.options.map((option, optionIndex) => (
                      <div
                        key={optionIndex}
                        className={`p-2 rounded border ${
                          optionIndex === question.correctAnswerIndex
                            ? 'bg-green-50 border-green-200 text-green-800'
                            : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        <span className="font-medium">{String.fromCharCode(65 + optionIndex)}.</span> {option}
                        {optionIndex === question.correctAnswerIndex && (
                          <span className="ml-2 text-green-600">✓ Correct</span>
                        )}
                      </div>
                    ))}
                  </div>
                  
                  <div className="text-sm text-gray-500">
                    Marks: {question.marks}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-between">
            <Link href={`/admin/exams/${examId}`}>
              <Button variant="secondary">Back to Exam</Button>
            </Link>
            {questions.length > 0 && (
              <div className="text-sm text-gray-500">
                Total Questions: {questions.length} | Total Marks: {questions.reduce((sum, q) => sum + q.marks, 0)}
              </div>
            )}
          </div>

          {/* Delete Confirmation Modal */}
          <Modal
            isOpen={deleteModal.isOpen}
            onClose={() => setDeleteModal({ isOpen: false, question: null })}
            title="Delete Question"
          >
            <div className="space-y-4">
              <p>Are you sure you want to delete this question? This action cannot be undone.</p>
              <div className="flex justify-end space-x-2">
                <Button
                  variant="secondary"
                  onClick={() => setDeleteModal({ isOpen: false, question: null })}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  onClick={() => deleteModal.question && handleDelete(deleteModal.question)}
                >
                  Delete
                </Button>
              </div>
            </div>
          </Modal>
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
