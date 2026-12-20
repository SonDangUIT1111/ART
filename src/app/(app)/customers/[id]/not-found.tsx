import { NotFoundScreen } from "@/components/states";

export default function CustomerNotFound() {
  return (
    <NotFoundScreen
      title="Không tìm thấy khách"
      text="Khách này không có hoặc đường dẫn bị sai."
      back={{ href: "/customers", label: "Về danh sách khách" }}
    />
  );
}
