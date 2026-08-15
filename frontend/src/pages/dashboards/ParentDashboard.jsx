import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSchool } from '../../context/SchoolContext';

const ParentDashboard = () => {
  const { user, logout } = useAuth();
  const { school } = useSchool();
  const navigate = useNavigate();

  // Handle logout asynchronously
  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout error in ParentDashboard:', error);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {school?.logo ? (
              <img src={school.logo} alt="Logo" className="h-10 w-auto max-w-[140px] object-contain" />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center font-bold text-base shadow-sm">
                👨‍👩‍👧
              </div>
            )}
            <div>
              <h1 className="font-bold text-slate-800 text-lg">Parent Portal</h1>
              <p className="text-xs text-slate-500">School Management System</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm font-semibold text-slate-800">
              {user?.name || user?.email || 'Parent'}
            </span>
            <button
              onClick={handleLogout}
              className="bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-700 font-medium px-4 py-2 rounded-xl text-sm transition"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm text-center">
          <div className="w-16 h-16 bg-blue-50 text-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Parent Dashboard</h2>
          <p className="text-slate-500 text-sm max-w-md mx-auto">
            Welcome, {user?.name || 'Parent'}! View your children's academic progress, attendance records, and pay school fees.
          </p>
        </div>
      </main>
    </div>
  );
};

export default ParentDashboard;
