import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense, lazy } from "react";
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

const Index = lazy(() => import("./pages/Index.tsx"));
const Account = lazy(() => import("./pages/Account.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const Login = lazy(() => import("./pages/Login.tsx"));
const ResetPassword = lazy(() => import("./pages/ResetPassword.tsx"));
const CookiePolicy = lazy(() => import("./pages/CookiePolicy.tsx"));
const PersonalDataConsent = lazy(() => import("./pages/PersonalDataConsent.tsx"));
const UserAgreement = lazy(() => import("./pages/UserAgreement.tsx"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy.tsx"));
const AdminWarehouseView = lazy(() => import("./pages/AdminWarehouseView.tsx"));
const Employees = lazy(() => import("./pages/Employees.tsx"));
const PublicItemView = lazy(() => import("./pages/PublicItemView.tsx"));
const PrintConstructor = lazy(() => import("./pages/PrintConstructor.tsx"));
const Actions = lazy(() => import("./pages/Actions.tsx"));
const Receiving = lazy(() => import("./pages/Receiving.tsx"));
const Inventory = lazy(() => import("./pages/Inventory.tsx"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#f4f7fb] px-5 text-center">
    <div className="rounded-3xl border border-white/70 bg-white/85 px-6 py-5 text-sm font-bold uppercase tracking-[0.18em] text-slate-500 shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
      Загрузка...
    </div>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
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
        <CookieConsent />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
