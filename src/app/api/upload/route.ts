import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { auth } from "@/auth";
import { ORDER_IMAGE_MAX_BYTES, ORDER_IMAGE_PREFIX, ORDER_IMAGE_TYPES } from "@/lib/blob";
import { BRAND_PREFIX } from "@/lib/brand";

/**
 * Hands the browser a short-lived token to upload one image (an order image
 * under orders/, or a logo under branding/) straight to
 * Vercel Blob, so the file never passes through a server action (1 MB limit).
 * The form then saves the returned URL.
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const known = [ORDER_IMAGE_PREFIX, BRAND_PREFIX].some((p) => pathname.startsWith(p));
        if (!known || pathname.includes("..")) {
          throw new Error("Đường dẫn ảnh không hợp lệ.");
        }
        return {
          allowedContentTypes: ORDER_IMAGE_TYPES,
          maximumSizeInBytes: ORDER_IMAGE_MAX_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("[upload] token request failed:", error);
    return NextResponse.json({ error: "Không tải ảnh lên được." }, { status: 400 });
  }
}
