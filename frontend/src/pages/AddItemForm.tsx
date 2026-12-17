import { useRef, useState, type FormEvent } from "react";

import type { ListName } from "../api/items";
import formStyles from "../components/Form.module.css";
import TextField from "../components/TextField";
import { describeItemError } from "../items/errors";
import { LISTS } from "../items/lists";
import { useAddItem } from "../items/queries";
import styles from "./ListsPage.module.css";

type AddItemFormProps = {
  list: ListName;
  onAdd: () => void;
};

/** Quick add at the top of the list: only the name, so several items go in a row. */
export default function AddItemForm({ list, onAdd }: AddItemFormProps) {
  const [name, setName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const add = useAddItem();
  const { general, fields } = describeItemError(add.error);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onAdd();
    add.mutate(
      { list, name },
      {
        onSuccess: () => {
          setName("");
          inputRef.current?.focus();
        },
      },
    );
  }

  function handleChange(value: string) {
    setName(value);
    if (add.error) {
      add.reset();
    }
  }

  return (
    <form className={styles.addForm} onSubmit={handleSubmit} noValidate>
      <TextField
        label={`Adicionar em ${LISTS[list].title}`}
        name="name"
        value={name}
        onChange={handleChange}
        autoComplete="off"
        maxLength={60}
        errors={fields.name}
        inputRef={inputRef}
      />
      {general && (
        <p className={formStyles.alert} role="alert">
          {general}
        </p>
      )}
      <button className={`${formStyles.button} ${styles.addButton}`} disabled={add.isPending}>
        {add.isPending ? "Adicionando…" : "Adicionar"}
      </button>
    </form>
  );
}
