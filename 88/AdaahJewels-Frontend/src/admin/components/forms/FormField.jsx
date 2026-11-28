import { AlertCircle } from 'lucide-react';

export const FormField = ({
  label,
  name,
  type = 'text',
  value,
  onChange,
  onBlur,
  error,
  placeholder,
  required = false,
  disabled = false,
  options = [],
  rows,
}) => {
  const inputClass = `w-full px-4 py-2.5 border rounded-xl bg-white text-[#1E1B1A] placeholder-[#776C65] text-sm focus:outline-none focus:ring-2 focus:ring-[#D6AE65] transition shadow-xs ${
    error ? 'border-red-500' : 'border-[#ECE5DB]'
  } disabled:bg-[#FAF8F5] disabled:opacity-60 disabled:cursor-not-allowed`;

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-bold uppercase tracking-wider text-[#584E49]">
          {label}
          {required && <span className="text-[#9B1C1C] ml-1">*</span>}
        </label>
      )}

      {type === 'textarea' ? (
        <textarea
          name={name}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          rows={rows || 4}
          disabled={disabled}
          className={inputClass}
        />
      ) : type === 'select' ? (
        <select
          name={name}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          disabled={disabled}
          className={inputClass}
        >
          <option value="">Select an option</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : type === 'checkbox' ? (
        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            name={name}
            checked={Boolean(value)}
            onChange={onChange}
            disabled={disabled}
            className="w-4 h-4 rounded text-[#70243A] focus:ring-[#D6AE65] border-[#ECE5DB]"
          />
          <span className="text-sm font-medium text-[#1E1B1A]">{label}</span>
        </label>
      ) : (
        <input
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          disabled={disabled}
          className={inputClass}
        />
      )}

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-[#9B1C1C] font-medium pt-0.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};

export default FormField;
