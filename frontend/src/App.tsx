import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { checkApiHealth } from "@/api/client";

function HomePage() {
  const [health, setHealth] = useState<string>("Checking backend...");

  useEffect(() => {
    checkApiHealth()
      .then((res) => setHealth(`API: ${res.status} (${res.database})`))
      .catch(() => setHealth("Backend offline or starting"));
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col items-center justify-center px-6 py-16 text-center">
      <span className="mb-4 rounded-full border bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
        Event Management &amp; Registration Platform
      </span>
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
        Launch Event Landing Pages &amp; Collect Free Registrations
      </h1>
      <p className="mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
        Workspace foundation is initialized. Organization authentication, dashboard,
        no-code landing page builder, dynamic forms, and ticketing will plug in here.
      </p>
      <div className="mt-8 rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground shadow-sm">
        {health}
      </div>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<HomePage />} />
      </Routes>
    </BrowserRouter>
  );
}
