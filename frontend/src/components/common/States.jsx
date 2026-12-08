import { Loader2, AlertCircle, Inbox } from 'lucide-react';
import Button from './Button';

export function LoadingState({ message = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <Loader2 className="w-8 h-8 text-[#075B3C] animate-spin mb-3" />
      <p className="text-sm text-[#17231D]/70">{message}</p>
    </div>
  );
}

export function ErrorState({ message = 'Unable to load data.', onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 px-4 text-center bg-red-50/60 border border-[#DC5252]/20 rounded-xl">
      <AlertCircle className="w-8 h-8 text-[#DC5252] mb-2" />
      <p className="text-sm font-medium text-[#17231D]">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-4">
          Try Again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'No records found', description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center border border-dashed border-gray-300 rounded-xl bg-gray-50/50">
      <div className="p-3 rounded-full bg-[#EAF6EE] text-[#075B3C] mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-semibold text-[#17231D]">{title}</h3>
      {description && <p className="mt-1 text-xs text-[#17231D]/65 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatusBadge({ children, variant = 'neutral' }) {
  const styles = {
    success: 'bg-[#EAF6EE] text-[#075B3C] border-[#075B3C]/20',
    warning: 'bg-amber-50 text-amber-800 border-[#F4B942]/40',
    danger: 'bg-red-50 text-[#DC5252] border-[#DC5252]/20',
    neutral: 'bg-gray-100 text-gray-700 border-gray-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[variant] || styles.neutral}`}>
      {children}
    </span>
  );
}
