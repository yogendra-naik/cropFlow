import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'bg-[#075B3C] text-white hover:bg-[#063D2E] focus:ring-[#075B3C]/30',
  secondary: 'bg-[#EAF6EE] text-[#075B3C] hover:bg-[#d7ede0] focus:ring-[#075B3C]/20',
  outline: 'border border-gray-300 bg-white text-[#17231D] hover:bg-gray-50 focus:ring-gray-200',
  danger: 'bg-[#DC5252] text-white hover:bg-red-700 focus:ring-[#DC5252]/30',
  ghost: 'text-[#17231D] hover:bg-gray-100 focus:ring-gray-200',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}
