'use client';

import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import {
  NumberFieldGroup,
  NumberFieldInput,
  NumberField as NumberFieldPrimitive,
} from '../primitives/number-field';
import { FormField } from './form-field';

interface NumberFieldProps<T extends FieldValues> {
  control: Control<T>;
  label: string;
  name: FieldPath<T>;
}

export function NumberField<T extends FieldValues>({
  control,
  label,
  name,
}: NumberFieldProps<T>) {
  return (
    <FormField control={control} label={label} name={name}>
      {({ onChange, value, ...inputProps }, fieldState) => (
        <NumberFieldPrimitive
          aria-invalid={fieldState.invalid}
          id={inputProps.name}
          onValueChange={(newValue) => {
            onChange(newValue ?? undefined);
          }}
          size="lg"
          value={typeof value === 'number' ? value : null}
        >
          <NumberFieldGroup>
            <NumberFieldInput className="text-start" {...inputProps} />
          </NumberFieldGroup>
        </NumberFieldPrimitive>
      )}
    </FormField>
  );
}
