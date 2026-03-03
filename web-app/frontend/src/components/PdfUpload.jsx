import { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../utils/api';

export default function PdfUpload({ onClose, onComplete }) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [kitName, setKitName] = useState('');

  const { getRootProps, getInputProps, isDragActive, acceptedFiles } = useDropzone({
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
  });

  const handleUpload = async () => {
    if (acceptedFiles.length === 0) {
      toast.error('Please select a PDF file');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('pdf', acceptedFiles[0]);
    formData.append('name', kitName || acceptedFiles[0].name.replace('.pdf', ''));

    try {
      const res = await api.post('/brandkits/upload-pdf', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          setProgress(Math.round((e.loaded * 100) / e.total));
        }
      });

      onComplete(res.data.kit);
    } catch (err) {
      toast.error('Upload failed. Try again.');
      setUploading(false);
    }
  };

  const file = acceptedFiles[0];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
        className="relative w-full max-w-lg bg-surface-raised rounded-2xl overflow-hidden"
        style={{ boxShadow: 'var(--shadow-modal)' }}
      >
        <div className="p-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold tracking-tight">Upload Brand Book</h2>
            <button onClick={onClose} className="btn-ghost p-1.5">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {/* Kit name */}
          <div className="mb-5">
            <label className="block text-xs font-medium text-text-secondary mb-2">Kit Name</label>
            <input
              type="text"
              value={kitName}
              onChange={(e) => setKitName(e.target.value)}
              placeholder="e.g. TII Brand Kit"
              className="input"
            />
          </div>

          {/* Dropzone */}
          <div
            {...getRootProps()}
            className={`
              border-2 border-dashed rounded-xl p-10 text-center cursor-pointer
              transition-all duration-200
              ${isDragActive ? 'border-brand-400 bg-brand-50' : 'border-border hover:border-border-hover'}
              ${file ? 'bg-brand-50/50 border-brand-200' : ''}
            `}
          >
            <input {...getInputProps()} />

            {file ? (
              <div>
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-brand-100 mb-3">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d4533d" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14,2 14,8 20,8" />
                  </svg>
                </div>
                <p className="text-sm font-medium text-text-primary">{file.name}</p>
                <p className="text-xs text-text-secondary mt-1">
                  {(file.size / 1024 / 1024).toFixed(1)} MB
                </p>
              </div>
            ) : (
              <div>
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-surface mb-3">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17,8 12,3 7,8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                </div>
                <p className="text-sm text-text-primary font-medium">
                  Drop your brand book here
                </p>
                <p className="text-xs text-text-tertiary mt-1">PDF up to 50MB</p>
              </div>
            )}
          </div>

          {/* Upload progress */}
          {uploading && (
            <div className="mt-4">
              <div className="h-1 bg-border rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-text-primary rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
              <p className="text-xs text-text-secondary mt-2 text-center">
                {progress < 100 ? 'Uploading...' : 'Parsing brand elements...'}
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 mt-6">
            <button onClick={onClose} className="btn-secondary flex-1" disabled={uploading}>
              Cancel
            </button>
            <button
              onClick={handleUpload}
              className="btn-primary flex-1"
              disabled={!file || uploading}
              style={{ opacity: (!file || uploading) ? 0.5 : 1 }}
            >
              {uploading ? 'Processing...' : 'Extract Brand Kit'}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
