'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, Input, Alert } from '@/components/ui';
import { questionService } from '@/services/questionService';

export default function CreateQuestionPage() {
  const [formData, setFormData] = useState({
    questionText: '',
    options: ['', '', '', ''],
    correctAnswerIndex: 0,
    marks: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const params = useParams();
  const router = useRouter();
  const examId = params.id as string;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await questionService.createQuestion({
        examId,
        questionText: formData.questionText,
        options: formData.options,
        correctAnswerIndex: formData.correctAnswerIndex,
        marks: parseInt(formData.marks),
      });
      router.push(`/admin/exams/${examId}/questions`);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to create question');
    } finally {
      setLoading(false);
    }
  };

  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...formData.options];
    newOptions[index] = value;
    setFormData(prev => ({ ...prev, options: newOptions }));
  };

  const isFormValid = formData.questionText && 
                     formData.options.every(option => option.trim()) && 
                     formData.marks;

  return (
    <AdminRoute>
      <MainLayout>
        <div className="max-w-2xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Add New Question</h1>
            <p className="text-gray-600">Create a multiple choice question</p>
          </div>

          {error && <Alert type="error" message={error} />}

          <div className="bg-white p-6 rounded-lg shadow">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Question Text
                </label>
                <textarea
                  value={formData.questionText}
                  onChange={(e) => setFormData(prev => ({ ...prev, questionText: e.target.value }))}
                  required
                  rows={3}
                  placeholder="Enter your question"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Answer Options
                </label>
                <div className="space-y-3">
                  {formData.options.map((option, index) => (
                    <div key={index} className="flex items-center space-x-3">
                      <input
                        type="radio"
                        name="correctAnswer"
                        checked={formData.correctAnswerIndex === index}
                        onChange={() => setFormData(prev => ({ ...prev, correctAnswerIndex: index }))}
                        className="text-blue-600"
                      />
                      <span className="font-medium text-gray-700">
                        {String.fromCharCode(65 + index)}.
                      </span>
                      <input
                        type="text"
                        value={option}
                        onChange={(e) => handleOptionChange(index, e.target.value)}
                        required
                        placeholder={`Option ${String.fromCharCode(65 + index)}`}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  ))}
                </div>
                <p className="text-sm text-gray-500 mt-2">
                  Select the radio button next to the correct answer
                </p>
              </div>

              <Input
                label="Marks"
                type="number"
                value={formData.marks}
                onChange={(e) => setFormData(prev => ({ ...prev, marks: e.target.value }))}
                required
                min="1"
                placeholder="5"
              />

              <div className="flex justify-end space-x-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => router.push(`/admin/exams/${examId}/questions`)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  loading={loading}
                  disabled={!isFormValid}
                >
                  Add Question
                </Button>
              </div>
            </form>
          </div>
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
