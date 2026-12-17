import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router";

import { describeError } from "../api/client";
import type { Item, ListName } from "../api/items";
import { useCurrentMember } from "../auth/session";
import AppLayout from "../components/AppLayout";
import formStyles from "../components/Form.module.css";
import pageStyles from "../components/Page.module.css";
import { countLabel, LIST_ORDER, LISTS } from "../items/lists";
import { useItems } from "../items/queries";
import AddItemForm from "./AddItemForm";
import ItemPanel, { type Notice } from "./ItemPanel";
import styles from "./ListsPage.module.css";

const tabId = (list: ListName) => `tab-${list}`;
const panelId = (list: ListName) => `panel-${list}`;

/** Home of the household: the urgent list and the monthly list, in tabs. */
export default function ListsPage() {
  const member = useCurrentMember();
  const items = useItems();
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

  const byList = (name: ListName) => (items.data ?? []).filter((item) => item.list === name);
  const visible = byList(list);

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

  return (
    <AppLayout>
      <div className={styles.heading}>
        <h1 className={pageStyles.title}>{member.household.name}</h1>
        <Link className={pageStyles.back} to="/casa">
          Casa
        </Link>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Listas" onKeyDown={handleTabKey}>
        {LIST_ORDER.map((name) => {
          const count = byList(name).length;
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
              {items.data && (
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
        {items.isError && (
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
        {items.data && visible.length === 0 && (
          <p className={pageStyles.text}>{LISTS[list].empty}</p>
        )}
        {visible.length > 0 && (
          <ul className={styles.items}>
            {visible.map((item) => (
              <li key={item.id}>
                <button className={styles.item} type="button" onClick={() => openItem(item)}>
                  <span className={styles.name}>{item.name}</span>
                  {item.note && <span className={styles.note}>{item.note}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selected && (
        <ItemPanel
          key={selected.id}
          item={selected}
          onFinish={finishItem}
          onClose={() => setSelected(null)}
        />
      )}
    </AppLayout>
  );
}
