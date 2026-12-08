import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './components/Login';
import ForgotPassword from './components/ForgotPassword';
import ResetPassword from './components/ResetPassword';
import Navbar from './components/Navbar';
import Feed from './components/Feed';
import RightRail from './components/RightRail';
import Profile from './components/Profile';
import Gallery from './components/Gallery';
import People from './components/People';
import { ViewState } from './types';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SocketProvider } from './contexts/SocketContext';
import { ToastProvider } from './contexts/ToastContext';
import { PhotoModalProvider } from './contexts/PhotoModalContext';
import ToastContainer from './components/ToastContainer';
import PhotoModal from './components/PhotoModal';
import Inbox from './components/Inbox';
import { ChatHost } from './components/ChatBar';
import InstallPrompt from './components/InstallPrompt';

// MainLayout is no longer used, AppContent routes directly to children within Layout

// Wrapper to handle conditional rendering based on view state
// Ideally we would use proper routes like /profile/:id, but adhering to current structure for now
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';

const AnimatedPage: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15, ease: "linear" }}
    >
      {children}
    </motion.div>
  );
};

// Fuera de AppContent: si se define dentro del render, React lo trata como un
// componente nuevo cada vez y desmonta los paneles (y pierde su estado).
// Inicio: columna central de lectura + columna derecha (desde 1280 px).
// El resto de pantallas usan todo el ancho del contenido.
const Layout = ({ children, view }: { children: React.ReactNode, view: ViewState }) => (
  <div className="app-main min-h-screen">
    {view === ViewState.HOME ? (
      <div className="mx-auto w-full max-w-[1000px] px-4 sm:px-6 lg:px-8 xl:grid xl:grid-cols-[minmax(0,620px)_300px] xl:gap-8 xl:justify-center">
        <main className="min-w-0 w-full max-w-[620px] mx-auto xl:mx-0">{children}</main>
        <aside className="hidden xl:block sticky top-8 self-start max-h-[calc(100vh-64px)] overflow-y-auto pb-4" aria-label="Tu actividad">
          <RightRail />
        </aside>
      </div>
    ) : (
      <main className="mx-auto w-full max-w-[1000px] px-4 sm:px-6 lg:px-8 min-w-0">{children}</main>
    )}
  </div>
);

const AppContent = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center bg-[var(--bg-color)]">Cargando...</div>;
  }

  return (
    <>
      {isAuthenticated && <ToastContainer />}
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={location.pathname}>
          <Route path="/login" element={
            isAuthenticated ? <Navigate to="/" /> : (
              <AnimatedPage>
                <Login />
              </AnimatedPage>
            )
          } />

          <Route path="/forgot-password" element={
            isAuthenticated ? <Navigate to="/" /> : (
              <AnimatedPage>
                <ForgotPassword />
              </AnimatedPage>
            )
          } />

          <Route path="/reset-password/:token" element={
            isAuthenticated ? <Navigate to="/" /> : (
              <AnimatedPage>
                <ResetPassword />
              </AnimatedPage>
            )
          } />

          <Route path="/" element={
            isAuthenticated ? (
              <AnimatedPage>
                <Layout view={ViewState.HOME}>
                  <Feed />
                </Layout>
              </AnimatedPage>
            ) : <Navigate to="/login" />
          } />

          <Route path="/profile" element={
            isAuthenticated ? (
              <AnimatedPage>
                <Layout view={ViewState.PROFILE}>
                  <Profile />
                </Layout>
              </AnimatedPage>
            ) : <Navigate to="/login" />
          } />

          <Route path="/profile/:id" element={
            isAuthenticated ? (
              <AnimatedPage>
                <Layout view={ViewState.PROFILE}>
                  <Profile />
                </Layout>
              </AnimatedPage>
            ) : <Navigate to="/login" />
          } />

          <Route path="/profile/photos/:id" element={
            isAuthenticated ? (
              <AnimatedPage>
                <Layout view={ViewState.PROFILE}>
                  <Gallery />
                </Layout>
              </AnimatedPage>
            ) : <Navigate to="/login" />
          } />

          <Route path="/profile/photos" element={
            isAuthenticated ? (
              <AnimatedPage>
                <Layout view={ViewState.PROFILE}>
                  <Gallery />
                </Layout>
              </AnimatedPage>
            ) : <Navigate to="/login" />
          } />

          <Route path="/people" element={
            isAuthenticated ? (
              <AnimatedPage>
                <Layout view={ViewState.PEOPLE}>
                  <People />
                </Layout>
              </AnimatedPage>
            ) : <Navigate to="/login" />
          } />

          <Route path="/messages" element={
            isAuthenticated ? (
              <AnimatedPage>
                <Layout view={ViewState.PEOPLE}>
                  <Inbox />
                </Layout>
              </AnimatedPage>
            ) : <Navigate to="/login" />
          } />

          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </AnimatePresence>
      {isAuthenticated && <Navbar />}
      {isAuthenticated && <ChatHost />}
      {isAuthenticated && <InstallPrompt />}
    </>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SocketProvider>
          <PhotoModalProvider>
            <ToastProvider>
              <Router>
                <AppContent />
                <PhotoModal />
              </Router>
            </ToastProvider>
          </PhotoModalProvider>
        </SocketProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;