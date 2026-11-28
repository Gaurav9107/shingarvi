import { AlertCircle, X } from 'lucide-react';

export const ErrorAlert = ({ message, onClose }) => {
  if (!message) return null;

  return (
    <div
      className="rounded-xl p-4 mb-5 flex items-start gap-3.5 border transition-all"
      style={{
        background: '#FEF2F2',
        borderColor: '#FCA5A5',
        color: '#991B1B',
        boxShadow: '0 1px 3px rgba(185, 28, 28, 0.08)',
      }}
      role="alert"
    >
      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: '#DC2626' }} />
      <div className="flex-1 text-sm font-medium leading-relaxed">
        {message}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg transition-colors hover:bg-red-100 text-red-600"
          aria-label="Dismiss error"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export default ErrorAlert;
