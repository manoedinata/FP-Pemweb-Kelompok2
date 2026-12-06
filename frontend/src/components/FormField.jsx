import { FIELD, LABEL } from './formClasses.js'

// Label + input + inline error. Pass any <input> prop (type, value, onChange, autoComplete, ...).
export default function FormField({ id, label, error, ...inputProps }) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        name={id}
        // swap the border color instead of stacking two border-* classes, whose winner depends on Tailwind's CSS order
        className={error ? FIELD.replace('border-border', 'border-danger') : FIELD}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...inputProps}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1 text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
