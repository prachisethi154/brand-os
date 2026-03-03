import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../utils/api';

const CATEGORIES = ['sans-serif', 'serif', 'monospace', 'display'];

export default function FontSection({ kitId, fonts, onUpdate }) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('sans-serif');
  const [newUsage, setNewUsage] = useState('');

  const addFont = async (e) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error('Enter a font name');
      return;
    }
    try {
      await api.post(`/brandkits/${kitId}/fonts`, {
        name: newName.trim(),
        category: newCategory,
        usage: newUsage || null,
      });
      setNewName('');
      setNewUsage('');
      setAdding(false);
      onUpdate();
    } catch {
      toast.error('Failed to add font');
    }
  };

  const deleteFont = async (fontId) => {
    try {
      await api.delete(`/brandkits/${kitId}/fonts/${fontId}`);
      onUpdate();
    } catch {
      toast.error('Failed to remove font');
    }
  };

  return (
    <section>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Typography</h2>
          <p className="text-xs text-text-tertiary mt-0.5">Approved font families</p>
        </div>
        <button onClick={() => setAdding(!adding)} className="btn-ghost text-xs">
          {adding ? 'Cancel' : '+ Add font'}
        </button>
      </div>

      <AnimatePresence>
        {adding && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={addFont}
            className="card p-5 mb-4 flex items-end gap-4"
          >
            <div className="flex-1">
              <label className="block text-xs font-medium text-text-secondary mb-1.5">Font Name</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Inter"
                className="input"
              />
            </div>
            <div className="w-36">
              <label className="block text-xs font-medium text-text-secondary mb-1.5">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="input"
              >
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-text-secondary mb-1.5">Usage (optional)</label>
              <input
                value={newUsage}
                onChange={(e) => setNewUsage(e.target.value)}
                placeholder="Headings, Body text..."
                className="input"
              />
            </div>
            <button type="submit" className="btn-primary flex-shrink-0">Add</button>
          </motion.form>
        )}
      </AnimatePresence>

      {fonts.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-sm text-text-tertiary">No fonts defined. Add fonts manually or upload a brand PDF.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {fonts.map((font) => (
            <motion.div
              key={font.id}
              layout
              className="card px-5 py-4 flex items-center justify-between group"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center">
                  <span className="text-lg font-semibold text-text-primary" style={{ fontFamily: font.name }}>
                    Aa
                  </span>
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">{font.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-text-tertiary bg-surface px-2 py-0.5 rounded-md">
                      {font.category}
                    </span>
                    {font.usage && (
                      <span className="text-xs text-text-tertiary">{font.usage}</span>
                    )}
                  </div>
                </div>
              </div>

              <button
                onClick={() => deleteFont(font.id)}
                className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg hover:bg-surface"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}
