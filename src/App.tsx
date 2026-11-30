import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './lib/auth-context.tsx';
import Header from './components/Header.tsx';
import Footer from './components/Footer.tsx';
import ScholarshipChatbot from './components/ScholarshipChatbot.tsx';
import HomePage from './pages/HomePage.tsx';
import DiscoverPage from './pages/DiscoverPage.tsx';
import ScholarshipDetailPage from './pages/ScholarshipDetailPage.tsx';
import CampusMapPage from './pages/CampusMapPage.tsx';
import AboutPage from './pages/AboutPage.tsx';
import HowItWorksPage from './pages/HowItWorksPage.tsx';
import ProvidersPage from './pages/ProvidersPage.tsx';
import ReportPage from './pages/ReportPage.tsx';
import LoginPage from './pages/LoginPage.tsx';
import SignUpPage from './pages/SignUpPage.tsx';
import DashboardPage from './pages/DashboardPage.tsx';
import AdminPage from './pages/AdminPage.tsx';
import PartnerPortalPage from './pages/PartnerPortalPage.tsx';

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col font-sans antialiased">
          {mapsQuotaExceeded && (
            <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
              <span>
                Google Maps Platform quota reached. If you are the app owner, visit{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-amber-950 underline hover:text-amber-800"
                >
                  maps developer site
                </a>{' '}
                for instructions to update your account.
              </span>
            </div>
          )}
          <Header />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/scholarships/:slug" element={<ScholarshipDetailPage />} />
              <Route path="/campus-map" element={<CampusMapPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/how-it-works" element={<HowItWorksPage />} />
              <Route path="/providers" element={<ProvidersPage />} />
              <Route path="/partner" element={<PartnerPortalPage />} />
              <Route path="/report" element={<ReportPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignUpPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
          <ScholarshipChatbot />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
