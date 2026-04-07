import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import ExamListPage from '../../../app/admin/exams/page';
import { useAuth } from '@/contexts/AuthContext';
import { examService } from '@/services/examService';

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock AuthContext
jest.mock('../../../contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

// Mock exam service
jest.mock('../../../services/examService', () => ({
  examService: {
    getAllExams: jest.fn(),
    deleteExam: jest.fn(),
    publishExam: jest.fn(),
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

describe('ExamListPage', () => {
  const mockExams = [
    {
      id: '1',
      title: 'Math Test',
      description: 'Basic mathematics',
      duration: 60,
      totalMarks: 100,
      status: 'DRAFT',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    },
    {
      id: '2',
      title: 'Science Quiz',
      description: 'General science',
      duration: 45,
      totalMarks: 50,
      status: 'PUBLISHED',
      createdAt: '2024-01-02T00:00:00Z',
      updatedAt: '2024-01-02T00:00:00Z',
    },
  ];

  it('renders exam list with data', async () => {
    (examService.getAllExams as jest.Mock).mockResolvedValue(mockExams);
    
    render(<ExamListPage />);
    
    expect(screen.getByText('Manage Exams')).toBeInTheDocument();
    
    await waitFor(() => {
      expect(screen.getByText('Math Test')).toBeInTheDocument();
      expect(screen.getByText('Science Quiz')).toBeInTheDocument();
      expect(screen.getByText('DRAFT')).toBeInTheDocument();
      expect(screen.getByText('PUBLISHED')).toBeInTheDocument();
    });
  });

  it('filters exams by search term', async () => {
    (examService.getAllExams as jest.Mock).mockResolvedValue(mockExams);
    
    render(<ExamListPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Math Test')).toBeInTheDocument();
    });
    
    const searchInput = screen.getByPlaceholderText('Search exams...');
    fireEvent.change(searchInput, { target: { value: 'Math' } });
    
    expect(screen.getByText('Math Test')).toBeInTheDocument();
    expect(screen.queryByText('Science Quiz')).not.toBeInTheDocument();
  });

  it('filters exams by status', async () => {
    (examService.getAllExams as jest.Mock).mockResolvedValue(mockExams);
    
    render(<ExamListPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Math Test')).toBeInTheDocument();
    });
    
    const statusFilter = screen.getByDisplayValue('All Status');
    fireEvent.change(statusFilter, { target: { value: 'PUBLISHED' } });
    
    expect(screen.queryByText('Math Test')).not.toBeInTheDocument();
    expect(screen.getByText('Science Quiz')).toBeInTheDocument();
  });

  it('handles exam deletion', async () => {
    (examService.getAllExams as jest.Mock).mockResolvedValue(mockExams);
    (examService.deleteExam as jest.Mock).mockResolvedValue({});
    
    render(<ExamListPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Math Test')).toBeInTheDocument();
    });
    
    const deleteButtons = screen.getAllByText('Delete');
    fireEvent.click(deleteButtons[0]);
    
    expect(screen.getByText('Delete Exam')).toBeInTheDocument();
    
    const confirmButton = screen.getByRole('button', { name: 'Delete' });
    fireEvent.click(confirmButton);
    
    await waitFor(() => {
      expect(examService.deleteExam).toHaveBeenCalledWith('1');
    });
  });

  it('handles publish/unpublish toggle', async () => {
    (examService.getAllExams as jest.Mock).mockResolvedValue(mockExams);
    (examService.publishExam as jest.Mock).mockResolvedValue({
      ...mockExams[0],
      status: 'PUBLISHED',
    });
    
    render(<ExamListPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Math Test')).toBeInTheDocument();
    });
    
    const publishButton = screen.getByText('Publish');
    fireEvent.click(publishButton);
    
    await waitFor(() => {
      expect(examService.publishExam).toHaveBeenCalledWith('1');
    });
  });
});
