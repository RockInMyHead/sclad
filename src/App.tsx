import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Home from "./pages/Home.tsx";
import Index from "./pages/Index.tsx";
import Account from "./pages/Account.tsx";
import NotFound from "./pages/NotFound.tsx";
import Login from "./pages/Login.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import CookiePolicy from "./pages/CookiePolicy.tsx";
import PersonalDataConsent from "./pages/PersonalDataConsent.tsx";
import UserAgreement from "./pages/UserAgreement.tsx";
import PrivacyPolicy from "./pages/PrivacyPolicy.tsx";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { CookieConsent } from "@/components/editorial/CookieConsent";
import { AdminRoute } from "@/components/auth/AdminRoute";
import { DirectorRoute } from "@/components/auth/DirectorRoute";
import Admin from "./pages/Admin.tsx";
import AdminWarehouseView from "./pages/AdminWarehouseView.tsx";
import Employees from "./pages/Employees.tsx";
import PublicItemView from "./pages/PublicItemView.tsx";
import PrintConstructor from "./pages/PrintConstructor.tsx";
import Actions from "./pages/Actions.tsx";
import Receiving from "./pages/Receiving.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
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
          <Route path="/public/item/:id" element={<PublicItemView />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        <CookieConsent />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
