export function Card({ children, className = '', padding = 'p-5' }) {
  return (
    <div className={`bg-white rounded-xl border border-gray-200/80 shadow-xs ${padding} ${className}`}>
      {children}
    </div>
  );
}

export function SummaryCard({ title, value, subtitle, icon: Icon, highlight = false, unavailable = false }) {
  return (
    <div
      className={`rounded-xl p-5 border transition-colors ${
        highlight
          ? 'bg-[#EAF6EE] border-[#075B3C]/15'
          : 'bg-white border-gray-200/80 shadow-xs'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-[#17231D]/60 truncate">
            {title}
          </p>
          <p className={`mt-2 text-2xl font-bold tracking-tight ${unavailable ? 'text-gray-400 text-lg font-medium' : 'text-[#17231D]'}`}>
            {unavailable ? 'Unavailable' : value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-[#17231D]/65 truncate">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-lg shrink-0 ${highlight ? 'bg-[#075B3C] text-white' : 'bg-[#EAF6EE] text-[#075B3C]'}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
