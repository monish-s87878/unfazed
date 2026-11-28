/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/auth/AuthPage';
import { ClientPortalPage } from './pages/client/ClientPortalPage';
import { PublicBookingPage } from './pages/client/PublicBookingPage';
import { AnalyticsView } from './pages/therapist/AnalyticsView';
import { ChatAndNotificationsView } from './pages/therapist/ChatAndNotificationsView';
import { ClientsView } from './pages/therapist/ClientsView';
import { DashboardLayout } from './pages/therapist/DashboardLayout';
import { NotesView } from './pages/therapist/NotesView';
import { OverviewView } from './pages/therapist/OverviewView';
import { PaymentsView } from './pages/therapist/PaymentsView';
import { ScheduleView } from './pages/therapist/ScheduleView';
import { SettingsView } from './pages/therapist/SettingsView';

function ProtectedDashboard({ children }: { children: React.ReactNode }) {
  const { therapist } = useAuth();
  if (!therapist) {
    return <Navigate to="/auth" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/dr-sharma" replace />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/portal/:slug" element={<ClientPortalPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedDashboard>
                <DashboardLayout />
              </ProtectedDashboard>
            }
          >
            <Route index element={<OverviewView />} />
            <Route path="schedule" element={<ScheduleView />} />
            <Route path="clients" element={<ClientsView />} />
            <Route path="notes" element={<NotesView />} />
            <Route path="payments" element={<PaymentsView />} />
            <Route path="messages" element={<ChatAndNotificationsView />} />
            <Route path="analytics" element={<AnalyticsView />} />
            <Route path="settings" element={<SettingsView />} />
          </Route>

          <Route path="/:slug" element={<PublicBookingPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
