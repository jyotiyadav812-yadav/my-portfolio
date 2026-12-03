import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DeleteGuardProvider } from './contexts/DeleteGuardContext';
import Login from './pages/Login';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Site from './pages/Site';
import Nav from './pages/Nav';
import Profile from './pages/Profile';
import Skills from './pages/Skills';
import Tools from './pages/Tools';
import Projects from './pages/Projects';
import Blog from './pages/Blog';
import BlogManager from './pages/BlogManager';
import Seo from './pages/Seo';
import Education from './pages/Education';
import Faq from './pages/Faq';
import Contact from './pages/Contact';
import Footer from './pages/Footer';
import Style from './pages/Style';
import Messages from './pages/Messages';
import Admins from './pages/Admins';
import Account from './pages/Account';

function ProtectedRoute({ children }) {
  const { user, loading, adminLoading, isAdmin } = useAuth();

  if (!user && (loading || adminLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="flex flex-col items-center gap-3 text-muted text-sm">
          <span className="w-8 h-8 rounded-full border-2 border-border border-t-lavender animate-spin" />
          Checking access...
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (adminLoading && !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="flex flex-col items-center gap-3 text-muted text-sm">
          <span className="w-8 h-8 rounded-full border-2 border-border border-t-lavender animate-spin" />
          Checking access...
        </div>
      </div>
    );
  }

  if (!isAdmin) return <Navigate to="/login" replace />;

  return children;
}

const routerBase =
  import.meta.env.BASE_URL === '/' ? '/' : import.meta.env.BASE_URL.replace(/\/$/, '');

function App() {
  return (
    <HelmetProvider>
      <AuthProvider>
          <BrowserRouter basename={routerBase}>
          <DeleteGuardProvider>
            <Routes>
            <Route path="login" element={<Login />} />
            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Dashboard />} />
              <Route path="site" element={<Site />} />
              <Route path="nav" element={<Nav />} />
              <Route path="profile" element={<Profile />} />
              <Route path="contact" element={<Contact />} />
              <Route path="footer" element={<Footer />} />
              <Route path="style" element={<Style />} />
              <Route path="skills" element={<Skills />} />
              <Route path="tools" element={<Tools />} />
              <Route path="education" element={<Education />} />
              <Route path="faq" element={<Faq />} />
              <Route path="projects" element={<Projects />} />
              <Route path="blog" element={<Blog />} />
              <Route path="blog" element={<BlogManager />} />
              <Route path="seo" element={<Seo />} />
              <Route path="messages" element={<Messages />} />
              <Route path="admins" element={<Admins />} />
              <Route path="account" element={<Account />} />
              <Route path="*" element={<Navigate to="" replace />} />
            </Route>
            <Route path="*" element={<Navigate to="" replace />} />
            </Routes>
          </DeleteGuardProvider>
        </BrowserRouter>
      </AuthProvider>
    </HelmetProvider>
  );
}

export default App;
