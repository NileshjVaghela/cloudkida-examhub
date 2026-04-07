'use client';

import { useMemo } from 'react';
import { Attempt } from '../types/api';

interface PerformanceChartProps {
  attempts: Attempt[];
  className?: string;
}

export const PerformanceChart: React.FC<PerformanceChartProps> = ({ 
  attempts, 
  className = '' 
}) => {
  const chartData = useMemo(() => {
    const evaluatedAttempts = attempts
      .filter(attempt => attempt.status === 'EVALUATED' && attempt.percentage !== undefined)
      .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime())
      .slice(-10); // Show last 10 attempts

    if (evaluatedAttempts.length === 0) return null;

    const maxScore = Math.max(...evaluatedAttempts.map(a => a.percentage!));
    const minScore = Math.min(...evaluatedAttempts.map(a => a.percentage!));
    const range = maxScore - minScore || 1;

    return evaluatedAttempts.map((attempt, index) => ({
      attempt,
      index,
      x: (index / (evaluatedAttempts.length - 1 || 1)) * 100,
      y: 100 - ((attempt.percentage! - minScore) / range) * 80, // 80% of chart height
    }));
  }, [attempts]);

  if (!chartData || chartData.length === 0) {
    return (
      <div className={`bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg p-8 text-center ${className}`}>
        <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 00-2-2z" />
        </svg>
        <p className="text-gray-500">No performance data available</p>
        <p className="text-sm text-gray-400">Complete some exams to see your progress</p>
      </div>
    );
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  };

  // Create SVG path for the line
  const pathData = chartData
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ');

  return (
    <div className={`bg-white p-6 rounded-lg shadow ${className}`}>
      <h3 className="text-lg font-medium text-gray-900 mb-4">Performance Trend</h3>
      
      <div className="relative">
        <svg
          viewBox="0 0 100 100"
          className="w-full h-64 border border-gray-200 rounded"
          preserveAspectRatio="none"
        >
          {/* Grid lines */}
          <defs>
            <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#f3f4f6" strokeWidth="0.5"/>
            </pattern>
          </defs>
          <rect width="100" height="100" fill="url(#grid)" />
          
          {/* Performance line */}
          <path
            d={pathData}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          
          {/* Data points */}
          {chartData.map((point, index) => (
            <g key={index}>
              <circle
                cx={point.x}
                cy={point.y}
                r="3"
                fill="#3b82f6"
                vectorEffect="non-scaling-stroke"
              />
              {/* Tooltip on hover */}
              <circle
                cx={point.x}
                cy={point.y}
                r="8"
                fill="transparent"
                className="cursor-pointer"
              >
                <title>
                  {formatDate(point.attempt.startedAt)}: {point.attempt.percentage?.toFixed(1)}%
                </title>
              </circle>
            </g>
          ))}
          
          {/* Y-axis labels */}
          <text x="2" y="15" fontSize="3" fill="#6b7280">100%</text>
          <text x="2" y="55" fontSize="3" fill="#6b7280">50%</text>
          <text x="2" y="95" fontSize="3" fill="#6b7280">0%</text>
        </svg>
        
        {/* X-axis labels */}
        <div className="flex justify-between mt-2 text-xs text-gray-500">
          <span>{formatDate(chartData[0].attempt.startedAt)}</span>
          {chartData.length > 1 && (
            <span>{formatDate(chartData[chartData.length - 1].attempt.startedAt)}</span>
          )}
        </div>
      </div>
      
      {/* Chart summary */}
      <div className="mt-4 grid grid-cols-3 gap-4 text-center">
        <div>
          <div className="text-lg font-semibold text-blue-600">
            {chartData[chartData.length - 1].attempt.percentage?.toFixed(1)}%
          </div>
          <div className="text-xs text-gray-500">Latest Score</div>
        </div>
        <div>
          <div className="text-lg font-semibold text-green-600">
            {Math.max(...chartData.map(d => d.attempt.percentage!)).toFixed(1)}%
          </div>
          <div className="text-xs text-gray-500">Best Score</div>
        </div>
        <div>
          <div className="text-lg font-semibold text-purple-600">
            {(chartData.reduce((sum, d) => sum + d.attempt.percentage!, 0) / chartData.length).toFixed(1)}%
          </div>
          <div className="text-xs text-gray-500">Average</div>
        </div>
      </div>
    </div>
  );
};
