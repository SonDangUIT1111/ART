"use client";

import { useActionState } from "react";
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
          className="h-12 rounded-xl bg-ink font-bold text-white hover:bg-gray-800 disabled:opacity-60"
        >
          {NEXT_LABEL[next]}
        </button>
      )}
      {status === "CANCELLED" && (
        <button
          name="to"
          value="IN_PROGRESS"
          disabled={pending}
          className="h-12 rounded-xl bg-ink font-bold text-white disabled:opacity-60"
        >
          Mở lại đơn
        </button>
      )}
      {(back || canCancel) && (
        <div className="flex gap-2">
          {back && (
            <button
              name="to"
              value={back}
              disabled={pending}
              className="h-11 flex-1 rounded-xl border border-gray-300 bg-surface text-sm font-semibold disabled:opacity-60"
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
              className="h-11 flex-1 rounded-xl border border-red-200 bg-surface text-sm font-semibold text-debt disabled:opacity-60"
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
