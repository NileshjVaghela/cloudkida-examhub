import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import CreateExamPage from '../../../../app/admin/exams/new/page';
import { useAuth } from '@/contexts/AuthContext';
import { examService } from '@/services/examService';

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock AuthContext
jest.mock('../../../../contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

// Mock exam service
jest.mock('../../../../services/examService', () => ({
  examService: {
    createExam: jest.fn(),
  },
}));

const mockPush = jest.fn();

beforeEach(() => {
  (useRouter as jest.Mock).mockReturnValue({
    push: mockPush,
  });
  
  (useAuth as jest.Mock).mockReturnValue({
    isAuthenticated: true,
    isAdmin: true,
    loading: false,
  });
  
  jest.clearAllMocks();
});

describe('CreateExamPage', () => {
  it('renders exam creation form', () => {
    render(<CreateExamPage />);
    
    expect(screen.getByText('Create New Exam')).toBeInTheDocument();
    expect(screen.getByLabelText('Exam Title')).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toBeInTheDocument();
    expect(screen.getByLabelText('Duration (minutes)')).toBeInTheDocument();
    expect(screen.getByLabelText('Total Marks')).toBeInTheDocument();
  });

  it('validates required fields', () => {
    render(<CreateExamPage />);
    
    const submitButton = screen.getByText('Create Exam');
    expect(submitButton).toBeDisabled();
    
    fireEvent.change(screen.getByLabelText('Exam Title'), {
      target: { value: 'Test Exam' },
    });
    expect(submitButton).toBeDisabled();
    
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Test description' },
    });
    fireEvent.change(screen.getByLabelText('Duration (minutes)'), {
      target: { value: '60' },
    });
    fireEvent.change(screen.getByLabelText('Total Marks'), {
      target: { value: '100' },
    });
    
    expect(submitButton).toBeEnabled();
  });

  it('handles successful exam creation', async () => {
    (examService.createExam as jest.Mock).mockResolvedValue({
      id: '1',
      title: 'Test Exam',
      description: 'Test description',
      duration: 60,
      totalMarks: 100,
    });
    
    render(<CreateExamPage />);
    
    fireEvent.change(screen.getByLabelText('Exam Title'), {
      target: { value: 'Test Exam' },
    });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Test description' },
    });
    fireEvent.change(screen.getByLabelText('Duration (minutes)'), {
      target: { value: '60' },
    });
    fireEvent.change(screen.getByLabelText('Total Marks'), {
      target: { value: '100' },
    });
    
    fireEvent.click(screen.getByText('Create Exam'));
    
    await waitFor(() => {
      expect(examService.createExam).toHaveBeenCalledWith({
        title: 'Test Exam',
        description: 'Test description',
        duration: 60,
        totalMarks: 100,
      });
      expect(mockPush).toHaveBeenCalledWith('/admin/exams');
    });
  });

  it('handles creation failure', async () => {
    (examService.createExam as jest.Mock).mockRejectedValue({
      response: { data: { error: { message: 'Creation failed' } } },
    });
    
    render(<CreateExamPage />);
    
    fireEvent.change(screen.getByLabelText('Exam Title'), {
      target: { value: 'Test Exam' },
    });
    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'Test description' },
    });
    fireEvent.change(screen.getByLabelText('Duration (minutes)'), {
      target: { value: '60' },
    });
    fireEvent.change(screen.getByLabelText('Total Marks'), {
      target: { value: '100' },
    });
    
    fireEvent.click(screen.getByText('Create Exam'));
    
    await waitFor(() => {
      expect(screen.getByText('Creation failed')).toBeInTheDocument();
    });
  });
});
