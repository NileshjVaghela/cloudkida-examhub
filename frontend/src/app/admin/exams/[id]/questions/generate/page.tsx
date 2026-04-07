'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AdminRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout';
import { Button, Input, Alert, Select } from '@/components/ui';
import { questionService, AIGenerationRequest } from '@/services/questionService';

export default function GenerateQuestionsPage() {
  const [formData, setFormData] = useState({
    topic: '',
    count: '5',
    difficulty: 'medium' as 'easy' | 'medium' | 'hard',
  });
  const [generatedQuestions, setGeneratedQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const params = useParams();
  const router = useRouter();
  const examId = params.id as string;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const request: AIGenerationRequest = {
        topic: formData.topic,
        count: parseInt(formData.count),
        difficulty: formData.difficulty,
      };
      const questions = await questionService.generateQuestions(examId, request);
      setGeneratedQuestions(questions);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to generate questions');
    } finally {
      setLoading(false);
    }
  };

  const handleAddQuestions = async () => {
    setLoading(true);
    try {
      for (const question of generatedQuestions) {
        await questionService.createQuestion({
          examId,
          questionText: question.questionText,
          options: question.options,
          correctAnswerIndex: question.correctAnswerIndex,
          marks: question.marks,
        });
      }
      router.push(`/admin/exams/${examId}/questions`);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to add questions');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminRoute>
      <MainLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Generate Questions with AI</h1>
            <p className="text-gray-600">Use AI to generate multiple choice questions</p>
          </div>

          {error && <Alert type="error" message={error} />}

          <div className="bg-white p-6 rounded-lg shadow">
            <form onSubmit={handleGenerate} className="space-y-6">
              <Input
                label="Topic"
                value={formData.topic}
                onChange={(e) => setFormData(prev => ({ ...prev, topic: e.target.value }))}
                required
                placeholder="e.g., JavaScript fundamentals, Basic mathematics"
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Number of Questions"
                  type="number"
                  value={formData.count}
                  onChange={(e) => setFormData(prev => ({ ...prev, count: e.target.value }))}
                  required
                  min="1"
                  max="10"
                />

                <Select
                  label="Difficulty Level"
                  value={formData.difficulty}
                  onChange={(e) => setFormData(prev => ({ ...prev, difficulty: e.target.value as any }))}
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>
              </div>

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
                  disabled={!formData.topic || !formData.count}
                >
                  Generate Questions
                </Button>
              </div>
            </form>
          </div>

          {generatedQuestions.length > 0 && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-medium text-gray-900">Generated Questions</h2>
                <Button onClick={handleAddQuestions} loading={loading}>
                  Add All Questions to Exam
                </Button>
              </div>

              <div className="space-y-4">
                {generatedQuestions.map((question, index) => (
                  <div key={index} className="bg-white p-6 rounded-lg shadow">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">
                      Question {index + 1}
                    </h3>
                    
                    <p className="text-gray-900 mb-4">{question.questionText}</p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
                      {question.options.map((option: string, optionIndex: number) => (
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
            </div>
          )}
        </div>
      </MainLayout>
    </AdminRoute>
  );
}
