import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { DashboardPage } from "@/pages/DashboardPage";
import { EventManagementPage } from "@/pages/EventManagementPage";
import { EventStudioPage } from "@/pages/EventStudioPage";
import { LoginPage } from "@/pages/LoginPage";
import { PublicEventPage } from "@/pages/PublicEventPage";
import { RegistrationConfirmationPage } from "@/pages/RegistrationConfirmationPage";
import { SignupPage } from "@/pages/SignupPage";

function RootRedirect() {
  const { organization, isLoading } = useAuth();
  if (isLoading) return null;
  return <Navigate to={organization ? "/dashboard" : "/login"} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/event/:slug" element={<PublicEventPage />} />
          <Route
            path="/event/:slug/confirmation/:registrationCode"
            element={<RegistrationConfirmationPage />}
          />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/events/new" element={<EventStudioPage />} />
            <Route path="/events/:eventId/edit" element={<EventStudioPage />} />
            <Route path="/events/:eventId/manage" element={<EventManagementPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
