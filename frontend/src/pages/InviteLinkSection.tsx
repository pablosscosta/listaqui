import { useId, useState } from "react";

import { describeError } from "../api/client";
import { inviteLink, type Household } from "../api/households";
import formStyles from "../components/Form.module.css";
import pageStyles from "../components/Page.module.css";
import { useRenewInvite } from "../households/queries";
import styles from "./HouseholdPage.module.css";

type InviteLinkSectionProps = {
  household: Household;
};

function isUserCancel(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/** The invite link: copy it, share it or replace it with a new one. */
export default function InviteLinkSection({ household }: InviteLinkSectionProps) {
  const [notice, setNotice] = useState("");
  const renew = useRenewInvite(household.id);
  const { general } = describeError(renew.error);
  const titleId = useId();
  const fieldId = useId();
  const hintId = useId();
  const link = inviteLink(household.invite_token);
  const canShare = typeof navigator.share === "function";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Link copiado.");
    } catch {
      setNotice("Não deu para copiar. Toque no link, selecione e copie.");
    }
  }

  async function share() {
    try {
      await navigator.share({
        title: "Listaqui",
        text: `Entre na casa ${household.name} no Listaqui.`,
        url: link,
      });
    } catch (error) {
      if (!isUserCancel(error)) {
        setNotice("Não deu para compartilhar. Use Copiar link.");
      }
    }
  }

  function renewLink() {
    setNotice("");
    renew.mutate(undefined, {
      onSuccess: () => setNotice("Link novo gerado. O anterior não funciona mais."),
    });
  }

  return (
    <section className={pageStyles.card} aria-labelledby={titleId}>
      <h2 id={titleId} className={pageStyles.subtitle}>
        Convite
      </h2>
      <label className={formStyles.label} htmlFor={fieldId}>
        Link de convite
      </label>
      <p id={hintId} className={formStyles.hint}>
        Quem abrir este link entra na casa.
      </p>
      <input
        id={fieldId}
        aria-describedby={hintId}
        inputMode="url"
        className={styles.linkField}
        type="text"
        readOnly
        value={link}
        onFocus={(event) => event.target.select()}
      />
      <div className={formStyles.actions}>
        <button className={formStyles.button} type="button" onClick={copy}>
          Copiar link
        </button>
        {canShare && (
          <button className={formStyles.secondaryButton} type="button" onClick={share}>
            Compartilhar
          </button>
        )}
      </div>
      <p className={styles.notice} role="status">
        {notice}
      </p>
      {general && (
        <p className={formStyles.alert} role="alert">
          {general}
        </p>
      )}
      <p className={pageStyles.text}>Gerar um novo link faz o atual parar de funcionar.</p>
      <button
        className={formStyles.secondaryButton}
        type="button"
        onClick={renewLink}
        disabled={renew.isPending}
      >
        {renew.isPending ? "Gerando convite…" : "Gerar novo convite"}
      </button>
    </section>
  );
}
