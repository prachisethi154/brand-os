import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../utils/api';
import PdfUpload from '../components/PdfUpload';
import BrandKitCard from '../components/BrandKitCard';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [kits, setKits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);

  const fetchKits = useCallback(async () => {
    try {
      const res = await api.get('/brandkits');
      setKits(res.data.kits);
    } catch (err) {
      toast.error('Failed to load brand kits');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchKits(); }, [fetchKits]);

  const handleUploadComplete = (newKit) => {
    setShowUpload(false);
    fetchKits();
    toast.success('Brand kit created');
    navigate(`/kit/${newKit.id}`);
  };

  return (
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-surface/80 backdrop-blur-xl border-b border-border">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-text-primary flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <circle cx="17.5" cy="17.5" r="3.5" />
              </svg>
            </div>
            <span className="font-semibold text-sm tracking-tight">Brand OS</span>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-text-tertiary hidden sm:block">{user?.email}</span>
            <button onClick={logout} className="btn-ghost text-xs">Sign out</button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-5xl mx-auto px-6 py-12">
        <div className="flex items-end justify-between mb-10">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Brand Kits</h1>
            <p className="text-text-secondary text-sm mt-1">
              Upload a brand book or create a kit from scratch.
            </p>
          </div>
          <button onClick={() => setShowUpload(true)} className="btn-primary">
            <span className="flex items-center gap-2">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              New Kit
            </span>
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-6 h-6 border-2 border-border border-t-text-primary rounded-full animate-spin" />
          </div>
        ) : kits.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card p-16 text-center"
          >
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-surface mb-5">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14,2 14,8 20,8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <line x1="9" y1="15" x2="15" y2="15" />
              </svg>
            </div>
            <h3 className="text-base font-medium text-text-primary mb-1">No brand kits yet</h3>
            <p className="text-sm text-text-secondary mb-6 max-w-xs mx-auto">
              Upload a brand book PDF to automatically extract your colors, fonts, and logos.
            </p>
            <button onClick={() => setShowUpload(true)} className="btn-primary">
              Upload Brand Book
            </button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <AnimatePresence>
              {kits.map((kit, i) => (
                <motion.div
                  key={kit.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <BrandKitCard kit={kit} onDelete={fetchKits} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* Upload Modal */}
      <AnimatePresence>
        {showUpload && (
          <PdfUpload onClose={() => setShowUpload(false)} onComplete={handleUploadComplete} />
        )}
      </AnimatePresence>
    </div>
  );
}
