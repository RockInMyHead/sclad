import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Component, Suspense, lazy, type ComponentType, type ReactNode } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { CookieConsent } from "@/components/editorial/CookieConsent";
import { AdminRoute } from "@/components/auth/AdminRoute";
import { DirectorRoute } from "@/components/auth/DirectorRoute";
import Home from "./pages/Home.tsx";
import Admin from "./pages/Admin.tsx";

function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
  retries = 1,
  timeoutMs = 12000,
) {
  const withTimeout = () =>
    new Promise<{ default: T }>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('Route chunk load timeout')), timeoutMs);
      loader().then(
        (module) => {
          window.clearTimeout(timeout);
          resolve(module);
        },
        (error) => {
          window.clearTimeout(timeout);
          reject(error);
        },
      );
    });

  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        return await withTimeout();
      } catch (error) {
        lastError = error;
        if (attempt < retries) {
          await new Promise((resolve) => window.setTimeout(resolve, 450));
        }
      }
    }
    throw lastError;
  });
}

const Index = lazyWithRetry(() => import("./pages/Index.tsx"));
const Account = lazyWithRetry(() => import("./pages/Account.tsx"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound.tsx"));
const Login = lazyWithRetry(() => import("./pages/Login.tsx"));
const AdminLogin = lazyWithRetry(() => import("./pages/AdminLogin.tsx"));
const ResetPassword = lazyWithRetry(() => import("./pages/ResetPassword.tsx"));
const CookiePolicy = lazyWithRetry(() => import("./pages/CookiePolicy.tsx"));
const PersonalDataConsent = lazyWithRetry(() => import("./pages/PersonalDataConsent.tsx"));
const UserAgreement = lazyWithRetry(() => import("./pages/UserAgreement.tsx"));
const PrivacyPolicy = lazyWithRetry(() => import("./pages/PrivacyPolicy.tsx"));
const AdminWarehouseView = lazyWithRetry(() => import("./pages/AdminWarehouseView.tsx"));
const Employees = lazyWithRetry(() => import("./pages/Employees.tsx"));
const PublicItemView = lazyWithRetry(() => import("./pages/PublicItemView.tsx"));
const PrintConstructor = lazyWithRetry(() => import("./pages/PrintConstructor.tsx"));
const Actions = lazyWithRetry(() => import("./pages/Actions.tsx"));
const Receiving = lazyWithRetry(() => import("./pages/Receiving.tsx"));
const Inventory = lazyWithRetry(() => import("./pages/Inventory.tsx"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#f4f7fb] px-5 text-center">
    <div className="rounded-3xl border border-white/70 bg-white/85 px-6 py-5 text-sm font-bold uppercase tracking-[0.18em] text-slate-500 shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
      Загрузка...
    </div>
  </div>
);

class RouteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Failed to load route', error);
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#f4f7fb] px-5 text-center">
          <div className="max-w-sm rounded-3xl border border-white/70 bg-white/90 px-6 py-5 shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-slate-700">Не удалось загрузить страницу</p>
            <p className="mt-2 text-sm text-slate-500">Обновите страницу. Если сайт был только что обновлен, браузер загрузит свежие файлы.</p>
            <button
              type="button"
              className="mt-4 rounded-2xl bg-slate-950 px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-white"
              onClick={() => window.location.reload()}
            >
              Обновить
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <RouteErrorBoundary>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/cookies" element={<CookiePolicy />} />
            <Route path="/legal/personal-data" element={<PersonalDataConsent />} />
            <Route path="/legal/terms" element={<UserAgreement />} />
            <Route path="/legal/privacy" element={<PrivacyPolicy />} />
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <Admin />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/warehouse/:companyId"
              element={
                <AdminRoute>
                  <AdminWarehouseView />
                </AdminRoute>
              }
            />
            <Route
              path="/employees"
              element={
                <DirectorRoute>
                  <Employees />
                </DirectorRoute>
              }
            />
            <Route
              path="/app"
              element={
                <ProtectedRoute permission="view_warehouse">
                  <Index />
                </ProtectedRoute>
              }
            />
            <Route
              path="/account"
              element={
                <ProtectedRoute>
                  <Account />
                </ProtectedRoute>
              }
            />
            <Route
              path="/constructor"
              element={
                <ProtectedRoute permission="view_warehouse">
                  <PrintConstructor />
                </ProtectedRoute>
              }
            />
            <Route
              path="/actions"
              element={
                <ProtectedRoute permission="view_warehouse">
                  <Actions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/actions/receiving"
              element={
                <ProtectedRoute permission="view_warehouse">
                  <Receiving />
                </ProtectedRoute>
              }
            />
            <Route
              path="/actions/inventory"
              element={
                <ProtectedRoute permission="view_warehouse">
                  <Inventory />
                </ProtectedRoute>
              }
            />
            <Route path="/public/item/:id" element={<PublicItemView />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
        <CookieConsent />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
