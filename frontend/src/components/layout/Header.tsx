'use client';

import { useAuth } from '../../contexts/AuthContext';
import Link from 'next/link';

export const Header: React.FC = () => {
  const { user, logout, isAdmin } = useAuth();

  return (
    <header className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center">
            <Link href="/dashboard" className="text-xl font-bold text-blue-600">
              CloudKida ExamHub
            </Link>
          </div>
          
          <nav className="flex items-center space-x-4">
            <Link href="/dashboard" className="text-gray-700 hover:text-blue-600">
              Dashboard
            </Link>
            {isAdmin && (
              <>
                <Link href="/admin/exams" className="text-gray-700 hover:text-blue-600">
                  Manage Exams
                </Link>
                <Link href="/admin/analytics" className="text-gray-700 hover:text-blue-600">
                  Analytics
                </Link>
              </>
            )}
            
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">{user?.email}</span>
              <button
                onClick={logout}
                className="text-sm text-red-600 hover:text-red-800"
              >
                Logout
              </button>
            </div>
          </nav>
        </div>
      </div>
    </header>
  );
};
