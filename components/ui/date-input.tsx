import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';

export function DateInput(props: ComponentProps<'input'>) {
  return (
    <span className="date-control">
      <input {...props} type="date" />
      <ChevronDown size={16} aria-hidden="true" />
    </span>
  );
}
