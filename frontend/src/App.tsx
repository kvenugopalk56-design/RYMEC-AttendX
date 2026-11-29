import React from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { FacultyDashboard } from './pages/FacultyDashboard';
import { AdminDashboard } from './pages/AdminDashboard';

function RoleRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#060B18] text-slate-200 font-mono text-sm">
        Initializing RYMEC AttendX...
      </div>
    );
  }

  if (!user) return <LoginPage />;

  switch (user.role) {
    case 'STUDENT':
      return <StudentDashboard />;
    case 'FACULTY':
      return <FacultyDashboard />;
    case 'ADMIN':
    case 'DEPT_ADMIN':
      return <AdminDashboard />;
    default:
      return <LoginPage />;
  }
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RoleRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
