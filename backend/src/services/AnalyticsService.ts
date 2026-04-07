import { examRepository } from '../repositories';
import { executeQuery } from '../database/connection';
import { DashboardStats, ExamAnalytics } from '../models';

export class AnalyticsService {
  async getDashboardStats(): Promise<DashboardStats> {
    // Get total counts using direct SQL queries
    const examCountResult = await executeQuery<any[]>('SELECT COUNT(*) as count FROM exams');
    const userCountResult = await executeQuery<any[]>('SELECT COUNT(*) as count FROM users');
    const attemptCountResult = await executeQuery<any[]>('SELECT COUNT(*) as count FROM exam_attempts');
    const questionCountResult = await executeQuery<any[]>('SELECT COUNT(*) as count FROM questions');

    const totalExams = examCountResult[0].count;
    const totalUsers = userCountResult[0].count;
    const totalAttempts = attemptCountResult[0].count;
    const totalQuestions = questionCountResult[0].count;

    // Get recent activity (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentAttemptsResult = await executeQuery<any[]>(
      'SELECT COUNT(*) as count FROM exam_attempts WHERE created_at >= ?',
      [thirtyDaysAgo]
    );
    const recentUsersResult = await executeQuery<any[]>(
      'SELECT COUNT(*) as count FROM users WHERE created_at >= ?',
      [thirtyDaysAgo]
    );

    const recentAttempts = recentAttemptsResult[0].count;
    const recentUsers = recentUsersResult[0].count;

    // Get completion stats
    const completedAttemptsResult = await executeQuery<any[]>(
      'SELECT COUNT(*) as count FROM exam_attempts WHERE status = ?',
      ['submitted']
    );
    const completedAttempts = completedAttemptsResult[0].count;
    const completionRate = totalAttempts > 0 ? (completedAttempts / totalAttempts) * 100 : 0;

    // Get average score
    const averageScoreResult = await executeQuery<any[]>(
      'SELECT AVG(percentage) as avg_score FROM exam_attempts WHERE status = ? AND percentage IS NOT NULL',
      ['submitted']
    );
    const averageScore = averageScoreResult[0].avg_score || 0;

    return {
      totalExams,
      totalUsers,
      totalAttempts,
      totalQuestions,
      recentAttempts,
      recentUsers,
      completionRate: Math.round(completionRate * 100) / 100,
      averageScore: Math.round(averageScore * 100) / 100,
    };
  }

  async getExamAnalytics(examId: string): Promise<ExamAnalytics> {
    // Verify exam exists
    const exam = await examRepository.findById(examId);
    if (!exam) {
      throw new Error('Exam not found');
    }

    // Get basic stats
    const totalAttemptsResult = await executeQuery<any[]>(
      'SELECT COUNT(*) as count FROM exam_attempts WHERE exam_id = ?',
      [examId]
    );
    const completedAttemptsResult = await executeQuery<any[]>(
      'SELECT COUNT(*) as count FROM exam_attempts WHERE exam_id = ? AND status = ?',
      [examId, 'submitted']
    );

    const totalAttempts = totalAttemptsResult[0].count;
    const completedAttempts = completedAttemptsResult[0].count;
    const completionRate = totalAttempts > 0 ? (completedAttempts / totalAttempts) * 100 : 0;

    // Get score statistics
    const scoreStatsResult = await executeQuery<any[]>(
      'SELECT AVG(percentage) as avg_score, MAX(percentage) as max_score, MIN(percentage) as min_score FROM exam_attempts WHERE exam_id = ? AND status = ? AND percentage IS NOT NULL',
      [examId, 'submitted']
    );

    const averageScore = scoreStatsResult[0].avg_score || 0;
    const highestScore = scoreStatsResult[0].max_score || 0;
    const lowestScore = scoreStatsResult[0].min_score || 0;

    // Get pass/fail statistics (assuming 50% is pass threshold)
    const passedAttemptsResult = await executeQuery<any[]>(
      'SELECT COUNT(*) as count FROM exam_attempts WHERE exam_id = ? AND status = ? AND percentage >= 50',
      [examId, 'submitted']
    );
    const passedAttempts = passedAttemptsResult[0].count;
    const failedAttempts = completedAttempts - passedAttempts;
    const passRate = completedAttempts > 0 ? (passedAttempts / completedAttempts) * 100 : 0;

    // Get basic question analytics (simplified)
    const questionsResult = await executeQuery<any[]>(
      'SELECT id, question_text FROM questions WHERE exam_id = ?',
      [examId]
    );

    const questionAnalytics = [];
    for (const question of questionsResult) {
      const statsResult = await executeQuery<any[]>(
        'SELECT COUNT(*) as total, SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) as correct FROM attempt_answers WHERE question_id = ? AND is_correct IS NOT NULL',
        [question.id]
      );
      const total = statsResult[0].total || 0;
      const correct = statsResult[0].correct || 0;
      questionAnalytics.push({
        questionId: question.id,
        questionText: question.question_text,
        totalAnswers: total,
        correctAnswers: correct,
        accuracy: total > 0 ? Math.round((correct / total) * 10000) / 100 : 0,
      });
    }

    return {
      examId,
      examTitle: exam.title,
      totalAttempts,
      completedAttempts,
      completionRate: Math.round(completionRate * 100) / 100,
      averageScore: Math.round(averageScore * 100) / 100,
      highestScore: Math.round(highestScore * 100) / 100,
      lowestScore: Math.round(lowestScore * 100) / 100,
      passedAttempts,
      failedAttempts,
      passRate: Math.round(passRate * 100) / 100,
      questionAnalytics,
    };
  }

  async getUserAnalytics(): Promise<any[]> {
    const rows = await executeQuery<any[]>(`
      SELECT u.id, u.email, u.created_at as createdAt,
        COUNT(ea.id) as totalAttempts,
        SUM(CASE WHEN ea.status = 'submitted' THEN 1 ELSE 0 END) as completedAttempts,
        ROUND(AVG(CASE WHEN ea.status = 'submitted' THEN ea.percentage END), 2) as avgScore,
        SUM(CASE WHEN ea.status = 'submitted' AND ea.percentage >= 50 THEN 1 ELSE 0 END) as passed,
        MAX(ea.created_at) as lastActive
      FROM users u
      LEFT JOIN exam_attempts ea ON u.id = ea.user_id
      GROUP BY u.id, u.email, u.created_at
      ORDER BY totalAttempts DESC
    `);
    return rows;
  }

  async getUserDetail(userId: string): Promise<any> {
    const userResult = await executeQuery<any[]>('SELECT id, email, created_at as createdAt FROM users WHERE id = ?', [userId]);
    if (!userResult.length) throw new Error('User not found');

    const attempts = await executeQuery<any[]>(`
      SELECT ea.id, ea.exam_id as examId, e.title as examTitle, e.group_id as groupId,
        ea.status, ea.total_score as totalScore, ea.percentage, ea.created_at as attemptDate,
        TIMESTAMPDIFF(MINUTE, ea.started_at, ea.submitted_at) as timeTaken
      FROM exam_attempts ea
      JOIN exams e ON ea.exam_id = e.id
      WHERE ea.user_id = ?
      ORDER BY ea.created_at DESC
    `, [userId]);

    const domainPerf = await executeQuery<any[]>(`
      SELECT eg.name as groupName,
        COUNT(ea.id) as attempts,
        ROUND(AVG(ea.percentage), 2) as avgScore
      FROM exam_attempts ea
      JOIN exams e ON ea.exam_id = e.id
      JOIN exam_groups eg ON e.group_id = eg.id
      WHERE ea.user_id = ? AND ea.status = 'submitted'
      GROUP BY eg.id, eg.name
    `, [userId]);

    return { user: userResult[0], attempts, domainPerformance: domainPerf };
  }

  async getScoreDistribution(): Promise<any> {
    const rows = await executeQuery<any[]>(`
      SELECT
        SUM(CASE WHEN percentage < 25 THEN 1 ELSE 0 END) as range_0_25,
        SUM(CASE WHEN percentage >= 25 AND percentage < 50 THEN 1 ELSE 0 END) as range_25_50,
        SUM(CASE WHEN percentage >= 50 AND percentage < 75 THEN 1 ELSE 0 END) as range_50_75,
        SUM(CASE WHEN percentage >= 75 THEN 1 ELSE 0 END) as range_75_100
      FROM exam_attempts WHERE status = 'submitted' AND percentage IS NOT NULL
    `);
    return rows[0];
  }

  async getExamLeaderboard(): Promise<any[]> {
    const rows = await executeQuery<any[]>(`
      SELECT e.id, e.title,
        COUNT(ea.id) as attempts,
        ROUND(AVG(ea.percentage), 2) as avgScore,
        ROUND(SUM(CASE WHEN ea.percentage >= 50 THEN 1 ELSE 0 END) / COUNT(ea.id) * 100, 2) as passRate
      FROM exams e
      JOIN exam_attempts ea ON e.id = ea.exam_id
      WHERE ea.status = 'submitted'
      GROUP BY e.id, e.title
      ORDER BY attempts DESC
      LIMIT 20
    `);
    return rows;
  }
}

export const analyticsService = new AnalyticsService();
