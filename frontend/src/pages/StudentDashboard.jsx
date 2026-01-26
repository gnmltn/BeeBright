import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import authService from '../services/authService';

function StudentDashboard({ setIsAuthenticated }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadUserProfile = async () => {
      try {
        const response = await authService.getProfile();
        setUser(response.data);
      } catch (error) {
        console.error('Failed to load profile:', error);
      } finally {
        setLoading(false);
      }
    };

    loadUserProfile();
  }, []);

  const handleLogout = async () => {
    try {
      await authService.logout();
      setIsAuthenticated(false);
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="spinner border-primary-600 h-12 w-12"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation */}
      <nav className="bg-white shadow-sm">
        <div className="container-custom">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 bg-gradient-to-br from-primary-400 to-primary-600 rounded-xl flex items-center justify-center">
                <span className="text-xl">🐝</span>
              </div>
              <span className="text-xl font-bold text-gray-900 font-display">BeeBright</span>
            </div>

            <div className="flex items-center space-x-4">
              <div className="text-right hidden md:block">
                <p className="text-sm font-medium text-gray-900">
                  {user?.first_name} {user?.last_name}
                </p>
                <p className="text-xs text-gray-500 capitalize">{user?.role}</p>
              </div>
              <button
                onClick={handleLogout}
                className="btn btn-ghost"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="container-custom py-8">
        {/* Welcome Section */}
        <div className="card mb-8 bg-gradient-to-r from-primary-500 to-primary-600 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold font-display mb-2">
                Welcome back, {user?.first_name}! 👋
              </h1>
              <p className="text-primary-50">
                Here's what's happening with your account today.
              </p>
            </div>
            <div className="hidden md:block text-6xl opacity-50">
              {user?.role === 'student' ? '📚' : user?.role === 'tutor' ? '👨‍🏫' : '⚙️'}
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm font-medium">Account Status</p>
                <p className="text-2xl font-bold text-gray-900 mt-1 capitalize">{user?.status}</p>
              </div>
              <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center">
                <svg className="h-6 w-6 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>

          <div className="card hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm font-medium">Email Status</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {user?.email_verified ? 'Verified' : 'Not Verified'}
                </p>
              </div>
              <div className={`h-12 w-12 ${user?.email_verified ? 'bg-blue-100' : 'bg-yellow-100'} rounded-full flex items-center justify-center`}>
                <svg className={`h-6 w-6 ${user?.email_verified ? 'text-blue-600' : 'text-yellow-600'}`} fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                  <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                </svg>
              </div>
            </div>
          </div>

          <div className="card hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm font-medium">Wallet Status</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {user?.wallet_address ? 'Connected' : 'Not Connected'}
                </p>
              </div>
              <div className={`h-12 w-12 ${user?.wallet_address ? 'bg-purple-100' : 'bg-gray-100'} rounded-full flex items-center justify-center`}>
                <span className="text-2xl">🦊</span>
              </div>
            </div>
          </div>
        </div>

        {/* Profile Information */}
        <div className="card">
          <h2 className="text-xl font-bold text-gray-900 font-display mb-4">Profile Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="text-sm font-medium text-gray-500">Email</label>
              <p className="text-gray-900 mt-1">{user?.email}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">Role</label>
              <p className="text-gray-900 mt-1 capitalize">{user?.role}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">Contact Number</label>
              <p className="text-gray-900 mt-1">{user?.contact_number || 'Not provided'}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">Gender</label>
              <p className="text-gray-900 mt-1 capitalize">{user?.gender || 'Not specified'}</p>
            </div>
            {user?.wallet_address && (
              <div className="md:col-span-2">
                <label className="text-sm font-medium text-gray-500">Wallet Address</label>
                <p className="text-gray-900 mt-1 font-mono text-sm break-all">{user?.wallet_address}</p>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <button className="card-flat hover:border-primary-500 hover:shadow-md transition-all text-left">
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 bg-primary-100 rounded-lg flex items-center justify-center">
                <span className="text-xl">📝</span>
              </div>
              <div>
                <p className="font-semibold text-gray-900">Edit Profile</p>
                <p className="text-sm text-gray-500">Update your information</p>
              </div>
            </div>
          </button>

          <button className="card-flat hover:border-primary-500 hover:shadow-md transition-all text-left">
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <span className="text-xl">🔐</span>
              </div>
              <div>
                <p className="font-semibold text-gray-900">Change Password</p>
                <p className="text-sm text-gray-500">Update your password</p>
              </div>
            </div>
          </button>

          <button className="card-flat hover:border-primary-500 hover:shadow-md transition-all text-left">
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 bg-purple-100 rounded-lg flex items-center justify-center">
                <span className="text-xl">⚙️</span>
              </div>
              <div>
                <p className="font-semibold text-gray-900">Settings</p>
                <p className="text-sm text-gray-500">Manage preferences</p>
              </div>
            </div>
          </button>
        </div>
      </main>
    </div>
  );
}

export default StudentDashboard;