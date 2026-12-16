/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, Suspense, lazy } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from "./LanguageContext";
import { ensureDefaultCredentials } from "./utils/seedCredentials";
import ProtectedRoute from "./ProtectedRoute";
import RegisterPinGuard from "./components/admin/RegisterPinGuard";
import ProjectPinGuard from "./components/admin/ProjectPinGuard";
import FollowupPinGuard from "./components/admin/followup/FollowupPinGuard";
import EmailPinGuard from "./components/admin/email/EmailPinGuard";
import { FollowupLanguageProvider } from "./contexts/FollowupLanguageContext";
import { Loader2 } from "lucide-react";

// Lazy-loaded pages for optimized production bundle splitting
const Home = lazy(() => import("./pages/Home"));
const ProjectDirectory = lazy(() => import("./ProjectDirectory"));
const SettingsPage = lazy(() => import("./SettingsPage"));
const AdminDashboard = lazy(() => import("./AdminDashboard"));
const AgentAttendanceSheet = lazy(() => import("./pages/Admin/AgentAttendanceSheet"));
const AttendanceSettingsPage = lazy(() => import("./pages/Admin/AttendanceSettingsPage"));
const AttendanceSettingsPinGuard = lazy(() => import("./components/admin/attendance/AttendanceSettingsPinGuard"));
const AdminPage = lazy(() => import("./pages/Admin/AdminPage"));
const Register = lazy(() => import("./pages/Admin/Register"));
const RegisterSettingsPage = lazy(() => import("./pages/Admin/SettingsPage"));
const RegisterSettingsPinGuard = lazy(() => import("./components/admin/settings/RegisterSettingsPinGuard"));
const Followup = lazy(() => import("./pages/Admin/Followup"));
const FollowupSettingsPage = lazy(() => import("./pages/Admin/FollowupSettingsPage"));
const FollowupSettingsPinGuard = lazy(() => import("./components/admin/followup/settings/FollowupSettingsPinGuard"));
const Email = lazy(() => import("./pages/Admin/Email"));
const EmailSettingsPage = lazy(() => import("./pages/Admin/EmailSettingsPage"));
const Correction = lazy(() => import("./pages/Correction"));
const JobApplicationForm = lazy(() => import("./pages/JobApplicationForm"));
const FormMedical = lazy(() => import("./pages/FormMedical"));
const CompleteEmployeeForm = lazy(() => import("./pages/CompleteEmployeeForm"));
const AssessmentStartPage = lazy(() => import("./pages/AssessmentStartPage"));
const AssessmentCandidatePage = lazy(() => import("./pages/AssessmentCandidatePage"));
const AssessmentAdminPage = lazy(() => import("./pages/AssessmentAdminPage"));
const AssessmentAuthGuard = lazy(() => import("./components/admin/assessment/AssessmentAuthGuard"));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#110195]/5 via-white to-[#FC9905]/5">
      <div className="flex flex-col items-center gap-3 p-6 rounded-2xl bg-white/70 backdrop-blur-md border border-white/60 shadow-xl">
        <Loader2 className="w-10 h-10 text-[#110195] animate-spin" />
        <p className="text-sm font-medium text-slate-600">Chargement...</p>
      </div>
    </div>
  );
}

const applyGlobalTheme = () => {
  try {
    const saved = localStorage.getItem('theme') || localStorage.getItem('home_theme');
    const isDark = saved === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.classList.toggle('light', !isDark);
  } catch {
    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
  }
};

export default function App() {
  useEffect(() => {
    applyGlobalTheme();
    ensureDefaultCredentials();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'theme' || e.key === 'home_theme') {
        applyGlobalTheme();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return (
    <LanguageProvider>
      <Router>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/project" element={<ProjectPinGuard><ProjectDirectory /></ProjectPinGuard>} />
            <Route path="/projects" element={<ProjectPinGuard><ProjectDirectory /></ProjectPinGuard>} />
            <Route path="/project/settings" element={<ProjectPinGuard><SettingsPage /></ProjectPinGuard>} />
            <Route path="/project/setting" element={<ProjectPinGuard><SettingsPage /></ProjectPinGuard>} />
            <Route path="/form" element={<JobApplicationForm />} />
            <Route path="/formmedical" element={<FormMedical />} />
            <Route path="/completeform/:employeeParam" element={<CompleteEmployeeForm />} />
            <Route path="/completeform" element={<CompleteEmployeeForm />} />
            <Route path="/completform/:employeeParam" element={<CompleteEmployeeForm />} />
            <Route path="/completform" element={<CompleteEmployeeForm />} />
            <Route path="/assessment" element={<AssessmentStartPage />} />
            <Route path="/assessment/settings" element={<AssessmentAuthGuard><AssessmentAdminPage /></AssessmentAuthGuard>} />
            <Route path="/assessment/:slug" element={<AssessmentCandidatePage />} />
            <Route path="/attendance" element={<AgentAttendanceSheet />} />
            <Route
              path="/attendance/settings"
              element={
                <AttendanceSettingsPinGuard>
                  <AttendanceSettingsPage />
                </AttendanceSettingsPinGuard>
              }
            />
            <Route
              path="/attendance/setting"
              element={
                <AttendanceSettingsPinGuard>
                  <AttendanceSettingsPage />
                </AttendanceSettingsPinGuard>
              }
            />
            <Route
              path="/admin/register"
              element={
                <RegisterPinGuard>
                  <Register />
                </RegisterPinGuard>
              }
            />
            <Route path="/admin/register/settings" element={<RegisterSettingsPinGuard><RegisterSettingsPage /></RegisterSettingsPinGuard>} />
            <Route path="/admin/settings-register" element={<RegisterSettingsPinGuard><RegisterSettingsPage /></RegisterSettingsPinGuard>} />
            <Route
              path="/email"
              element={
                <EmailPinGuard>
                  <Email />
                </EmailPinGuard>
              }
            />
            <Route
              path="/email/setting"
              element={
                <EmailPinGuard>
                  <EmailSettingsPage />
                </EmailPinGuard>
              }
            />
            <Route
              path="/email/settings"
              element={
                <EmailPinGuard>
                  <EmailSettingsPage />
                </EmailPinGuard>
              }
            />
            <Route
              path="/followup"
              element={
                <FollowupPinGuard>
                  <FollowupLanguageProvider>
                    <Followup />
                  </FollowupLanguageProvider>
                </FollowupPinGuard>
              }
            />
            <Route
              path="/followup/setting"
              element={
                <FollowupLanguageProvider>
                  <FollowupSettingsPinGuard>
                    <FollowupSettingsPage />
                  </FollowupSettingsPinGuard>
                </FollowupLanguageProvider>
              }
            />
            <Route
              path="/followup/settings"
              element={
                <FollowupLanguageProvider>
                  <FollowupSettingsPinGuard>
                    <FollowupSettingsPage />
                  </FollowupSettingsPinGuard>
                </FollowupLanguageProvider>
              }
            />
            <Route path="/correction" element={<Correction />} />
            <Route path="/corrections" element={<Correction />} />
            <Route path="/admin-panel" element={<AdminPage />} />
            <Route path="/settings" element={<Navigate to="/project/settings" replace />} />
            <Route path="/setting" element={<Navigate to="/project/settings" replace />} />
            <Route path="/history" element={<Navigate to="/project/settings" replace />} />
            <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
          </Routes>
        </Suspense>
      </Router>
    </LanguageProvider>
  );
}
