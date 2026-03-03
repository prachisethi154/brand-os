import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../utils/api';

export default function ColorSection({ kitId, colors, onUpdate }) {
  const [adding, setAdding] = useState(false);
  const [newHex, setNewHex] = useState('#');
  const [newName, setNewName] = useState('');

  const addColor = async (e) => {
    e.preventDefault();
    const hex = newHex.startsWith('#') ? newHex : `#${newHex}`;
    if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
      toast.error('Enter a valid hex color (e.g. #E63946)');
      return;
    }
    try {
      await api.post(`/brandkits/${kitId}/colors`, { hex, name: newName || null });
      setNewHex('#');
      setNewName('');
      setAdding(false);
      onUpdate();
    } catch {
      toast.error('Failed to add color');
    }
  };

  const deleteColor = async (colorId) => {
    try {
      await api.delete(`/brandkits/${kitId}/colors/${colorId}`);
      onUpdate();
    } catch {
      toast.error('Failed to remove color');
    }
  };

  const copyHex = (hex) => {
    navigator.clipboard.writeText(hex);
    toast.success(`Copied ${hex}`, { duration: 1500 });
  };

  return (
    <section>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Colors</h2>
          <p className="text-xs text-text-tertiary mt-0.5">Brand color palette</p>
        </div>
        <button onClick={() => setAdding(!adding)} className="btn-ghost text-xs">
          {adding ? 'Cancel' : '+ Add color'}
        </button>
      </div>

      <AnimatePresence>
        {adding && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={addColor}
            className="card p-5 mb-4 flex items-end gap-4"
          >
            <div className="flex-1">
              <label className="block text-xs font-medium text-text-secondary mb-1.5">Hex Code</label>
              <div className="flex items-center gap-2">
                <div
                  className="w-10 h-10 rounded-lg border border-border flex-shrink-0"
                  style={{ backgroundColor: /^#[0-9A-Fa-f]{6}$/.test(newHex) ? newHex : '#eee' }}
                />
                <input
                  value={newHex}
                  onChange={(e) => setNewHex(e.target.value)}
                  placeholder="#E63946"
                  className="input"
                  maxLength={7}
                />
              </div>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-text-secondary mb-1.5">Name (optional)</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Brand Red"
                className="input"
              />
            </div>
            <button type="submit" className="btn-primary flex-shrink-0">Add</button>
          </motion.form>
        )}
      </AnimatePresence>

      {colors.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-sm text-text-tertiary">No colors yet. Add colors manually or upload a brand PDF.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {colors.map((color) => (
            <motion.div
              key={color.id}
              layout
              className="card p-3 group relative"
            >
              <div
                className="w-full aspect-square rounded-xl mb-3 cursor-pointer transition-transform duration-200 hover:scale-[1.02]"
                style={{ backgroundColor: color.hex }}
                onClick={() => copyHex(color.hex)}
                title="Click to copy"
              />
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-text-primary truncate">
                    {color.name || 'Unnamed'}
                  </p>
                  <p className="text-xs text-text-tertiary font-mono">{color.hex}</p>
                </div>
                <button
                  onClick={() => deleteColor(color.id)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-surface flex-shrink-0"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}
