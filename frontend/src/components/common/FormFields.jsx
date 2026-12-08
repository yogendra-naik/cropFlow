export function Input({ label, error, helperText, className = '', id, ...props }) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-[#17231D] mb-1.5">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full rounded-lg border px-3 py-2 text-sm text-[#17231D] bg-white focus:outline-none focus:ring-2 focus:ring-[#075B3C]/25 focus:border-[#075B3C] disabled:bg-gray-100 disabled:text-gray-500 ${
          error ? 'border-[#DC5252]' : 'border-gray-300'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-[#DC5252]">{error}</p>}
      {!error && helperText && <p className="mt-1 text-xs text-[#17231D]/60">{helperText}</p>}
    </div>
  );
}

export function Select({ label, error, helperText, options = [], placeholder, className = '', id, ...props }) {
  const selectId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-medium text-[#17231D] mb-1.5">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full rounded-lg border px-3 py-2 text-sm text-[#17231D] bg-white focus:outline-none focus:ring-2 focus:ring-[#075B3C]/25 focus:border-[#075B3C] disabled:bg-gray-100 disabled:text-gray-500 ${
          error ? 'border-[#DC5252]' : 'border-gray-300'
        } ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => {
          const val = typeof opt === 'string' ? opt : opt.value;
          const lbl = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={val} value={val}>
              {lbl}
            </option>
          );
        })}
      </select>
      {error && <p className="mt-1 text-xs text-[#DC5252]">{error}</p>}
      {!error && helperText && <p className="mt-1 text-xs text-[#17231D]/60">{helperText}</p>}
    </div>
  );
}
