'use client';

import type { FormFieldProps } from './form-field';
import type { FieldValues } from 'react-hook-form';

import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '../primitives/select';
import { FormField } from './form-field';

interface SelectOption {
  label: string;
  value: string;
}

function toSelectValue(value: string | null | undefined) {
  return value ?? '';
}

type SelectFieldProps<T extends FieldValues> = Omit<
  FormFieldProps<T>,
  'children'
> & { options: SelectOption[] };

export function SelectField<T extends FieldValues>({
  options,
  required,
  ...delegated
}: SelectFieldProps<T>) {
  return (
    <FormField {...delegated} required={required}>
      {(field, fieldState) => (
        <Select
          items={options}
          name={field.name}
          onValueChange={(nextValue) => {
            field.onChange(toSelectValue(nextValue));
          }}
          required={required}
          value={toSelectValue(field.value)}
        >
          <SelectTrigger
            aria-invalid={fieldState.invalid}
            id={field.name}
            size="lg"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectPopup>
            {options.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
      )}
    </FormField>
  );
}
