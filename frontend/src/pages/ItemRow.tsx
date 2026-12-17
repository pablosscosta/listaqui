import { useRef } from "react";

import type { Item } from "../api/items";
import formStyles from "../components/Form.module.css";
import { actionErrorText } from "../items/errors";
import { useClaimItem, usePurchaseItem } from "../items/queries";
import { isClaimedBy } from "../items/status";
import ItemStatus from "./ItemStatus";
import type { Notice } from "./ItemPanel";
import styles from "./ListsPage.module.css";

type ItemRowProps = {
  item: Item;
  myId: number;
  onOpen: (item: Item) => void;
  /** Called before an action with null, and with the failure if the action fails. */
  onNotice: (notice: Notice | null) => void;
};

/**
 * One item: the row opens the panel, and next to it a single tap does the next step, "Eu compro"
 * or "Comprei". Giving up stays in the panel, away from accidental taps.
 */
export default function ItemRow({ item, myId, onOpen, onNotice }: ItemRowProps) {
  const claim = useClaimItem();
  const purchase = usePurchaseItem();
  const purchased = item.status === "purchased";
  const rowRef = useRef<HTMLLIElement>(null);
  const itemRef = useRef<HTMLButtonElement>(null);

  /**
   * The tapped button disappears once the list comes back ("Eu compro" becomes "Comprei"), and
   * focus would fall to the top of the page. It goes to the row, which reads the new state.
   */
  function keepFocusInRow() {
    const focused = document.activeElement;
    // Only if focus is still here (or already fell to the page): never pull it from elsewhere.
    if (!focused || focused === document.body || rowRef.current?.contains(focused)) {
      itemRef.current?.focus();
    }
  }

  function run(mutation: typeof claim) {
    onNotice(null);
    mutation.mutate(item.id, {
      onError: (error) => onNotice({ kind: "alert", text: actionErrorText(error) }),
      onSettled: keepFocusInRow,
    });
  }

  return (
    <li ref={rowRef} className={styles.row}>
      <button ref={itemRef} className={styles.item} type="button" onClick={() => onOpen(item)}>
        <span className={purchased ? styles.purchasedName : styles.name}>{item.name}</span>
        {item.note && <span className={styles.note}>{item.note}</span>}
        <ItemStatus item={item} myId={myId} />
      </button>
      {item.status === "pending" && (
        <button
          className={`${formStyles.secondaryButton} ${styles.action}`}
          type="button"
          onClick={() => run(claim)}
          disabled={claim.isPending}
          aria-label={`Eu compro ${item.name}`} // Starts with the visible text (WCAG label in name).
        >
          Eu compro
        </button>
      )}
      {isClaimedBy(item, myId) && (
        <button
          className={`${formStyles.button} ${styles.action} ${styles.purchase}`}
          type="button"
          onClick={() => run(purchase)}
          disabled={purchase.isPending}
          aria-label={`Comprei ${item.name}`}
        >
          Comprei
        </button>
      )}
    </li>
  );
}
