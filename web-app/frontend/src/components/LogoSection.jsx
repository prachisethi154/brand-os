import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../utils/api';

export default function LogoSection({ kitId, logos, onUpdate }) {
  const onDrop = useCallback(async (acceptedFiles) => {
    for (const file of acceptedFiles) {
      const formData = new FormData();
      formData.append('logo', file);
      try {
        await api.post(`/brandkits/${kitId}/logos`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } catch {
        toast.error(`Failed to upload ${file.name}`);
      }
    }
    onUpdate();
    toast.success('Logo(s) uploaded');
  }, [kitId, onUpdate]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/svg+xml': ['.svg'],
      'image/webp': ['.webp'],
    },
  });

  const deleteLogo = async (logoId) => {
    try {
      await api.delete(`/brandkits/${kitId}/logos/${logoId}`);
      onUpdate();
    } catch {
      toast.error('Failed to remove logo');
    }
  };

  const downloadLogo = (logo) => {
    const link = document.createElement('a');
    link.href = logo.filePath;
    link.download = logo.originalName || logo.filename;
    link.click();
  };

  return (
    <section>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Logos</h2>
          <p className="text-xs text-text-tertiary mt-0.5">Approved logo assets</p>
        </div>
      </div>

      {/* Upload zone */}
      <div
        {...getRootProps()}
        className={`
          card p-6 text-center cursor-pointer mb-4
          transition-all duration-200 border-2 border-dashed
          ${isDragActive ? 'border-brand-400 bg-brand-50' : 'border-border hover:border-border-hover'}
        `}
      >
        <input {...getInputProps()} />
        <div className="flex items-center justify-center gap-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21,15 16,10 5,21" />
          </svg>
          <span className="text-sm text-text-secondary">
            Drop logo files here or click to browse
          </span>
          <span className="text-xs text-text-tertiary">PNG, JPG, SVG, WebP</span>
        </div>
      </div>

      {/* Logo grid */}
      {logos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {logos.map((logo) => (
            <motion.div
              key={logo.id}
              layout
              className="card p-4 group relative"
            >
              <div className="aspect-square rounded-xl bg-surface flex items-center justify-center p-4 mb-3">
                <img
                  src={logo.filePath}
                  alt={logo.originalName}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <p className="text-xs text-text-secondary truncate">{logo.originalName}</p>

              {/* Actions overlay */}
              <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => downloadLogo(logo)}
                  className="p-1.5 rounded-lg bg-surface-raised/90 backdrop-blur-sm border border-border hover:bg-surface"
                  title="Download"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7,10 12,15 17,10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                </button>
                <button
                  onClick={() => deleteLogo(logo.id)}
                  className="p-1.5 rounded-lg bg-surface-raised/90 backdrop-blur-sm border border-border hover:bg-surface"
                  title="Delete"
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
