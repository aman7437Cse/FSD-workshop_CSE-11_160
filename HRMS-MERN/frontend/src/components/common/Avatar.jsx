import { useState } from 'react';
import { getInitials } from '../../utils/formatters';

const PALETTES = [
  'bg-indigo-100 text-indigo-700 border-indigo-200/70',
  'bg-slate-100 text-slate-700 border-slate-200/70',
  'bg-violet-100 text-violet-700 border-violet-200/70',
  'bg-blue-100 text-blue-700 border-blue-200/70',
  'bg-emerald-100 text-emerald-700 border-emerald-200/70',
  'bg-amber-100 text-amber-800 border-amber-200/70',
];

const SIZES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
};

export function Avatar({ firstName = '', lastName = '', src = '', size = 'md', className = '' }) {
  const [imgError, setImgError] = useState(false);
  const initials = getInitials(firstName, lastName);
  const hash = (firstName.charCodeAt(0) || 0) + (lastName.charCodeAt(0) || 0);
  const palette = PALETTES[hash % PALETTES.length];
  const sizeClass = SIZES[size] || SIZES.md;

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={`${firstName} ${lastName}`.trim() || 'Employee avatar'}
        onError={() => setImgError(true)}
        className={`shrink-0 rounded-full border border-slate-200 object-cover ${sizeClass} ${className}`}
      />
    );
  }

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-semibold tracking-tight ${palette} ${sizeClass} ${className}`}
      aria-label={`${firstName} ${lastName}`.trim()}
    >
      {initials}
    </div>
  );
}
