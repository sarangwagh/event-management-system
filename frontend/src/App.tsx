import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { AuthProvider } from "@/hooks/useAuth";
import { DashboardPage } from "@/pages/DashboardPage";
import { EventManagementPage } from "@/pages/EventManagementPage";
import { EventStudioPage } from "@/pages/EventStudioPage";
import { HomePage } from "@/pages/HomePage";
import { LoginPage } from "@/pages/LoginPage";
import { PublicEventPage } from "@/pages/PublicEventPage";
import { RegistrationConfirmationPage } from "@/pages/RegistrationConfirmationPage";
import { SignupPage } from "@/pages/SignupPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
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
