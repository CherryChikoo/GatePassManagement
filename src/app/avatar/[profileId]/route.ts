import { getAuthUser } from "@/lib/auth/helpers";
import { cookies } from "next/headers";
import { GATE_DEVICE_COOKIE, deviceIdFromToken } from "@/lib/auth/gate-device";
import { downloadAvatarAdmin } from "@/lib/storage/storage-admin";

/**
 * Profile photo. Signed-in users, or an enrolled gate tablet's own signed cookie (the guard cards on
 * /gate-login are shown before anyone signs in). The address carries ?v=<when it was
 * set>, so the browser keeps the picture until it changes — almost no repeat
 * downloads (free-tier friendly). Not under /api, whose responses are never cached.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ profileId: string }> }) {
  const user = await getAuthUser();
  if (!user && !(await deviceIdFromToken((await cookies()).get(GATE_DEVICE_COOKIE)?.value))) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { profileId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(profileId)) return new Response("Not found", { status: 404 });

  const bytes = await downloadAvatarAdmin(profileId);
  if (!bytes) return new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });

  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
