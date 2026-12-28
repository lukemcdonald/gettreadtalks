'use client';

import { useId } from 'react';

import { useDebouncedSearchParam } from '@/hooks/use-debounced-search-param';
import { cn } from '@/utils';

import { Input } from './primitives/input';
import { Label } from './primitives/label';

interface SearchInputProps {
  className?: string;
  label?: string;
  placeholder: string;
}

export function SearchInput({
  className,
  label,
  placeholder,
}: SearchInputProps) {
  const id = useId();
  const [value, setValue] = useDebouncedSearchParam('search');

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {!!label && <Label htmlFor={id}>{label}</Label>}
      <Input
        id={id}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        size="lg"
        type="search"
        value={value}
      />
    </div>
  );
}
