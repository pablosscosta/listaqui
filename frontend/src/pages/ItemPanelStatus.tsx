import type { Item } from "../api/items";
import { describeError } from "../api/client";
import formStyles from "../components/Form.module.css";
import { isGone } from "../items/errors";
import { usePurchaseItem, useUnclaimItem } from "../items/queries";
import { isClaimedBy } from "../items/status";
import ItemStatus from "./ItemStatus";
import styles from "./ItemPanel.module.css";

type ItemPanelStatusProps = {
  item: Item;
  myId: number;
  /** The action worked: the panel closes and the row shows the new state. */
  onDone: () => void;
  /** The item was removed by someone else meanwhile. */
  onGone: () => void;
};

/** Who will buy the item, and "Comprei" or "Desistir" for whoever claimed it. */
export default function ItemPanelStatus({ item, myId, onDone, onGone }: ItemPanelStatusProps) {
  const unclaim = useUnclaimItem();
  const purchase = usePurchaseItem();
  const busy = unclaim.isPending || purchase.isPending;
  const { general } = describeError(unclaim.error ?? purchase.error);

  function run(mutation: typeof unclaim) {
    unclaim.reset();
    purchase.reset();
    mutation.mutate(item.id, {
      onSuccess: onDone,
      onError: (error) => {
        if (isGone(error)) {
          onGone();
        }
      },
    });
  }

  if (item.status === "pending" && !general) {
    return null; // "Eu compro" is on the row of the list.
  }

  return (
    <div className={styles.status}>
      <ItemStatus item={item} myId={myId} />
      {general && (
        <p className={formStyles.alert} role="alert">
          {general}
        </p>
      )}
      {isClaimedBy(item, myId) && (
        <div className={formStyles.actions}>
          <button
            className={formStyles.button}
            type="button"
            onClick={() => run(purchase)}
            disabled={busy}
          >
            Comprei
          </button>
          <button
            className={formStyles.secondaryButton}
            type="button"
            onClick={() => run(unclaim)}
            disabled={busy}
          >
            Desistir
          </button>
        </div>
      )}
    </div>
  );
}
