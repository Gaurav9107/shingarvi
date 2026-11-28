export const LoadingSpinner = ({ fullScreen = false, message = 'Loading...', size = 'md', inline = false }) => {
  if (inline) {
    return (
      <span
        className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2 align-middle"
        aria-hidden="true"
      />
    );
  }

  const sizeClasses = {
    sm: 'w-6 h-6 border-2',
    md: 'w-10 h-10 border-3',
    lg: 'w-14 h-14 border-4',
  }[size] || 'w-10 h-10 border-3';

  const container = fullScreen
    ? 'fixed inset-0 flex items-center justify-center bg-[#FAF8F5]/90 backdrop-blur-xs z-50'
    : 'flex items-center justify-center py-8';

  return (
    <div className={container}>
      <div className="text-center flex flex-col items-center">
        <div
          className={`${sizeClasses} border-[#E8E0D5] border-t-[#70243A] rounded-full animate-spin mx-auto mb-3`}
          style={{ borderTopColor: '#70243A' }}
        />
        {message && (
          <p className="text-xs uppercase tracking-widest font-semibold text-[#776C65]">
            {message}
          </p>
        )}
      </div>
    </div>
  );
};

export default LoadingSpinner;
