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
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen w-full flex-col overflow-x-clip font-sans antialiased">
          <Header />
          <main className="min-w-0 flex-1">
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
