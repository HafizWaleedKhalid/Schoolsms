import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { useSchool } from '../../context/SchoolContext';
import api from '../../utils/axios';

const SchoolManagement = ({ embedded = false }) => {
  const { school } = useSchool();
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [message, setMessage] = useState(null);

  // Add School Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newSchoolData, setNewSchoolData] = useState({
    name: '',
    email: '',
    phone: '',
    plan_tier: 'pro'
  });
  const [createSubmitting, setCreateSubmitting] = useState(false);

  const fetchSchools = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/v1/settings/all-schools');
      if (res.data?.success) {
        setSchools(res.data.data || []);
      }
    } catch (err) {
      console.error('Error fetching schools:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchools();
  }, []);

  const handleCreateSchoolSubmit = async (e) => {
    e.preventDefault();
    if (!newSchoolData.name.trim()) {
      alert('Please enter a School Name.');
      return;
    }
    try {
      setCreateSubmitting(true);
      const res = await api.post('/api/v1/settings/schools', newSchoolData);
      if (res.data?.success) {
        setMessage(`Successfully registered "${newSchoolData.name}" (#${res.data.data.id})`);
        setSchools((prev) => [...prev, res.data.data]);
        setIsAddModalOpen(false);
        setNewSchoolData({ name: '', email: '', phone: '', plan_tier: 'pro' });
        setTimeout(() => setMessage(null), 3500);
      }
    } catch (err) {
      console.error('Error creating school:', err);
      alert(err.response?.data?.message || 'Failed to register new school.');
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleToggleFeature = async (schoolId, field, currentValue) => {
    try {
      setSavingId(schoolId);
      const newValue = currentValue ? 0 : 1;
      const res = await api.put(`/api/v1/settings/schools/${schoolId}/features`, {
        [field]: newValue
      });

      if (res.data?.success) {
        setMessage(`Updated feature settings for School #${schoolId}`);
        setSchools((prev) =>
          prev.map((s) => (s.id === schoolId ? { ...s, [field]: newValue } : s))
        );
        setTimeout(() => setMessage(null), 3000);
      }
    } catch (err) {
      console.error('Error updating feature toggle:', err);
      alert('Failed to update feature setting');
    } finally {
      setSavingId(null);
    }
  };

  const handlePlanChange = async (schoolId, newPlan) => {
    try {
      setSavingId(schoolId);
      let presetFeatures = {};
      if (newPlan === 'basic') {
        presetFeatures = { feature_ai_insights: 0, feature_ai_test_gen: 0, feature_id_cards: 0, feature_timetable: 0 };
      } else if (newPlan === 'pro') {
        presetFeatures = { feature_ai_insights: 0, feature_ai_test_gen: 0, feature_id_cards: 1, feature_timetable: 1 };
      } else if (newPlan === 'enterprise') {
        presetFeatures = { feature_ai_insights: 1, feature_ai_test_gen: 1, feature_id_cards: 1, feature_timetable: 1 };
      }

      const res = await api.put(`/api/v1/settings/schools/${schoolId}/features`, {
        plan_tier: newPlan,
        ...presetFeatures
      });

      if (res.data?.success) {
        setMessage(`Updated Plan Tier to ${newPlan.toUpperCase()} for School #${schoolId}`);
        setSchools((prev) =>
          prev.map((s) => (s.id === schoolId ? { ...s, plan_tier: newPlan, ...presetFeatures } : s))
        );
        setTimeout(() => setMessage(null), 3000);
      }
    } catch (err) {
      console.error('Error updating plan tier:', err);
      alert('Failed to update plan tier');
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteSchool = async (schoolId, schoolName) => {
    if (schoolId === 1) {
      alert('Master Tenant School #1 cannot be deleted.');
      return;
    }
    if (!window.confirm(`Are you sure you want to delete "${schoolName}" (#${schoolId})? This action cannot be undone.`)) {
      return;
    }
    try {
      setSavingId(schoolId);
      const res = await api.delete(`/api/v1/settings/schools/${schoolId}`);
      if (res.data?.success) {
        setMessage(`Deleted client school "${schoolName}" (#${schoolId})`);
        setSchools((prev) => prev.filter((s) => s.id !== schoolId));
        setTimeout(() => setMessage(null), 3000);
      }
    } catch (err) {
      console.error('Error deleting school:', err);
      alert(err.response?.data?.message || 'Failed to delete client school.');
    } finally {
      setSavingId(null);
    }
  };

  const content = (
      <div className="space-y-6">
        {/* Header Desk */}
        {!embedded && (
          <div 
            style={{
              background: `linear-gradient(135deg, ${school?.secondary_color || '#0f172a'} 0%, ${school?.primary_color || '#1e1b4b'} 100%)`
            }}
            className="text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-purple-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div>
              <div className="flex items-center space-x-2 mb-1">
                <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-400 text-[10px] font-extrabold rounded-full border border-amber-500/30 uppercase tracking-widest">
                  Super Admin Control Desk
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Client School & Feature License Management 🎛️
              </h1>
              <p className="text-purple-200 text-xs sm:text-sm mt-1">
                Manage client school subscriptions, plan tiers, and 1-click feature access toggles.
              </p>
            </div>

            <button
              onClick={() => setIsAddModalOpen(true)}
              style={{ backgroundColor: school?.button_color || '#2563eb' }}
              className="px-5 py-3 hover:brightness-110 text-white font-extrabold text-xs rounded-2xl shadow-lg transition flex items-center space-x-2 shrink-0 self-start md:self-auto"
            >
              <span className="text-base">➕</span>
              <span>Register New Client School</span>
            </button>
          </div>
        )}

        {message && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <span>✅</span>
            <span>{message}</span>
          </div>
        )}

        {/* School List Cards */}
        {loading ? (
          <div className="p-12 text-center text-slate-500 text-sm font-semibold animate-pulse">
            Loading tenant school registry...
          </div>
        ) : (
          <div className="space-y-4">
            {schools.map((sch) => (
              <div
                key={sch.id}
                className="bg-white rounded-3xl p-6 border border-purple-100 shadow-sm space-y-4 hover:border-purple-300 transition"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-50 pb-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-700 font-extrabold flex items-center justify-center text-sm shrink-0">
                      #{sch.id}
                    </div>
                    <div>
                      <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                        {sch.name}
                        {sch.id === 1 && (
                          <span className="text-[9px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold uppercase">
                            Master Tenant
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Vendor: {sch.vendor_name || 'Waleed Technologies'} • Email: {sch.email || 'N/A'} • Phone: {sch.phone || 'N/A'}
                      </p>
                    </div>
                  </div>

                  {/* Plan Tier Selector & Delete Button */}
                  <div className="flex items-center space-x-3 shrink-0">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-slate-600">Plan Tier:</span>
                      <select
                        value={sch.plan_tier || 'enterprise'}
                        onChange={(e) => handlePlanChange(sch.id, e.target.value)}
                        disabled={savingId === sch.id}
                        className="bg-purple-50 border border-purple-200 rounded-xl px-3 py-1.5 text-xs font-bold text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
                      >
                        <option value="basic">Basic Plan (Core ERP)</option>
                        <option value="pro">Pro Plan (+ ID Cards & Timetable)</option>
                        <option value="enterprise">Enterprise AI Plan (+ Groq Llama AI)</option>
                      </select>
                    </div>

                    {sch.id !== 1 && (
                      <button
                        onClick={() => handleDeleteSchool(sch.id, sch.name)}
                        disabled={savingId === sch.id}
                        className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold rounded-xl transition flex items-center space-x-1"
                        title={`Delete ${sch.name}`}
                      >
                        <span>🗑️</span>
                        <span>Delete Client</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 1-Click Feature Toggle Grid */}
                <div>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-3">
                    Feature Access License Controls
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* Toggle 1: Executive AI Operational Insights */}
                    <div
                      onClick={() => handleToggleFeature(sch.id, 'feature_ai_insights', sch.feature_ai_insights)}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                        sch.feature_ai_insights
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <div className="leading-tight">
                        <p className="text-xs font-bold">⚡ AI Operational Insights</p>
                        <p className="text-[10px] opacity-80">Groq Llama-3.3 Daily Agent</p>
                      </div>
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase ${sch.feature_ai_insights ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'}`}>
                        {sch.feature_ai_insights ? 'ON' : 'OFF'}
                      </span>
                    </div>

                    {/* Toggle 2: AI Test Generator */}
                    <div
                      onClick={() => handleToggleFeature(sch.id, 'feature_ai_test_gen', sch.feature_ai_test_gen)}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                        sch.feature_ai_test_gen
                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <div className="leading-tight">
                        <p className="text-xs font-bold">✨ AI Test Generator</p>
                        <p className="text-[10px] opacity-80">Automated Exam Papers</p>
                      </div>
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase ${sch.feature_ai_test_gen ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-700'}`}>
                        {sch.feature_ai_test_gen ? 'ON' : 'OFF'}
                      </span>
                    </div>

                    {/* Toggle 3: ID Card Generator */}
                    <div
                      onClick={() => handleToggleFeature(sch.id, 'feature_id_cards', sch.feature_id_cards)}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                        sch.feature_id_cards
                          ? 'bg-purple-50/70 border-purple-200 text-purple-900'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <div className="leading-tight">
                        <p className="text-xs font-bold">🪪 ID Card Generator</p>
                        <p className="text-[10px] opacity-80">Printable Badges</p>
                      </div>
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase ${sch.feature_id_cards ? 'bg-purple-600 text-white' : 'bg-slate-300 text-slate-700'}`}>
                        {sch.feature_id_cards ? 'ON' : 'OFF'}
                      </span>
                    </div>

                    {/* Toggle 4: Class Routine & Timetable */}
                    <div
                      onClick={() => handleToggleFeature(sch.id, 'feature_timetable', sch.feature_timetable)}
                      className={`p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                        sch.feature_timetable
                          ? 'bg-purple-50/70 border-purple-200 text-purple-900'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <div className="leading-tight">
                        <p className="text-xs font-bold">📅 Class Timetable</p>
                        <p className="text-[10px] opacity-80">Routines & Schedules</p>
                      </div>
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase ${sch.feature_timetable ? 'bg-purple-600 text-white' : 'bg-slate-300 text-slate-700'}`}>
                        {sch.feature_timetable ? 'ON' : 'OFF'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Register New Client School Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-purple-100 space-y-6">
            <div className="flex items-center justify-between border-b border-purple-50 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Register New Client School 🏫</h3>
                <p className="text-xs text-slate-500">Create a new tenant school entity in MarkazSchool Pro</p>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSchoolSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">
                  School Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bright Future High School"
                  value={newSchoolData.name}
                  onChange={(e) => setNewSchoolData({ ...newSchoolData, name: e.target.value })}
                  className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">Contact Email</label>
                <input
                  type="email"
                  placeholder="e.g. info@brighthigh.edu"
                  value={newSchoolData.email}
                  onChange={(e) => setNewSchoolData({ ...newSchoolData, email: e.target.value })}
                  className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  placeholder="e.g. +92 300 1234567"
                  value={newSchoolData.phone}
                  onChange={(e) => setNewSchoolData({ ...newSchoolData, phone: e.target.value })}
                  className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">Initial Plan Tier</label>
                <select
                  value={newSchoolData.plan_tier}
                  onChange={(e) => setNewSchoolData({ ...newSchoolData, plan_tier: e.target.value })}
                  className="w-full bg-purple-50/50 border border-purple-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-purple-900 focus:outline-none focus:ring-2 focus:ring-purple-600 cursor-pointer"
                >
                  <option value="basic">Basic Plan (Core ERP)</option>
                  <option value="pro">Pro Plan (+ ID Cards & Timetable)</option>
                  <option value="enterprise">Enterprise AI Plan (+ Groq Llama AI)</option>
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end space-x-3 border-t border-purple-50">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs rounded-xl shadow-lg transition flex items-center space-x-1.5"
                >
                  {createSubmitting ? 'Registering...' : '✨ Register School'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  return embedded ? content : <DashboardLayout>{content}</DashboardLayout>;
};

export default SchoolManagement;
