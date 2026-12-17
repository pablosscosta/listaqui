import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router";

import { describeError, NetworkError } from "../api/client";
import type { Item, ListName } from "../api/items";
import { useCurrentMember } from "../auth/session";
import AppLayout from "../components/AppLayout";
import formStyles from "../components/Form.module.css";
import pageStyles from "../components/Page.module.css";
import { countLabel, LIST_ORDER, LISTS } from "../items/lists";
import { useClearPurchased, useItems } from "../items/queries";
import { actionErrorText } from "../items/errors";
import { clearedText, inBuyingOrder, purchasedCount } from "../items/status";
import AddItemForm from "./AddItemForm";
import ItemPanel, { type Notice } from "./ItemPanel";
import ItemRow from "./ItemRow";
import styles from "./ListsPage.module.css";

export const OFFLINE_NOTICE = "Sem conexão: mostrando a última versão.";

const tabId = (list: ListName) => `tab-${list}`;
const panelId = (list: ListName) => `panel-${list}`;

/** Home of the household: the urgent list and the monthly list, in tabs. */
export default function ListsPage() {
  const member = useCurrentMember();
  const items = useItems();
  const clear = useClearPurchased();
  const [list, setList] = useState<ListName>("urgent");
  const [selected, setSelected] = useState<Item | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const focusNoticeOnClose = useRef(false);

  // After moving or removing, the item that opened the panel is gone from the list, so the
  // browser cannot give focus back to it; the notice takes it and is read aloud.
  useEffect(() => {
    if (!selected && focusNoticeOnClose.current) {
      focusNoticeOnClose.current = false;
      noticeRef.current?.focus();
    }
  }, [selected]);

  function finishItem(next: Notice | null) {
    setNotice(next);
    focusNoticeOnClose.current = next !== null;
  }

  const allItems = items.data?.items;
  // The list on screen may be old: it is the service worker's copy, or the last read before the
  // signal dropped (no service worker yet). Either way, it stays on screen with the notice.
  const offline =
    items.data !== undefined && (items.data.fromCache || items.error instanceof NetworkError);
  const byList = (name: ListName) => (allItems ?? []).filter((item) => item.list === name);
  const toBuy = (name: ListName) => byList(name).filter((item) => item.status !== "purchased");
  const visible = inBuyingOrder(byList(list));
  const purchased = purchasedCount(visible);
  // The panel shows the item as last read, so a claim made by someone else appears in it too.
  const current = selected && (allItems?.find((item) => item.id === selected.id) ?? selected);

  function openTab(next: ListName) {
    setList(next);
    setNotice(null);
  }

  /** Arrow keys move between tabs, as in the WAI-ARIA tabs pattern. */
  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    const next = LIST_ORDER.find((name) => name !== list) ?? list;
    openTab(next);
    document.getElementById(tabId(next))?.focus();
  }

  function openItem(item: Item) {
    setNotice(null);
    setSelected(item);
  }

  function clearPurchased() {
    setNotice(null);
    clear.mutate(list, {
      onSuccess: (removed) => setNotice({ kind: "success", text: clearedText(removed) }),
      onError: (error) => setNotice({ kind: "alert", text: actionErrorText(error) }),
    });
  }

  return (
    <AppLayout>
      <div className={styles.heading}>
        <h1 className={pageStyles.title}>{member.household.name}</h1>
        <Link className={pageStyles.back} to="/casa">
          Casa
        </Link>
      </div>

      {/* Always in the page, so screen readers announce the text when it appears. */}
      <p className={formStyles.alert} role="status">
        {offline ? OFFLINE_NOTICE : ""}
      </p>

      <div className={styles.tabs} role="tablist" aria-label="Listas" onKeyDown={handleTabKey}>
        {LIST_ORDER.map((name) => {
          const count = toBuy(name).length; // What is still to buy.
          const isOpen = name === list;
          return (
            <button
              key={name}
              id={tabId(name)}
              className={styles.tab}
              type="button"
              role="tab"
              aria-selected={isOpen}
              aria-controls={isOpen ? panelId(name) : undefined}
              tabIndex={isOpen ? 0 : -1}
              onClick={() => openTab(name)}
            >
              {LISTS[name].title}
              {allItems && (
                <>
                  <span className={styles.count} aria-hidden="true">
                    {count}
                  </span>
                  <span className={styles.visuallyHidden}>, {countLabel(count)}</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      <section
        id={panelId(list)}
        className={styles.list}
        role="tabpanel"
        aria-labelledby={tabId(list)}
      >
        <AddItemForm key={list} list={list} onAdd={() => setNotice(null)} />

        <p
          ref={noticeRef}
          className={notice?.kind === "alert" ? formStyles.alert : formStyles.success}
          role="status"
          tabIndex={-1}
        >
          {notice?.text}
        </p>

        {items.isPending && (
          <p className={pageStyles.text} role="status">
            Carregando as listas…
          </p>
        )}
        {items.isError && !offline && (
          <>
            <p className={formStyles.alert} role="alert">
              Não deu para carregar as listas. {describeError(items.error).general}
            </p>
            <button
              className={formStyles.secondaryButton}
              type="button"
              onClick={() => items.refetch()}
              disabled={items.isFetching}
            >
              Tentar de novo
            </button>
          </>
        )}
        {allItems && visible.length === 0 && <p className={pageStyles.text}>{LISTS[list].empty}</p>}
        {visible.length > 0 && (
          <ul className={styles.items}>
            {visible.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                myId={member.id}
                onOpen={openItem}
                onNotice={setNotice}
              />
            ))}
          </ul>
        )}
        {purchased > 0 && (
          <button
            className={`${formStyles.secondaryButton} ${styles.clear}`}
            type="button"
            onClick={clearPurchased}
            disabled={clear.isPending}
          >
            Limpar comprados ({purchased})
          </button>
        )}
      </section>

      {current && (
        <ItemPanel
          key={current.id}
          item={current}
          myId={member.id}
          onFinish={finishItem}
          onClose={() => setSelected(null)}
        />
      )}
    </AppLayout>
  );
}
