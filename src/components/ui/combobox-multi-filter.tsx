'use client';

import { useId, useState } from 'react';

import { useFilterParam } from '@/hooks/use-filter-param';

import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxValue,
} from './primitives/combobox';
import { Label } from './primitives/label';

interface FilterOption {
  label: string;
  value: string;
}

interface ComboboxMultiFilterProps {
  label: string;
  name: string;
  options: FilterOption[];
  placeholder: string;
}

export function ComboboxMultiFilter({
  label,
  name,
  options,
  placeholder,
}: ComboboxMultiFilterProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const { current, isPending, update } = useFilterParam(name);

  const selectedOptions = (current ? current.split(',') : [])
    .map((value) => options.find((opt) => opt.value === value))
    .filter((opt): opt is FilterOption => opt !== undefined);

  const handleChange = (newValue: FilterOption[]) => {
    update(newValue.map((opt) => opt.value).join(','));
  };

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Combobox
        autoHighlight
        disabled={isPending}
        items={options}
        multiple
        onOpenChange={setOpen}
        onValueChange={handleChange}
        open={open}
        value={selectedOptions}
      >
        <ComboboxChips>
          <ComboboxValue>
            {(value: FilterOption[]) => (
              <>
                {value.map((item) => (
                  <ComboboxChip aria-label={item.label} key={item.value}>
                    {item.label}
                  </ComboboxChip>
                ))}
                <ComboboxChipsInput
                  aria-label={label}
                  id={id}
                  // The drawer turns a tap into a bare click, but Base UI opens on mousedown.
                  onClick={() => {
                    setOpen(true);
                  }}
                  placeholder={value.length > 0 ? undefined : placeholder}
                  size="lg"
                />
              </>
            )}
          </ComboboxValue>
        </ComboboxChips>
        <ComboboxPopup aria-label={label}>
          <ComboboxEmpty>No items found.</ComboboxEmpty>
          <ComboboxList>
            {(option: FilterOption) => (
              <ComboboxItem key={option.value} value={option}>
                {option.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxPopup>
      </Combobox>
    </div>
  );
}
