import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useSchool } from '../../context/SchoolContext';
import api from '../../utils/axios';

// Section Components
import SchoolManagement from '../settings/SchoolManagement';
import WhiteLabelBranding from '../branding/BrandingSettings';
import SchoolSettings from '../settings/SchoolSettings';
import UserManagement from '../settings/UserManagement';

const SuperAdminHub = () => {
  const { user } = useAuth();
  const { school } = useSchool();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Active Tab derived from URL query string (?tab=schools)
  const tabFromUrl = searchParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState(tabFromUrl);

  // Stats for Executive Overview Tab
  const [stats, setStats] = useState({
    totalSchools: 0,
    activeLicenses: 0,
    expiringLicenses: 0,
    totalUsers: 0,
    loading: true
  });
  const [recentSchools, setRecentSchools] = useState([]);

  useEffect(() => {
    setActiveTab(tabFromUrl);
  }, [tabFromUrl]);

  const handleTabChange = (newTab) => {
    setActiveTab(newTab);
    setSearchParams({ tab: newTab });
  };

  useEffect(() => {
    const fetchOverviewStats = async () => {
      try {
        const [schoolsRes, usersRes] = await Promise.all([
          api.get('/api/v1/settings/all-schools').catch(() => ({ data: { data: [] } })),
          api.get('/api/v1/users').catch(() => ({ data: { data: [] } }))
        ]);

        const allSchools = schoolsRes.data?.data || [];
        const allUsers = usersRes.data?.data || [];

        const now = new Date();
        const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

        let activeCount = 0;
        let expiringCount = 0;

        allSchools.forEach((s) => {
          if (s.is_licensed !== 0) activeCount++;
          if (s.license_expiry) {
            const expiryDate = new Date(s.license_expiry);
            const diff = expiryDate.getTime() - now.getTime();
            if (diff > 0 && diff <= thirtyDaysMs) {
              expiringCount++;
            }
          }
        });

        setStats({
          totalSchools: allSchools.length,
          activeLicenses: activeCount,
          expiringLicenses: expiringCount,
          totalUsers: allUsers.length,
          loading: false
        });
        setRecentSchools(allSchools.slice(0, 5));
      } catch (err) {
        console.error('Error fetching overview stats:', err);
        setStats((prev) => ({ ...prev, loading: false }));
      }
    };

    if (activeTab === 'overview') {
      fetchOverviewStats();
    }
  }, [activeTab]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        
        {/* Master Control Desk Header Banner */}
        <div 
          style={{
            background: `linear-gradient(135deg, ${school?.secondary_color || '#0f172a'} 0%, ${school?.primary_color || '#1e1b4b'} 100%)`
          }}
          className="text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-500/20 flex flex-col md:flex-row md:items-center justify-between gap-6"
        >
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <span className="px-3 py-1 bg-amber-500/20 text-amber-400 text-[10px] font-black rounded-full border border-amber-500/30 uppercase tracking-widest">
                Master Executive Hub ⚡
              </span>
              <span className="text-purple-200 text-xs font-semibold">
                • Vendor Management HQ
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight flex items-center gap-2">
              Super Admin Control Center 🎛️
            </h1>
            <p className="text-purple-200 text-xs sm:text-sm mt-1.5 max-w-2xl leading-relaxed">
              Unified SaaS control center for multi-tenant school licensing, white-label branding, global system preferences, and user administrative access.
            </p>
          </div>

          {/* Quick Action Badges */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => handleTabChange('schools')}
              style={{ backgroundColor: school?.button_color || '#2563eb' }}
              className="px-4 py-2.5 hover:brightness-110 text-white font-extrabold text-xs rounded-xl shadow-lg transition flex items-center space-x-2"
            >
              <span>➕</span>
              <span>Manage Schools</span>
            </button>
            <button
              onClick={() => handleTabChange('branding')}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-extrabold text-xs rounded-xl border border-white/20 shadow-md transition flex items-center space-x-2"
            >
              <span>🎨</span>
              <span>White-Label Branding</span>
            </button>
          </div>
        </div>

        {/* Unified Tab Navigation Bar */}
        <div className="bg-white rounded-2xl p-2 border border-slate-200 shadow-sm flex flex-wrap gap-2 overflow-x-auto">
          <button
            onClick={() => handleTabChange('overview')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'overview'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>📊</span>
            <span>Executive Overview</span>
          </button>

          <button
            onClick={() => handleTabChange('schools')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'schools'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>🎛️</span>
            <span>Client Schools & Licenses</span>
          </button>

          <button
            onClick={() => handleTabChange('branding')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'branding'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>🎨</span>
            <span>White-Label & Branding</span>
          </button>

          <button
            onClick={() => handleTabChange('settings')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'settings'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>⚙️</span>
            <span>School Profile & Settings</span>
          </button>

          <button
            onClick={() => handleTabChange('users')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 shrink-0 ${
              activeTab === 'users'
                ? 'bg-slate-900 text-white shadow-md'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>👥</span>
            <span>User Access Control</span>
          </button>
        </div>

        {/* Tab Content Display */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Metric KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">Total Client Schools</p>
                  <h3 className="text-3xl font-black text-slate-900 mt-1">
                    {stats.loading ? '...' : stats.totalSchools}
                  </h3>
                  <span className="text-[11px] text-emerald-600 font-extrabold mt-1 block">Active SaaS Subscriptions</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-2xl font-bold">
                  🏫
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">Licensed Tenants</p>
                  <h3 className="text-3xl font-black text-slate-900 mt-1">
                    {stats.loading ? '...' : stats.activeLicenses}
                  </h3>
                  <span className="text-[11px] text-blue-600 font-extrabold mt-1 block">100% Verified Accounts</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl font-bold">
                  🔑
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">Expiring Licenses (30D)</p>
                  <h3 className="text-3xl font-black text-amber-600 mt-1">
                    {stats.loading ? '...' : stats.expiringLicenses}
                  </h3>
                  <span className="text-[11px] text-amber-600 font-extrabold mt-1 block">Renewal Reminders Sent</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-2xl font-bold">
                  ⏳
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">Total SaaS Users</p>
                  <h3 className="text-3xl font-black text-slate-900 mt-1">
                    {stats.loading ? '...' : stats.totalUsers}
                  </h3>
                  <span className="text-[11px] text-purple-600 font-extrabold mt-1 block">Across All Tenant Schools</span>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center text-2xl font-bold">
                  👥
                </div>
              </div>
            </div>

            {/* Quick Actions & Recent Tenants Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Recent Registered Client Schools */}
              <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                    <span>🏫</span>
                    <span>Registered Client Schools Overview</span>
                  </h3>
                  <button
                    onClick={() => handleTabChange('schools')}
                    className="text-xs font-extrabold text-indigo-600 hover:text-indigo-800 transition"
                  >
                    View All Schools →
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                        <th className="p-3">ID & School Name</th>
                        <th className="p-3">Plan Tier</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {recentSchools.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50 transition">
                          <td className="p-3">
                            <span className="font-bold text-slate-900 block">{s.name}</span>
                            <span className="text-[10px] text-slate-400">ID #{s.id} • {s.email || 'No email'}</span>
                          </td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-extrabold text-[10px] rounded-md uppercase">
                              {s.plan_tier || 'pro'}
                            </span>
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 text-[10px] font-extrabold rounded-md uppercase ${
                              s.is_licensed !== 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                            }`}>
                              {s.is_licensed !== 0 ? 'Active License' : 'Locked'}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <button
                              onClick={() => handleTabChange('schools')}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg text-[11px] transition"
                            >
                              Manage 🎛️
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Super Admin Quick Launch Hub */}
              <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-2xl p-6 shadow-md space-y-4 border border-indigo-500/20">
                <h3 className="font-extrabold text-base flex items-center gap-2 text-amber-400">
                  <span>⚡</span>
                  <span>Super Admin Quick Launch</span>
                </h3>
                <p className="text-xs text-purple-200 leading-relaxed">
                  Fast access shortcuts to provision new schools, customize white-label branding, or manage system accounts.
                </p>

                <div className="space-y-2.5 pt-2">
                  <button
                    onClick={() => handleTabChange('schools')}
                    className="w-full p-3 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold text-left transition flex items-center justify-between border border-white/10"
                  >
                    <span className="flex items-center gap-2">
                      <span>➕</span>
                      <span>Register New Client School</span>
                    </span>
                    <span>→</span>
                  </button>

                  <button
                    onClick={() => handleTabChange('branding')}
                    className="w-full p-3 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold text-left transition flex items-center justify-between border border-white/10"
                  >
                    <span className="flex items-center gap-2">
                      <span>🎨</span>
                      <span>Customize White-Label Theme</span>
                    </span>
                    <span>→</span>
                  </button>

                  <button
                    onClick={() => handleTabChange('users')}
                    className="w-full p-3 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold text-left transition flex items-center justify-between border border-white/10"
                  >
                    <span className="flex items-center gap-2">
                      <span>👥</span>
                      <span>Add / Manage User Accounts</span>
                    </span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Embedded Sub-Section Panels */}
        {activeTab === 'schools' && <SchoolManagement embedded={true} />}
        {activeTab === 'branding' && <WhiteLabelBranding embedded={true} />}
        {activeTab === 'settings' && <SchoolSettings embedded={true} />}
        {activeTab === 'users' && <UserManagement embedded={true} />}

      </div>
    </DashboardLayout>
  );
};

export default SuperAdminHub;
