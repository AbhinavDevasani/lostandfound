import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { MessageProvider } from './context/MessageContext';
import MainLayout from './layouts/MainLayout';
import ProtectedRoute from './components/ProtectedRoute';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ReportLostPage = lazy(() => import('./pages/ReportLostPage'));
const ReportFoundPage = lazy(() => import('./pages/ReportFoundPage'));
const ExploreItemsPage = lazy(() => import('./pages/ExploreItemsPage'));
const MyReportsPage = lazy(() => import('./pages/MyReportsPage'));
const ItemDetailPage = lazy(() => import('./pages/ItemDetailPage'));
const MatchesPage = lazy(() => import('./pages/MatchesPage'));
const MatchDetailPage = lazy(() => import('./pages/MatchDetailPage'));
const VerificationsPage = lazy(() => import('./pages/VerificationsPage'));
const VerificationPage = lazy(() => import('./pages/VerificationPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const AgentActivityPage = lazy(() => import('./pages/AgentActivityPage'));
const HelpCenterPage = lazy(() => import('./pages/HelpCenterPage'));
const AboutUsPage = lazy(() => import('./pages/AboutUsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ReportEditPage = lazy(() => import('./pages/ReportEditPage'));

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[50vh] items-center justify-center text-sm text-[#64748B]"
    >
      Loading page...
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <MessageProvider>
        <AuthProvider>
          <SocketProvider>
            <MainLayout>
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <ProfilePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/help" element={<HelpCenterPage />} />
                  <Route path="/about" element={<AboutUsPage />} />

                  <Route
                    path="/explore"
                    element={
                      <ProtectedRoute>
                        <ExploreItemsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/my-reports"
                    element={
                      <ProtectedRoute>
                        <MyReportsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/my-reports/:id/edit"
                    element={
                      <ProtectedRoute>
                        <ReportEditPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/items/:id"
                    element={
                      <ProtectedRoute>
                        <ItemDetailPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <DashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/report-lost"
                    element={
                      <ProtectedRoute>
                        <ReportLostPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/report-found"
                    element={
                      <ProtectedRoute>
                        <ReportFoundPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/matches"
                    element={
                      <ProtectedRoute>
                        <MatchesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/matches/:id"
                    element={
                      <ProtectedRoute>
                        <MatchDetailPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/verifications"
                    element={
                      <ProtectedRoute>
                        <VerificationsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/verification/:matchId"
                    element={
                      <ProtectedRoute>
                        <VerificationPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/notifications"
                    element={
                      <ProtectedRoute>
                        <NotificationsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminDashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/agent-activity"
                    element={
                      <ProtectedRoute adminOnly>
                        <AgentActivityPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </MainLayout>
          </SocketProvider>
        </AuthProvider>
      </MessageProvider>
    </BrowserRouter>
  );
}
