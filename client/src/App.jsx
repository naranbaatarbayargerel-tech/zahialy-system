import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { SocketProvider } from './context/SocketContext';
import Layout from './components/Layout';

// User UI (Public)
import Home from './pages/user/Home';
import LoungeDetail from './pages/user/LoungeDetail';
import About from './pages/user/About';
import RestaurantsLounges from './pages/user/RestaurantsLounges';
import Contact from './pages/user/Contact';
import NeedsDiscovery from './pages/user/NeedsDiscovery';
import TermsOfService from './pages/user/TermsOfService';
import PrivacyPolicy from './pages/user/PrivacyPolicy';

// Company Intro
import CompanyIntro from './pages/CompanyIntro';

// Owner Dashboard
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import TableManagement from './pages/TableManagement';
import MenuManagement from './pages/MenuManagement';
import GalleryManagement from './pages/GalleryManagement';
import StaffManagement from './pages/StaffManagement';
const Statistics = lazy(() => import('./pages/Statistics'));
import SubscriptionInfo from './pages/SubscriptionInfo';

// Admin Dashboard
import AdminLogin from './pages/admin/AdminLogin';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminOrganizations from './pages/admin/AdminOrganizations';

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('owner_token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return (
    <SocketProvider>
      <Layout>{children}</Layout>
    </SocketProvider>
  );
}

function AdminProtectedRoute({ children }) {
  const token = localStorage.getItem('admin_token');
  if (!token) {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
}

function App() {
  return (
    <Router>
      <Suspense fallback={<div role="status" className="p-6 text-center">Ачаалж байна...</div>}>
      <Routes>
        {/* User UI — login шаардлагагүй */}
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/restaurants-lounges" element={<RestaurantsLounges />} />
        <Route path="/needs" element={<NeedsDiscovery />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/lounge/:id" element={<LoungeDetail />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />

        {/* Company Introduction / Subscription */}
        <Route path="/for-owners" element={<CompanyIntro />} />

        {/* Owner Dashboard */}
        <Route path="/login" element={<Login />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tables"
          element={
            <ProtectedRoute>
              <TableManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/menu"
          element={
            <ProtectedRoute>
              <MenuManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/gallery"
          element={
            <ProtectedRoute>
              <GalleryManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff"
          element={
            <ProtectedRoute>
              <StaffManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/statistics"
          element={
            <ProtectedRoute>
              <Statistics />
            </ProtectedRoute>
          }
        />
        <Route
          path="/subscription"
          element={
            <ProtectedRoute>
              <SubscriptionInfo />
            </ProtectedRoute>
          }
        />
        <Route path="/checkout" element={<Navigate to="/subscription" replace />} />

        {/* Admin Dashboard */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route
          path="/admin/dashboard"
          element={
            <AdminProtectedRoute>
              <AdminDashboard />
            </AdminProtectedRoute>
          }
        />
        <Route
          path="/admin/organizations"
          element={
            <AdminProtectedRoute>
              <AdminOrganizations />
            </AdminProtectedRoute>
          }
        />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
