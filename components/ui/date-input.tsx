import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';

export function DateInput({ emptyHint, ...props }: ComponentProps<'input'> & { emptyHint?: string }) {
  return (
    <span className="date-control" data-empty-hint={!props.value ? emptyHint : undefined}>
      <input {...props} type="date" />
      <ChevronDown size={16} aria-hidden="true" />
    </span>
  );
}
