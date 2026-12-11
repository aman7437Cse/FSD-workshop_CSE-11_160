import { STATUS_BADGE_MAP } from '../../utils/constants';

const VARIANT_CLASSES = {
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  warning: 'bg-amber-50 text-amber-700 border-amber-200/80',
  danger: 'bg-rose-50 text-rose-700 border-rose-200/80',
  info: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200/80',
};

const DOT_CLASSES = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-indigo-500',
  neutral: 'bg-slate-400',
};

export function Badge({ status, label, variant, showDot = true, className = '' }) {
  const mapped = status ? STATUS_BADGE_MAP[status] : null;
  const resolvedVariant = variant || mapped?.variant || 'neutral';
  const resolvedLabel = label || mapped?.label || status || 'Unknown';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        VARIANT_CLASSES[resolvedVariant] || VARIANT_CLASSES.neutral
      } ${className}`}
    >
      {showDot && (
        <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[resolvedVariant] || DOT_CLASSES.neutral}`} />
      )}
      {resolvedLabel}
    </span>
  );
}

