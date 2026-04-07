import { render, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import DashboardPage from '../../app/dashboard/page';
import { useAuth } from '../../contexts/AuthContext';
import { userService } from '../../services/userService';

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock AuthContext
jest.mock('../../contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

// Mock user service
jest.mock('../../services/userService', () => ({
  userService: {
    getPublishedExams: jest.fn(),
    getUserAttempts: jest.fn(),
  },
}));

const mockPush = jest.fn();

beforeEach(() => {
  (useRouter as jest.Mock).mockReturnValue({
    push: mockPush,
  });
  
  (useAuth as jest.Mock).mockReturnValue({
    user: { email: 'test@example.com' },
    isAuthenticated: true,
    isAdmin: false,
    loading: false,
  });
  
  jest.clearAllMocks();
});

describe('DashboardPage', () => {
  const mockExams = [
    {
      id: '1',
      title: 'Math Test',
      description: 'Basic mathematics exam',
      duration: 60,
      totalMarks: 100,
      status: 'PUBLISHED',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    },
    {
      id: '2',
      title: 'Science Quiz',
      description: 'General science quiz',
      duration: 45,
      totalMarks: 50,
      status: 'PUBLISHED',
      createdAt: '2024-01-02T00:00:00Z',
      updatedAt: '2024-01-02T00:00:00Z',
    },
  ];

  const mockAttempts = [
    {
      id: '1',
      examId: '1',
      userId: 'user-1',
      status: 'EVALUATED' as const,
      startedAt: '2024-01-01T10:00:00Z',
      submittedAt: '2024-01-01T11:00:00Z',
      score: 85,
      percentage: 85,
    },
    {
      id: '2',
      examId: '2',
      userId: 'user-1',
      status: 'IN_PROGRESS' as const,
      startedAt: '2024-01-02T10:00:00Z',
    },
  ];

  it('renders dashboard with user welcome message', async () => {
    (userService.getPublishedExams as jest.Mock).mockResolvedValue(mockExams);
    (userService.getUserAttempts as jest.Mock).mockResolvedValue(mockAttempts);
    
    render(<DashboardPage />);
    
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Welcome back, test@example.com')).toBeInTheDocument();
  });

  it('displays exam statistics correctly', async () => {
    (userService.getPublishedExams as jest.Mock).mockResolvedValue(mockExams);
    (userService.getUserAttempts as jest.Mock).mockResolvedValue(mockAttempts);
    
    render(<DashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('2')).toBeInTheDocument(); // Available Exams
      expect(screen.getByText('1')).toBeInTheDocument(); // Completed
      expect(screen.getByText('85.0%')).toBeInTheDocument(); // Average Score
    });
  });

  it('displays available exams with correct information', async () => {
    (userService.getPublishedExams as jest.Mock).mockResolvedValue(mockExams);
    (userService.getUserAttempts as jest.Mock).mockResolvedValue(mockAttempts);
    
    render(<DashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Math Test')).toBeInTheDocument();
      expect(screen.getByText('Science Quiz')).toBeInTheDocument();
      expect(screen.getByText('Basic mathematics exam')).toBeInTheDocument();
      expect(screen.getByText('60 min')).toBeInTheDocument();
      expect(screen.getByText('100')).toBeInTheDocument();
    });
  });

  it('shows start exam button for exams not attempted', async () => {
    const examsWithoutAttempts = [mockExams[0]]; // Only Math Test
    const noAttempts: any[] = [];
    
    (userService.getPublishedExams as jest.Mock).mockResolvedValue(examsWithoutAttempts);
    (userService.getUserAttempts as jest.Mock).mockResolvedValue(noAttempts);
    
    render(<DashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Start Exam')).toBeInTheDocument();
    });
  });

  it('shows view results button for completed exams', async () => {
    (userService.getPublishedExams as jest.Mock).mockResolvedValue(mockExams);
    (userService.getUserAttempts as jest.Mock).mockResolvedValue(mockAttempts);
    
    render(<DashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('View Results')).toBeInTheDocument();
    });
  });

  it('displays recent attempts table', async () => {
    (userService.getPublishedExams as jest.Mock).mockResolvedValue(mockExams);
    (userService.getUserAttempts as jest.Mock).mockResolvedValue(mockAttempts);
    
    render(<DashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Recent Attempts')).toBeInTheDocument();
      expect(screen.getByText('EVALUATED')).toBeInTheDocument();
      expect(screen.getByText('IN_PROGRESS')).toBeInTheDocument();
    });
  });

  it('shows admin notice for admin users', async () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { email: 'admin@example.com' },
      isAuthenticated: true,
      isAdmin: true,
      loading: false,
    });
    
    (userService.getPublishedExams as jest.Mock).mockResolvedValue([]);
    (userService.getUserAttempts as jest.Mock).mockResolvedValue([]);
    
    render(<DashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('You have admin privileges.')).toBeInTheDocument();
      expect(screen.getByText('Go to Admin Dashboard')).toBeInTheDocument();
    });
  });

  it('handles empty states correctly', async () => {
    (userService.getPublishedExams as jest.Mock).mockResolvedValue([]);
    (userService.getUserAttempts as jest.Mock).mockResolvedValue([]);
    
    render(<DashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('No exams available at the moment')).toBeInTheDocument();
      expect(screen.getByText('No exam attempts yet')).toBeInTheDocument();
    });
  });

  it('handles API errors gracefully', async () => {
    (userService.getPublishedExams as jest.Mock).mockRejectedValue({
      response: { data: { error: { message: 'Failed to load data' } } },
    });
    (userService.getUserAttempts as jest.Mock).mockRejectedValue({
      response: { data: { error: { message: 'Failed to load data' } } },
    });
    
    render(<DashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Failed to load data')).toBeInTheDocument();
    });
  });
});
