import { render, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import AdminDashboardPage from '../../app/admin/page';
import { useAuth } from '../../contexts/AuthContext';
import { analyticsService } from '../../services/analyticsService';

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock AuthContext
jest.mock('../../contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

// Mock analytics service
jest.mock('../../services/analyticsService', () => ({
  analyticsService: {
    getDashboardStats: jest.fn(),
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

describe('AdminDashboardPage', () => {
  const mockStats = {
    totalUsers: 150,
    totalExams: 25,
    totalAttempts: 500,
    averageScore: 78.5,
  };

  it('renders admin dashboard with statistics', async () => {
    (analyticsService.getDashboardStats as jest.Mock).mockResolvedValue(mockStats);
    
    render(<AdminDashboardPage />);
    
    expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Manage exams, questions, and view analytics')).toBeInTheDocument();
    
    await waitFor(() => {
      expect(screen.getByText('150')).toBeInTheDocument(); // Total Users
      expect(screen.getByText('25')).toBeInTheDocument(); // Total Exams
      expect(screen.getByText('500')).toBeInTheDocument(); // Total Attempts
      expect(screen.getByText('78.5%')).toBeInTheDocument(); // Average Score
    });
  });

  it('displays quick action buttons', async () => {
    (analyticsService.getDashboardStats as jest.Mock).mockResolvedValue(mockStats);
    
    render(<AdminDashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Create New Exam')).toBeInTheDocument();
      expect(screen.getByText('Manage Exams')).toBeInTheDocument();
      expect(screen.getByText('View Analytics')).toBeInTheDocument();
    });
  });

  it('shows loading state initially', () => {
    (analyticsService.getDashboardStats as jest.Mock).mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );
    
    render(<AdminDashboardPage />);
    
    expect(screen.getByRole('status')).toBeInTheDocument(); // Loading spinner
  });

  it('handles API error', async () => {
    (analyticsService.getDashboardStats as jest.Mock).mockRejectedValue({
      response: { data: { error: { message: 'Failed to fetch stats' } } },
    });
    
    render(<AdminDashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Failed to fetch stats')).toBeInTheDocument();
    });
  });

  it('displays recent activity section', async () => {
    (analyticsService.getDashboardStats as jest.Mock).mockResolvedValue(mockStats);
    
    render(<AdminDashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Recent Activity')).toBeInTheDocument();
      expect(screen.getByText('System ready for exam management')).toBeInTheDocument();
    });
  });
});
