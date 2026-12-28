'use client';

import { Field } from '../primitives/field';
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '../primitives/select';
import { FieldLabel } from './field-label';

const NONE_VALUE = '';

interface OptionalSelectProps<T extends string> {
  items: { label: string; value: T }[];
  label: string;
  name: string;
  onValueChange: (value: T | undefined) => void;
  value?: T;
}

export function OptionalSelect<T extends string>({
  items,
  label,
  name,
  onValueChange,
  value,
}: OptionalSelectProps<T>) {
  const options = [{ label: 'None', value: NONE_VALUE }, ...items];

  return (
    <Field name={name}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Select
        items={options}
        name={name}
        onValueChange={(nextValue) => {
          onValueChange((nextValue || undefined) as T | undefined);
        }}
        value={value ?? NONE_VALUE}
      >
        <SelectTrigger id={name} size="lg">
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
    </Field>
  );
}
