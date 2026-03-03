import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../utils/api';

export default function BrandKitCard({ kit, onDelete }) {
  const navigate = useNavigate();

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (!confirm('Delete this brand kit?')) return;
    try {
      await api.delete(`/brandkits/${kit.id}`);
      toast.success('Kit deleted');
      onDelete();
    } catch {
      toast.error('Failed to delete');
    }
  };

  return (
    <div
      onClick={() => navigate(`/kit/${kit.id}`)}
      className="card p-5 cursor-pointer transition-all duration-200 hover:shadow-elevated group"
    >
      {/* Color swatches preview */}
      <div className="flex gap-1.5 mb-4">
        {kit.colors.length > 0 ? (
          kit.colors.slice(0, 6).map((c, i) => (
            <div
              key={i}
              className="w-8 h-8 rounded-lg flex-shrink-0"
              style={{ backgroundColor: c.hex }}
            />
          ))
        ) : (
          <>
            <div className="w-8 h-8 rounded-lg bg-border" />
            <div className="w-8 h-8 rounded-lg bg-border" />
            <div className="w-8 h-8 rounded-lg bg-border" />
          </>
        )}
        {kit.colors.length > 6 && (
          <div className="w-8 h-8 rounded-lg bg-surface flex items-center justify-center text-xs text-text-tertiary">
            +{kit.colors.length - 6}
          </div>
        )}
      </div>

      {/* Kit info */}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-medium text-text-primary">{kit.name}</h3>
          <p className="text-xs text-text-tertiary mt-0.5">
            {kit.colors.length} colors · {kit.fonts.length} fonts · {kit.logos.length} logos
          </p>
        </div>

        <button
          onClick={handleDelete}
          className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg hover:bg-surface"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round">
            <polyline points="3,6 5,6 21,6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
        </button>
      </div>
    </div>
  );
}
