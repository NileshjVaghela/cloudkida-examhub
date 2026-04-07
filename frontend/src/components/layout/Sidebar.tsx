'use client';

import { useAuth } from '../../contexts/AuthContext';
import Link from 'next/link';

export const Sidebar: React.FC = () => {
  const { isAdmin } = useAuth();

  return (
    <aside className="w-64 bg-gray-50 min-h-screen border-r">
      <nav className="mt-8 px-4">
        <div className="space-y-2">
          <Link
            href="/dashboard"
            className="flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100"
          >
            Dashboard
          </Link>
          
          <Link
            href="/coupon"
            className="flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100"
          >
            Exam Coupon
          </Link>

          <Link
            href="/exams"
            className="flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100"
          >
            Available Exams
          </Link>
          
          <Link
            href="/attempts"
            className="flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100"
          >
            My Attempts
          </Link>
          
          {isAdmin && (
            <div className="pt-4 mt-4 border-t">
              <p className="px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Admin
              </p>
              <div className="mt-2 space-y-2">
                <Link
                  href="/admin"
                  className="flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100"
                >
                  Admin Dashboard
                </Link>
                <Link
                  href="/admin/exams"
                  className="flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100"
                >
                  Manage Exams
                </Link>
                <Link
                  href="/admin/coupons"
                  className="flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100"
                >
                  Manage Coupons
                </Link>
                <Link
                  href="/admin/groups"
                  className="flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100"
                >
                  Manage Groups
                </Link>
                <Link
                  href="/admin/exams"
                  className="flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100"
                >
                  Manage Questions
                </Link>
                <Link
                  href="/admin/analytics"
                  className="flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-gray-100"
                >
                  Analytics
                </Link>
              </div>
            </div>
          )}
        </div>
      </nav>
    </aside>
  );
};
