import { TextField } from '../../components/TextField';

interface ReviewDateFieldProps {
  label: string;
  /** YYYY-MM-DD, or '' while the field is not a whole date. */
  value: string;
  earliest: string | null;
  today: string;
  error: string | null;
  onChange: (value: string) => void;
}

/** A review date: not after today, and not before the review before it.
 * The date picker offers only those days; the core checks them again. */
export function ReviewDateField({
  label,
  value,
  earliest,
  today,
  error,
  onChange,
}: ReviewDateFieldProps) {
  return (
    <TextField
      label={label}
      type="date"
      value={value}
      min={earliest ?? undefined}
      max={today}
      error={error}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
  );
}
