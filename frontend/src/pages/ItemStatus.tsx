import type { Item } from "../api/items";
import { statusText } from "../items/status";
import styles from "./ItemStatus.module.css";

type ItemStatusProps = {
  item: Item;
  myId: number;
};

/** "Ana vai comprar" on mustard, "Ana comprou" in leaf with a ✓: written, never color alone. */
export default function ItemStatus({ item, myId }: ItemStatusProps) {
  const text = statusText(item, myId);
  if (!text) {
    return null;
  }
  const purchased = item.status === "purchased";
  return (
    <span className={purchased ? styles.purchased : styles.claimed}>
      {purchased && (
        <span className={styles.check} aria-hidden="true">
          ✓
        </span>
      )}
      {text}
    </span>
  );
}
