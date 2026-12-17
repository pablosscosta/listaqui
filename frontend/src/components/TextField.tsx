import { useId, type ChangeEvent, type Ref } from "react";

import styles from "./Form.module.css";

type TextFieldProps = {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "password";
  autoComplete?: string;
  hint?: string;
  errors?: string[];
  maxLength?: number;
  required?: boolean;
  inputRef?: Ref<HTMLInputElement>;
};

/** Labelled input; hint and errors are announced together with the field. */
export default function TextField({
  label,
  name,
  value,
  onChange,
  type = "text",
  autoComplete,
  hint,
  errors = [],
  maxLength,
  required = true,
  inputRef,
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const hasErrors = errors.length > 0;
  const describedBy = [hint && hintId, hasErrors && errorId].filter(Boolean).join(" ");

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      <input
        ref={inputRef}
        id={id}
        className={styles.input}
        name={name}
        type={type}
        value={value}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
        autoComplete={autoComplete}
        maxLength={maxLength}
        required={required}
        aria-invalid={hasErrors || undefined}
        aria-describedby={describedBy || undefined}
      />
      {hasErrors && (
        <p id={errorId} className={styles.error}>
          {errors.join(" ")}
        </p>
      )}
    </div>
  );
}
