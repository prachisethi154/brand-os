import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../utils/api';
import ColorSection from '../components/ColorSection';
import FontSection from '../components/FontSection';
import LogoSection from '../components/LogoSection';

export default function BrandKitDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [kit, setKit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState('');

  const fetchKit = async () => {
    try {
      const res = await api.get(`/brandkits/${id}`);
      setKit(res.data.kit);
      setName(res.data.kit.name);
    } catch {
      toast.error('Kit not found');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchKit(); }, [id]);

  const saveName = async () => {
    try {
      await api.patch(`/brandkits/${id}`, { name });
      setEditingName(false);
      setKit(prev => ({ ...prev, name }));
    } catch {
      toast.error('Failed to update name');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-border border-t-text-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!kit) return null;

  return (
    <div className="min-h-screen bg-surface">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-surface/80 backdrop-blur-xl border-b border-border">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="btn-ghost p-1.5">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <polyline points="15,18 9,12 15,6" />
              </svg>
            </button>

            {editingName ? (
              <form onSubmit={(e) => { e.preventDefault(); saveName(); }} className="flex items-center gap-2">
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={saveName}
                  className="input py-1.5 px-3 text-sm w-48"
                />
              </form>
            ) : (
              <button
                onClick={() => setEditingName(true)}
                className="font-semibold text-sm tracking-tight hover:text-text-secondary transition-colors"
              >
                {kit.name}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="text-xs text-text-tertiary hidden sm:block">
              {kit.colors.length} colors · {kit.fonts.length} fonts · {kit.logos.length} logos
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-5xl mx-auto px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-10"
        >
          {/* Colors */}
          <ColorSection kitId={id} colors={kit.colors} onUpdate={fetchKit} />

          {/* Fonts */}
          <FontSection kitId={id} fonts={kit.fonts} onUpdate={fetchKit} />

          {/* Logos */}
          <LogoSection kitId={id} logos={kit.logos} onUpdate={fetchKit} />
        </motion.div>
      </main>
    </div>
  );
}
