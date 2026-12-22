import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { BrandLogo } from '../assets/logo';

import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { UserDashboardPage } from '../pages/UserDashboardPage';
import { ReportLostPage } from '../pages/ReportLostPage';
import { ReportFoundPage } from '../pages/ReportFoundPage';
import { BrowseItemsPage } from '../pages/BrowseItemsPage';
import { ItemDetailsPage } from '../pages/ItemDetailsPage';
import { MyActivityPage } from '../pages/MyActivityPage';
import { NotificationsPage } from '../pages/NotificationsPage';
import { ProfilePage } from '../pages/ProfilePage';

import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { ManageUsersPage } from '../pages/admin/ManageUsersPage';
import { ManageReportsPage } from '../pages/admin/ManageReportsPage';
import { AiMatchesPage } from '../pages/admin/AiMatchesPage';
import { ManageClaimsPage } from '../pages/admin/ManageClaimsPage';
import { ModerationPage } from '../pages/admin/ModerationPage';
import { ActivityLogsPage } from '../pages/admin/ActivityLogsPage';
import { AdminSettingsPage } from '../pages/admin/AdminSettingsPage';

function AuthLoadingScreen() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3">
      <BrandLogo className="h-10 w-10 animate-pulse" />
      <p className="text-xs font-medium text-[#64748B]">Verifying campus session...</p>
    </div>
  );
}

function RequireAuth({ children }) {
  const { isAuthenticated, authInitializing } = useAuth();
  if (authInitializing) return <AuthLoadingScreen />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function RequireAdmin({ children }) {
  const { isAuthenticated, isAdmin, authInitializing } = useAuth();
  if (authInitializing) return <AuthLoadingScreen />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function PublicOnly({ children }) {
  const { isAuthenticated, isAdmin, authInitializing } = useAuth();
  if (authInitializing) return <AuthLoadingScreen />;
  if (isAuthenticated) {
    return <Navigate to={isAdmin ? '/admin/dashboard' : '/dashboard'} replace />;
  }
  return children;
}

export function AppRoutes() {
  const { isAuthenticated, isAdmin, authInitializing } = useAuth();

  if (authInitializing) {
    return <AuthLoadingScreen />;
  }

  return (
    <Routes>
      <Route
        path="/"
        element={
          <Navigate
            to={isAuthenticated ? (isAdmin ? '/admin/dashboard' : '/dashboard') : '/login'}
            replace
          />
        }
      />

      {/* Public Auth Routes */}
      <Route
        path="/login"
        element={
          <PublicOnly>
            <LoginPage />
          </PublicOnly>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnly>
            <RegisterPage />
          </PublicOnly>
        }
      />

      {/* User Portal Routes */}
      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <UserDashboardPage />
          </RequireAuth>
        }
      />
      <Route
        path="/report-lost"
        element={
          <RequireAuth>
            <ReportLostPage />
          </RequireAuth>
        }
      />
      <Route
        path="/report-found"
        element={
          <RequireAuth>
            <ReportFoundPage />
          </RequireAuth>
        }
      />
      <Route
        path="/browse"
        element={
          <RequireAuth>
            <BrowseItemsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/items/:id"
        element={
          <RequireAuth>
            <ItemDetailsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/my-activity"
        element={
          <RequireAuth>
            <MyActivityPage />
          </RequireAuth>
        }
      />
      <Route
        path="/notifications"
        element={
          <RequireAuth>
            <NotificationsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/profile"
        element={
          <RequireAuth>
            <ProfilePage />
          </RequireAuth>
        }
      />

      {/* Admin Console Routes */}
      <Route
        path="/admin/dashboard"
        element={
          <RequireAdmin>
            <AdminDashboardPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/users"
        element={
          <RequireAdmin>
            <ManageUsersPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/reports"
        element={
          <RequireAdmin>
            <ManageReportsPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/matches"
        element={
          <RequireAdmin>
            <AiMatchesPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/claims"
        element={
          <RequireAdmin>
            <ManageClaimsPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/moderation"
        element={
          <RequireAdmin>
            <ModerationPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/logs"
        element={
          <RequireAdmin>
            <ActivityLogsPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/admin/settings"
        element={
          <RequireAdmin>
            <AdminSettingsPage />
          </RequireAdmin>
        }
      />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
