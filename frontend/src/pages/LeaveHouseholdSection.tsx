import { useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";

import { describeError } from "../api/client";
import type { Household } from "../api/households";
import formStyles from "../components/Form.module.css";
import pageStyles from "../components/Page.module.css";
import { householdKey, useLeaveHousehold } from "../households/queries";

type LeaveHouseholdSectionProps = {
  household: Household;
};

/** "Sair da casa", with a confirmation step; the last one out deletes the household (spec 0008). */
export default function LeaveHouseholdSection({ household }: LeaveHouseholdSectionProps) {
  const [confirming, setConfirming] = useState(false);
  const leave = useLeaveHousehold(household.id);
  const queryClient = useQueryClient();
  const { general } = describeError(leave.error);
  const titleId = useId();
  const warningRef = useRef<HTMLParagraphElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const isLastMember = household.members.length === 1;

  function startConfirming() {
    setConfirming(true);
    // Someone may have left since the page opened: the last-member warning needs fresh members.
    void queryClient.invalidateQueries({ queryKey: householdKey(household.id) });
    // The warning is what the person must read before confirming, so focus goes there.
    requestAnimationFrame(() => warningRef.current?.focus());
  }

  function cancel() {
    setConfirming(false);
    leave.reset();
    requestAnimationFrame(() => startRef.current?.focus());
  }

  return (
    <section className={pageStyles.card} aria-labelledby={titleId}>
      <h2 id={titleId} className={pageStyles.subtitle}>
        Sair da casa
      </h2>
      {confirming ? (
        <>
          <p ref={warningRef} className={pageStyles.text} tabIndex={-1}>
            Você deixa de ver as listas desta casa. Para voltar, precisa de um convite novo.
            {isLastMember &&
              " Você é a última pessoa da casa: as listas e o convite serão apagados."}
          </p>
          {general && (
            <p className={formStyles.alert} role="alert">
              {general}
            </p>
          )}
          <div className={formStyles.actions}>
            <button
              className={formStyles.button}
              type="button"
              onClick={() => leave.mutate()}
              disabled={leave.isPending}
            >
              {leave.isPending ? "Saindo da casa…" : "Sair da casa"}
            </button>
            <button
              className={formStyles.secondaryButton}
              type="button"
              onClick={cancel}
              disabled={leave.isPending}
            >
              Cancelar
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={pageStyles.text}>
            Você continua com a sua conta e pode entrar em outra casa.
          </p>
          <button
            ref={startRef}
            className={formStyles.secondaryButton}
            type="button"
            onClick={startConfirming}
          >
            Sair da casa
          </button>
        </>
      )}
    </section>
  );
}
