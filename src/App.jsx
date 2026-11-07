import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
// Add page imports here
import Login from "@/pages/Login";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import OAuthConsent from "@/pages/OAuthConsent";
import Layout from "@/components/bot/Layout";
import Home from "@/pages/Home";
import Opportunities from "@/pages/Opportunities";
import Missions from "@/pages/Missions";
import MissionStory from "@/pages/MissionStory";
import Trust from "@/pages/Trust";
import Proof from "@/pages/Proof";
import BusinessTwin from "@/pages/BusinessTwin";
import Approvals from "@/pages/Approvals";
import Tasks from "@/pages/Tasks";
import Pipeline from "@/pages/Pipeline";
import ExecutiveReport from "@/pages/ExecutiveReport";
import MoneyDesk from "@/pages/MoneyDesk";
import ClientSetup from "@/pages/ClientSetup";
import SafetyCenter from "@/pages/SafetyCenter";
import LeadSheet from "@/pages/LeadSheet";
import Dashboard from "@/pages/Dashboard";
import Connect from "@/pages/Connect";
import DashboardCardPreview from "@/components/bot/DashboardCardPreview";
import ControlCenter from "@/pages/ControlCenter";
import ClientLaunch from "@/pages/ClientLaunch";
import Settings from "@/pages/Settings";
import About from "@/pages/About";
import Contact from "@/pages/Contact";
import ProofWall from "@/pages/ProofWall";
import SalesWorkspace from "@/pages/SalesWorkspace";
import SalesV2 from "@/pages/SalesV2";
import WebsiteRequests from "@/pages/WebsiteRequests";
import Employees from "@/pages/Employees";
import HardeningCheck from "@/pages/HardeningCheck";
import CertificationTracker from "@/pages/CertificationTracker";

const PUBLIC_PATHS = new Set(["/login", "/register", "/forgot-password", "/reset-password", "/oauth/consent", "/about", "/contact", "/results"]);

const AuthenticatedApp = () => {
  const location = useLocation();
  const { user, isAuthenticated, authChecked, isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  // Auth routes are rendered exclusively by the outer <Routes> in App().
  // Return null here so this component's catch-all "*" doesn't ALSO match them
  // and stack <PageNotFound> on top of the real auth page (the "register" 404
  // and the mobile overflow from two stacked min-h-screen containers).
  if (PUBLIC_PATHS.has(location.pathname)) return null;

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // A completed auth check with no authenticated user must never render a
  // protected route. Send the visitor through BOT's own login page and preserve
  // the intended in-app destination so setup and other flows resume cleanly.
  if (authChecked && !isAuthenticated) {
    const returnTo = location.pathname + location.search;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }

  // Sales Closers are restricted to the dedicated sales workspace even for
  // authenticated routes that sit outside the admin Layout (for example /setup).
  // Backend authorization remains authoritative; this closes the direct-URL UI gap.
  if (user?.role === 'sales_closer' && location.pathname !== '/sales-v2' && location.pathname !== '/dev/hardening-check') {
    return <Navigate to="/sales-v2" replace />;
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/website-requests" element={<WebsiteRequests />} />
      <Route element={<Layout />}>
        <Route path="/" element={<ControlCenter />} />
        <Route path="/mission-control" element={<Home />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/opportunities" element={<Opportunities />} />
        <Route path="/missions" element={<Missions />} />
        <Route path="/missions/:missionId/story" element={<MissionStory />} />
        <Route path="/trust" element={<Trust />} />
        <Route path="/ai-manager" element={<Trust />} />
        <Route path="/proof" element={<Proof />} />
        <Route path="/proof-ledger" element={<Proof />} />
        <Route path="/business-twin" element={<BusinessTwin />} />
        <Route path="/approvals" element={<Approvals />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/pipeline" element={<Pipeline />} />
        <Route path="/report" element={<ExecutiveReport />} />
        <Route path="/money" element={<MoneyDesk />} />
        <Route path="/safety" element={<SafetyCenter />} />
        <Route path="/leads/:leadId" element={<LeadSheet />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/connect" element={<Connect />} />
        <Route path="/client-launch" element={<ClientLaunch />} />
        <Route path="/employees" element={<Employees />} />
        <Route path="/certification" element={<CertificationTracker />} />
      </Route>
      <Route path="/setup" element={<ClientSetup />} />
      <Route path="/sales" element={<SalesWorkspace />} />
      <Route path="/sales-v2" element={<SalesV2 />} />
      {import.meta.env.DEV && <Route path="/dev/preview" element={<DashboardCardPreview />} />}
      {import.meta.env.DEV && <Route path="/dev/control-center" element={<ControlCenter />} />}
      <Route path="/dev/hardening-check" element={<HardeningCheck />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Navigate to="/login" replace />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/oauth/consent" element={<OAuthConsent />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/results" element={<ProofWall />} />
          </Routes>
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App