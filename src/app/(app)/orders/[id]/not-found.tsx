import { NotFoundScreen } from "@/components/states";

export default function OrderNotFound() {
  return (
    <NotFoundScreen
      title="Không tìm thấy đơn"
      text="Đơn này không có hoặc đường dẫn bị sai."
      back={{ href: "/orders", label: "Về danh sách đơn" }}
    />
  );
}
