import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import CreateOrder from './pages/CreateOrder';
import TrackOrder from './pages/TrackOrder';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ShiftPanel from './pages/ShiftPanel';
import Batches from './pages/Batches';
import { AuthProvider, useAuth } from './context/AuthContext';

// Quick inline navigation link wrapper for layout structure uniformity
function AdminNavbar() {
  const { signOut } = useAuth();
  
  return (
    <nav className="bg-slate-950 text-white px-4 py-3 border-b border-slate-800 shadow-sm flex items-center justify-between">
      <div className="flex items-center gap-6">
        <span className="font-black tracking-tight text-xs bg-white text-slate-950 px-2 py-1 rounded">
          BEBA FLEET ADMIN
        </span>
        <div className="hidden sm:flex items-center gap-4 text-xs font-semibold text-slate-300">
          <a href="/admin" className="hover:text-white transition-colors">Logistics Hub</a>
          <a href="/admin/batches" className="hover:text-white transition-colors">Route Batching</a>
          <a href="/admin/shift" className="hover:text-white transition-colors">Telemetry Shifts</a>
        </div>
      </div>
      <button 
        onClick={() => signOut()} 
        className="text-xs bg-slate-800 hover:bg-slate-700 font-bold px-3 py-1.5 rounded transition-colors"
      >
        Sign Out Terminal
      </button>
    </nav>
  );
}

/**
 * Route Guard Interceptor Rule Component.
 * Bypasses rendering arrays and forces an instant redirection to login if state keys are invalid.
 */
function ProtectedRoute({ children }) {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50">
        <p className="text-xs font-medium text-muted-foreground animate-pulse">
          Validating encryption handshakes...
        </p>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50/50">
      <AdminNavbar />
      <main className="py-6">
        {children}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen bg-white font-sans antialiased text-slate-900">
          <Routes>
            {/* Public Consumer Route Channels */}
            <Route path="/" element={<Home />} />
            <Route path="/order" element={<CreateOrder />} />
            <Route path="/track/:orderId" element={<TrackOrder />} />
            
            {/* Entrance Authentication Gate */}
            <Route path="/login" element={<Login />} />

            {/* Private Protected Administration Workspace Subtrees */}
            <Route path="/admin" element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            } />
            <Route path="/admin/batches" element={
              <ProtectedRoute>
                <Batches />
              </ProtectedRoute>
            } />
            <Route path="/admin/shift" element={
              <ProtectedRoute>
                <ShiftPanel />
              </ProtectedRoute>
            } />

            {/* Global Fallback Redirect Rule to mitigate route drifting */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </Router>
    </AuthProvider>
  );
}