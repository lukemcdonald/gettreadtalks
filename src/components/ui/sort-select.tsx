'use client';

import { useId } from 'react';

import { useFilterParam } from '@/hooks/use-filter-param';

import { Label } from './primitives/label';
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from './primitives/select';

interface SortOption {
  label: string;
  value: string;
}

interface SortSelectProps {
  label: string;
  options: SortOption[];
}

export function SortSelect({ label, options }: SortSelectProps) {
  const id = useId();
  const { current, isPending, updateUnlessDefault } = useFilterParam('sort');
  const defaultSort = firstSortValue(options);
  const isKnownSort = options.some((option) => option.value === current);

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        disabled={isPending}
        items={options}
        onValueChange={(newValue) => {
          updateUnlessDefault(newValue, defaultSort);
        }}
        value={isKnownSort ? current : defaultSort}
      >
        <SelectTrigger id={id} size="lg">
          <SelectValue />
        </SelectTrigger>
        <SelectPopup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectPopup>
      </Select>
    </div>
  );
}

function firstSortValue(options: SortOption[]) {
  return options[0]?.value ?? '';
}
