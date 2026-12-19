"use client";

import { useActionState } from "react";
import { ui } from "@/components/ui";
import { STATUS_LABEL, nextStep, type OrderStatus } from "@/lib/orders";
import { setOrderStatusAction, type StatusState } from "../actions";

const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  DONE: "Đánh dấu Đã xong",
  DELIVERED: "Đánh dấu Đã giao",
};

export function StatusActions({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [state, action, pending] = useActionState<StatusState, FormData>(
    setOrderStatusAction.bind(null, orderId),
    null,
  );
  const next = nextStep(status);
  const back: OrderStatus | null =
    status === "DONE" ? "IN_PROGRESS" : status === "DELIVERED" ? "DONE" : null;
  const canCancel = status === "IN_PROGRESS" || status === "DONE";

  return (
    <form action={action} className="flex flex-col gap-2">
      {next && (
        <button
          name="to"
          value={next}
          disabled={pending}
          className={`${ui.btnPrimary} h-12 md:h-11`}
        >
          {NEXT_LABEL[next]}
        </button>
      )}
      {status === "CANCELLED" && (
        <button
          name="to"
          value="IN_PROGRESS"
          disabled={pending}
          className={`${ui.btnPrimary} h-12 md:h-11`}
        >
          Mở lại đơn
        </button>
      )}
      {(back || canCancel) && (
        <div className="grid auto-cols-fr grid-flow-col gap-2">
          {back && (
            <button
              name="to"
              value={back}
              disabled={pending}
              className={`${ui.btnSecondary} w-full`}
            >
              Quay về {STATUS_LABEL[back]}
            </button>
          )}
          {canCancel && (
            <button
              name="to"
              value="CANCELLED"
              disabled={pending}
              onClick={(e) => {
                if (!confirm("Huỷ đơn này? Đơn huỷ không tính vào công nợ.")) e.preventDefault();
              }}
              className={`${ui.btnDanger} w-full`}
            >
              Huỷ đơn
            </button>
          )}
        </div>
      )}
      {state?.error && (
        <p role="alert" className="text-sm text-debt">
          {state.error}
        </p>
      )}
    </form>
  );
}
