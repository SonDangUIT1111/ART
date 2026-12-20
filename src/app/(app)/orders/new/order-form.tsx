"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  PricingError,
  calculateOrder,
  type OrderType,
  type PriceTable,
  type PricingInput,
  type PricingResult,
  type SignboardOptions,
} from "@/lib/pricing";
import { TYPE_DOT, TYPE_LABEL, TYPE_ORDER } from "@/lib/orders";
import { TypeLabel } from "@/components/order-bits";
import { ImagePicker, useImageList } from "./image-picker";
import { ui } from "@/components/ui";
import { parseOrderForm, text, toPricingInput } from "@/lib/validation/order-form";
import { formatVnd } from "@/lib/money";
import {
  createOrderAction,
  lookupCustomerAction,
  updateOrderAction,
  type CreateOrderState,
} from "../actions";

const inputCls =
  `${ui.input} min-w-0 aria-[invalid=true]:border-debt`;

function toInt(v: string): number {
  const n = Number(v.replace(/[.\s,đ]/g, ""));
  return Number.isFinite(n) ? n : NaN;
}

function toCm(v: string): number {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

function Field({
  label,
  error,
  children,
  hint,
}: {
  label: string;
  error?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
      {hint}
      {error && <span className="text-xs font-medium text-debt">{error}</span>}
    </label>
  );
}

function Segmented<T extends string | number>({
  name,
  value,
  options,
  onChange,
  label,
}: {
  name: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="grid gap-1 rounded-xl bg-zinc-200/70 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <label
            key={String(o.value)}
            className="flex h-10 cursor-pointer items-center justify-center rounded-[9px] text-sm font-medium text-muted has-checked:bg-surface has-checked:font-semibold has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-accent md:h-9"
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function MoneyInput({
  name,
  value,
  onChange,
  invalid,
}: {
  name: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
}) {
  return (
    <div className="relative">
      <input
        name={name}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0"
        aria-invalid={invalid || undefined}
        className={`${inputCls} pr-8 text-right`}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
        đ
      </span>
    </div>
  );
}

type Customer = { name: string; phone: string; debt: number } | null;

/** Form field values as the user types them (sizes in metres, money as text). */
export type OrderFormValues = {
  phone: string;
  name: string;
  width: string;
  height: string;
  quantity: string;
  unitPrice: string;
  sign: SignboardOptions;
  extraCost: string;
  discount: string;
  dueDate: string;
  note: string;
  noteImages: string[];
  previewImages: string[];
};

const DEFAULT_SIGN: SignboardOptions = {
  material: "TOLE",
  faces: 1,
  toleLayers: 1,
  hasFooter: false,
  hasDelivery: false,
};

export function OrderForm({
  priceTable,
  initialType,
  initialPhone = "",
  initialCustomer,
  initial,
  edit,
}: {
  priceTable: PriceTable;
  initialType: OrderType;
  initialPhone?: string;
  /** Looked up on the server when the page is opened with ?phone=. */
  initialCustomer?: Customer;
  /** Pre-filled values, when editing. */
  initial?: OrderFormValues;
  /** Editing an existing order: its type is fixed and payments are kept. */
  edit?: { orderId: string; paid: number };
}) {
  const noteImages = useImageList(initial?.noteImages);
  const previewImages = useImageList(initial?.previewImages);

  /**
   * The same checks the server runs, plus the ones that need the price: the
   * deposit (or what was already paid) cannot exceed the total.
   */
  function checkBeforeUpload(formData: FormData): CreateOrderState {
    const parsed = parseOrderForm(formData, edit ? initialType : text(formData, "type"));
    if ("state" in parsed) return parsed.state;
    let total: number;
    try {
      total = calculateOrder(toPricingInput(parsed.data), priceTable).total;
    } catch (e) {
      if (e instanceof PricingError) return { error: e.message };
      throw e;
    }
    if (!edit && parsed.data.deposit > total) {
      const message = "Tiền cọc không được lớn hơn thành tiền.";
      return { error: message, fieldErrors: { deposit: message } };
    }
    if (edit && total < edit.paid) {
      return {
        error: `Thành tiền mới (${formatVnd(total)}) nhỏ hơn số khách đã trả (${formatVnd(edit.paid)}). Xoá bớt khoản thanh toán trước.`,
      };
    }
    return null;
  }

  // Images are uploaded to Blob only now, when the order is saved; the order is
  // then saved with their URLs.
  const [state, formAction, submitting] = useActionState<CreateOrderState, FormData>(
    async (prev, formData) => {
      // Check the fields first, so a mistake never costs an upload.
      const problem = checkBeforeUpload(formData);
      if (problem) return problem;
      try {
        const [noteUrls, previewUrls] = await Promise.all([
          noteImages.uploadAll(),
          previewImages.uploadAll(),
        ]);
        formData.delete("noteImages");
        formData.delete("previewImages");
        noteUrls.forEach((url) => formData.append("noteImages", url));
        previewUrls.forEach((url) => formData.append("previewImages", url));
      } catch {
        return { error: "Có ảnh tải lên không được. Kiểm tra mạng rồi bấm lưu lại." };
      }
      return edit
        ? updateOrderAction(edit.orderId, initialType, prev, formData)
        : createOrderAction(prev, formData);
    },
    null,
  );


  // A field's error goes away as soon as the field is changed.
  const [fixed, setFixed] = useState<ReadonlySet<string>>(new Set());
  const [errorsFrom, setErrorsFrom] = useState(state);
  if (errorsFrom !== state) {
    setErrorsFrom(state);
    setFixed(new Set());
  }
  const fe = Object.fromEntries(
    Object.entries(state?.fieldErrors ?? {}).filter(([key]) => !fixed.has(key)),
  );
  function clearError(key: string) {
    if (state?.fieldErrors?.[key] && !fixed.has(key)) setFixed(new Set(fixed).add(key));
  }
  // The general message only stays while one of its field errors is still shown.
  const formError =
    state?.error && (!state.fieldErrors || Object.keys(fe).length > 0) ? state.error : null;

  const [type, setType] = useState<OrderType>(initialType);
  const [phone, setPhone] = useState(initial?.phone ?? initialPhone);
  const [name, setName] = useState(initial?.name ?? initialCustomer?.name ?? "");
  const [customer, setCustomer] = useState<Customer | undefined>(initialCustomer);
  const [looking, startLookup] = useTransition();

  const [width, setWidth] = useState(initial?.width ?? "");
  const [height, setHeight] = useState(initial?.height ?? "");
  const [quantity, setQuantity] = useState(initial?.quantity ?? "1");
  const [unitPrice, setUnitPrice] = useState(initial?.unitPrice ?? "");
  const [sign, setSign] = useState<SignboardOptions>(initial?.sign ?? DEFAULT_SIGN);
  const [extraCost, setExtraCost] = useState(initial?.extraCost ?? "");
  const [discount, setDiscount] = useState(initial?.discount ?? "");
  const [deposit, setDeposit] = useState("");
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const preparingImages = noteImages.preparing + previewImages.preparing > 0;
  // Each finished upload marks its image saved right away, so this counts down
  // while the form is submitting.
  const imagesLeft = noteImages.waiting + previewImages.waiting;

  const sized = type !== "OTHER";
  const showLayers = type === "SIGNBOARD" && sign.material === "TOLE" && sign.faces === 2;

  const preview = useMemo((): { result?: PricingResult; error?: string } => {
    const common = {
      quantity: toInt(quantity || "1"),
      extraCost: extraCost ? toInt(extraCost) : 0,
      discount: discount ? toInt(discount) : 0,
    };
    let input: PricingInput;
    if (type === "OTHER") {
      if (!unitPrice) return {};
      input = { ...common, type, unitPrice: toInt(unitPrice) };
    } else {
      if (!width || !height) return {};
      const dims = { widthCm: toCm(width), heightCm: toCm(height) };
      input =
        type === "SIGNBOARD"
          ? {
              ...common,
              ...dims,
              type,
              options: { ...sign, toleLayers: showLayers ? sign.toleLayers : 1 },
            }
          : { ...common, ...dims, type };
    }
    try {
      return { result: calculateOrder(input, priceTable) };
    } catch (e) {
      if (e instanceof PricingError) return { error: e.message };
      throw e;
    }
  }, [type, width, height, quantity, unitPrice, sign, showLayers, extraCost, discount, priceTable]);

  // When editing, what the customer has paid plays the role of the deposit.
  const depositValue = edit ? edit.paid : deposit ? toInt(deposit) : 0;
  const remain = preview.result ? preview.result.total - depositValue : null;
  const unitMissing =
    preview.result && preview.result.priceKey && preview.result.unitPrice === 0;

  function lookup() {
    if (phone.replace(/\D/g, "").length < 8) {
      setCustomer(undefined);
      return;
    }
    startLookup(async () => {
      const found = await lookupCustomerAction(phone);
      setCustomer(found);
      if (found && !name) setName(found.name);
    });
  }

  return (
    <form
      action={formAction}
      onChange={(e) => {
        const t = e.target;
        if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) clearError(t.name);
      }}
      className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6"
      noValidate
    >
      <div className="flex min-w-0 flex-col gap-4">
      {edit ? (
        <p className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-zinc-50 px-4 py-3 text-sm text-muted">
          Loại đơn: <TypeLabel type={type} className="font-semibold text-ink" /> · không đổi được, vì mã đơn theo loại
        </p>
      ) : (
      <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <legend className="mb-1.5 text-sm font-medium">Loại đơn</legend>
        {TYPE_ORDER.map((t) => (
          <label
            key={t}
            className="flex h-12 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium has-checked:border-accent has-checked:bg-accent-soft has-checked:font-semibold has-checked:text-accent-strong has-checked:ring-1 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <span aria-hidden="true" className={`size-2.5 rounded-[3px] ${TYPE_DOT[t]}`} />
            <input
              type="radio"
              name="type"
              value={t}
              checked={type === t}
              onChange={() => setType(t)}
              className="sr-only"
            />
            {TYPE_LABEL[t]}
          </label>
        ))}
      </fieldset>
      )}

      <section className={`${ui.card} flex flex-col gap-3 p-4 md:p-5`}>
        <h2 className={ui.cardTitle}>Khách hàng</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Số điện thoại" error={fe.phone}>
            <input
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setCustomer(undefined);
              }}
              onBlur={lookup}
              aria-invalid={!!fe.phone || undefined}
              className={inputCls}
            />
          </Field>
          <Field label="Tên khách" error={fe.name}>
            <input
              name="name"
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={!!fe.name || undefined}
              className={inputCls}
            />
          </Field>
        </div>
        {looking && <p className="text-sm text-muted">Đang tìm khách…</p>}
        {!looking && customer && (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-accent-soft px-3 py-2.5">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#047857" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12l5 5 9-10" />
            </svg>
            <div className="flex flex-col text-sm">
              <b>Khách cũ: {customer.name}</b>
              <span className="text-zinc-700">
                {customer.debt > 0 ? `Đang nợ ${formatVnd(customer.debt)}` : "Không còn nợ"}
              </span>
            </div>
          </div>
        )}
        {!looking && customer === null && (
          <p className="text-sm text-muted">
            {edit
              ? "Khách mới, đơn sẽ chuyển sang khách này khi lưu."
              : "Khách mới, sẽ được lưu khi tạo đơn."}
          </p>
        )}
      </section>

      <section className={`${ui.card} flex flex-col gap-4 p-4 md:p-5`}>
        <h2 className={ui.cardTitle}>{sized ? "Quy cách" : "Hàng hoá"}</h2>
        {sized ? (
          <div className="grid grid-cols-3 gap-2">
            <Field label="Rộng (m)" error={fe.width}>
              <input name="width" inputMode="decimal" value={width} onChange={(e) => setWidth(e.target.value)} aria-invalid={!!fe.width || undefined} className={inputCls} />
            </Field>
            <Field label="Cao (m)" error={fe.height}>
              <input name="height" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} aria-invalid={!!fe.height || undefined} className={inputCls} />
            </Field>
            <Field label="Số lượng" error={fe.quantity}>
              <input name="quantity" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-invalid={!!fe.quantity || undefined} className={inputCls} />
            </Field>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Đơn giá" error={fe.unitPrice}>
              <MoneyInput name="unitPrice" value={unitPrice} onChange={setUnitPrice} invalid={!!fe.unitPrice} />
            </Field>
            <Field label="Số lượng" error={fe.quantity}>
              <input name="quantity" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-invalid={!!fe.quantity || undefined} className={inputCls} />
            </Field>
          </div>
        )}

        {type === "SIGNBOARD" && (
          <>
            <Segmented
              label="Chất liệu"
              name="material"
              value={sign.material}
              options={[
                { value: "BAT", label: "Bạt" },
                { value: "TOLE", label: "Tole" },
              ]}
              onChange={(material) => setSign({ ...sign, material })}
            />
            <Segmented
              label="Số mặt"
              name="faces"
              value={sign.faces}
              options={[
                { value: 1, label: "1 mặt" },
                { value: 2, label: "2 mặt" },
              ]}
              onChange={(faces) => setSign({ ...sign, faces })}
            />
            {showLayers ? (
              <Segmented
                label="Số lớp tole"
                name="toleLayers"
                value={sign.toleLayers}
                options={[
                  { value: 1, label: "1 lớp" },
                  { value: 2, label: "2 lớp" },
                ]}
                onChange={(toleLayers) => setSign({ ...sign, toleLayers })}
              />
            ) : (
              <input type="hidden" name="toleLayers" value="1" />
            )}
            <div className="flex flex-col">
              {(
                [
                  ["hasFooter", "Chân bảng", "sign_footer"],
                  ["hasDelivery", "Giao hàng", "sign_delivery"],
                ] as const
              ).map(([key, label, priceKey]) => (
                <label key={key} className="flex min-h-12 items-center justify-between border-b border-line-soft text-[15px] last:border-0 md:text-sm">
                  {label}
                  <span className="flex items-center gap-3 text-sm text-muted">
                    +{formatVnd(priceTable[priceKey] ?? 0)}
                    <input
                      type="checkbox"
                      name={key}
                      checked={sign[key]}
                      onChange={(e) => setSign({ ...sign, [key]: e.target.checked })}
                      className="size-5 accent-accent"
                    />
                  </span>
                </label>
              ))}
            </div>
          </>
        )}

        {preview.result?.priceKey && (
          <p className="text-xs text-muted">
            Đơn giá áp dụng:{" "}
            <b className={unitMissing ? "text-debt" : "text-ink"}>
              {formatVnd(preview.result.unitPrice)}/m²
            </b>
            {unitMissing && (
              <>
                {" "}· Chưa nhập giá,{" "}
                <Link href="/prices" className={`${ui.link} underline`}>
                  mở bảng giá
                </Link>
              </>
            )}
          </p>
        )}
      </section>

      <section className={`${ui.card} grid gap-3 p-4 sm:grid-cols-2 md:p-5`}>
        <h2 className={`${ui.cardTitle} sm:col-span-2`}>Tiền và hẹn giao</h2>
        <Field label="Chi phí phát sinh" error={fe.extraCost}>
          <MoneyInput name="extraCost" value={extraCost} onChange={setExtraCost} invalid={!!fe.extraCost} />
        </Field>
        <Field label="Giảm giá" error={fe.discount}>
          <MoneyInput name="discount" value={discount} onChange={setDiscount} invalid={!!fe.discount} />
        </Field>
        {!edit && (
          <Field label="Khách đặt cọc" error={fe.deposit}>
            <MoneyInput name="deposit" value={deposit} onChange={setDeposit} invalid={!!fe.deposit} />
          </Field>
        )}
        <Field label="Hẹn giao" error={fe.dueDate}>
          <input name="dueDate" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Ghi chú" error={fe.note}>
            <textarea
              name="note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Màu nền, chữ, vị trí logo…"
              className="w-full rounded-xl border border-zinc-300 bg-surface px-3.5 py-2.5 text-base font-normal outline-accent placeholder:text-zinc-400 md:rounded-[10px] md:text-sm"
            />
          </Field>
        </div>
      </section>

      <section className={`${ui.card} flex flex-col gap-5 p-4 md:p-5`}>
        <div className="flex flex-col gap-2">
          <div>
            <h2 className={ui.cardTitle}>Ảnh ghi chú</h2>
            <p className="text-xs text-muted">Phác thảo, ảnh hiện trạng, ảnh khách gửi. Chỉ dùng trong tiệm.</p>
          </div>
          <ImagePicker list={noteImages} addLabel="Thêm ảnh" error={fe.noteImages} onChange={() => clearError("noteImages")} />
        </div>
        <div className="flex flex-col gap-2 border-t border-line-soft pt-4">
          <div>
            <h2 className={ui.cardTitle}>Ảnh preview cho khách</h2>
            <p className="text-xs text-muted">Bản thiết kế để gửi khách duyệt.</p>
          </div>
          <ImagePicker list={previewImages} addLabel="Thêm preview" error={fe.previewImages} onChange={() => clearError("previewImages")} />
        </div>
      </section>

      </div>

      <aside
        aria-label="Tóm tắt đơn"
        className="num sticky bottom-[calc(68px+env(safe-area-inset-bottom))] z-10 -mx-4 flex flex-col gap-3 border-t border-line bg-surface px-4 pt-3 pb-4 shadow-[0_-6px_16px_rgba(24,24,27,0.06)] md:bottom-0 md:mx-0 md:rounded-xl md:border lg:top-4 lg:bottom-auto lg:p-5 lg:shadow-none"
      >
        <h2 className={`${ui.cardTitle} hidden lg:block`}>Tóm tắt</h2>
        {preview.result ? (
          <>
            <div className="flex flex-col gap-1 text-[13px] text-zinc-700 lg:gap-2 lg:text-sm">
              <div className="flex justify-between gap-3">
                <span>
                  {preview.result.areaM2 != null
                    ? `${String(Math.round(preview.result.areaM2 * 100) / 100).replace(".", ",")} m² × ${formatVnd(preview.result.unitPrice)} × ${quantity || 1}`
                    : `${formatVnd(preview.result.unitPrice)} × ${quantity || 1}`}
                </span>
                <span>{formatVnd(preview.result.base)}</span>
              </div>
              {preview.result.footer + preview.result.delivery + preview.result.extraCost > 0 && (
                <div className="flex justify-between">
                  <span>Phụ phí</span>
                  <span>+{formatVnd(preview.result.footer + preview.result.delivery + preview.result.extraCost)}</span>
                </div>
              )}
              {preview.result.discount > 0 && (
                <div className="flex justify-between">
                  <span>Giảm giá</span>
                  <span>−{formatVnd(preview.result.discount)}</span>
                </div>
              )}
            </div>
            <div className="flex items-end justify-between border-t border-dashed border-zinc-300 pt-2.5">
              <div className="flex flex-col">
                <span className="text-xs text-muted">Thành tiền</span>
                <b className="text-2xl font-bold tracking-tight">{formatVnd(preview.result.total)}</b>
              </div>
              {depositValue > 0 && remain != null && (
                <div className="flex flex-col items-end">
                  <span className="text-xs text-muted">
                    {edit ? `Đã trả ${formatVnd(edit.paid)} · còn nợ` : "Còn lại sau cọc"}
                  </span>
                  <b className={remain < 0 ? "text-debt" : "text-lg text-debt"}>
                    {remain < 0
                      ? edit
                        ? "Thấp hơn số đã trả"
                        : "Cọc lớn hơn thành tiền"
                      : formatVnd(remain)}
                  </b>
                </div>
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">
            {preview.error ??
              (sized ? "Nhập kích thước để xem giá." : "Nhập đơn giá để xem thành tiền.")}
          </p>
        )}

        {formError && (
          <p role="alert" className="text-sm font-medium text-debt">
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || preparingImages}
          className={`${ui.btnPrimary} h-12 text-base md:h-11`}
        >
          {submitting && imagesLeft > 0
            ? `Đang tải ảnh lên, còn ${imagesLeft} ảnh…`
            : preparingImages
              ? "Đang xử lý ảnh…"
              : edit
            ? submitting
              ? "Đang lưu…"
              : "Lưu thay đổi"
            : submitting
              ? "Đang tạo đơn…"
              : "Tạo đơn"}
        </button>
      </aside>
    </form>
  );
}
