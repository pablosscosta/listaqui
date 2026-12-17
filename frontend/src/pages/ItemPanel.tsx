import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import type { Item } from "../api/items";
import formStyles from "../components/Form.module.css";
import TextField from "../components/TextField";
import { describeError } from "../api/client";
import { describeItemError, isGone } from "../items/errors";
import { LISTS, otherList } from "../items/lists";
import { useRemoveItem, useUpdateItem } from "../items/queries";
import styles from "./ItemPanel.module.css";
import ItemPanelStatus from "./ItemPanelStatus";

export type Notice = { kind: "success" | "alert"; text: string };

const GONE: Notice = { kind: "alert", text: "Este item não está mais na lista." };

type ItemPanelProps = {
  /** The latest version of the item: the list is read again every 10 s. */
  item: Item;
  myId: number;
  /** Called with what the list screen should announce, right before the panel closes. */
  onFinish: (notice: Notice | null) => void;
  onClose: () => void;
};

/**
 * Modal panel to see who will buy one item and to edit, move or remove it. The native dialog traps
 * focus and handles Esc. The fields keep what was typed when the list is read again behind it.
 */
export default function ItemPanel({ item, myId, onFinish, onClose }: ItemPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [name, setName] = useState(item.name);
  const [note, setNote] = useState(item.note);
  const [confirming, setConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const update = useUpdateItem();
  const remove = useRemoveItem();
  const [moving, setMoving] = useState(false);
  const error = update.error ?? remove.error;
  // A conflict when moving is about the other list, not the "Nome" field the person left alone.
  const { general, fields } =
    moving && update.error ? describeError(update.error) : describeItemError(error);
  const busy = update.isPending || remove.isPending;
  const destination = otherList(item.list);

  useEffect(() => {
    // No cleanup: closing would fire onClose. Leaving the page removes the dialog anyway.
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  // The button that was focused disappears; keyboard and screen reader users land on the safe choice.
  useEffect(() => {
    if (confirming) {
      cancelRef.current?.focus();
    }
  }, [confirming]);

  function finish(notice: Notice | null) {
    onFinish(notice);
    dialogRef.current?.close();
  }

  function handleError(failure: unknown) {
    if (isGone(failure)) {
      finish(GONE);
    }
  }

  function clearErrors() {
    update.reset();
    remove.reset();
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearErrors();
    setMoving(false);
    update.mutate(
      { id: item.id, changes: { name, note } },
      { onSuccess: () => finish(null), onError: handleError },
    );
  }

  function handleMove() {
    clearErrors();
    setMoving(true);
    update.mutate(
      { id: item.id, changes: { list: destination } },
      {
        onSuccess: (moved) =>
          finish({ kind: "success", text: `${moved.name} foi para ${LISTS[destination].title}.` }),
        onError: handleError,
      },
    );
  }

  function handleRemove() {
    clearErrors();
    remove.mutate(item.id, {
      onSuccess: () => finish({ kind: "success", text: `${item.name} foi removido.` }),
      onError: handleError,
    });
  }

  return (
    <dialog ref={dialogRef} className={styles.panel} aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId} className={styles.title}>
        {item.name}
      </h2>
      <ItemPanelStatus
        item={item}
        myId={myId}
        onDone={() => finish(null)}
        onGone={() => finish(GONE)}
      />
      <form className={formStyles.form} onSubmit={handleSave} noValidate>
        <TextField
          label="Nome"
          name="name"
          value={name}
          onChange={setName}
          autoComplete="off"
          maxLength={60}
          errors={fields.name}
        />
        <TextField
          label="Observação"
          name="note"
          value={note}
          onChange={setNote}
          autoComplete="off"
          hint="Opcional. Ex.: a de 500 g"
          maxLength={200}
          required={false}
          errors={fields.note}
        />
        {general && (
          <p className={formStyles.alert} role="alert">
            {general}
          </p>
        )}
        <div className={formStyles.actions}>
          <button className={formStyles.button} disabled={busy}>
            {update.isPending ? "Salvando…" : "Salvar"}
          </button>
          <button
            className={formStyles.secondaryButton}
            type="button"
            onClick={handleMove}
            disabled={busy}
          >
            Mover para {LISTS[destination].title}
          </button>
        </div>
      </form>
      {confirming ? (
        <div className={styles.confirm}>
          <p className={styles.question}>Remover {item.name} da lista?</p>
          <div className={formStyles.actions}>
            <button
              className={formStyles.button}
              type="button"
              onClick={handleRemove}
              disabled={busy}
            >
              {remove.isPending ? "Removendo…" : "Sim, remover"}
            </button>
            <button
              ref={cancelRef}
              className={formStyles.secondaryButton}
              type="button"
              onClick={() => setConfirming(false)}
              disabled={remove.isPending}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.footer}>
          <button
            className={styles.remove}
            type="button"
            onClick={() => setConfirming(true)}
            disabled={busy}
          >
            Remover item
          </button>
          <button
            className={formStyles.secondaryButton}
            type="button"
            onClick={() => dialogRef.current?.close()}
          >
            Fechar
          </button>
        </div>
      )}
    </dialog>
  );
}
