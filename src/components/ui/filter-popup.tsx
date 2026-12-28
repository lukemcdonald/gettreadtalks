import {
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
} from './primitives/combobox';

interface FilterOption {
  label: string;
  value: string;
}

interface FilterPopupProps {
  label?: string;
  name: string;
}

export function FilterPopup({ label, name }: FilterPopupProps) {
  return (
    <ComboboxPopup aria-label={label ?? `Select ${name}`}>
      <ComboboxEmpty>No items found.</ComboboxEmpty>
      <ComboboxList>
        {(option: FilterOption) => (
          <ComboboxItem key={option.value} value={option}>
            {option.label}
          </ComboboxItem>
        )}
      </ComboboxList>
    </ComboboxPopup>
  );
}
