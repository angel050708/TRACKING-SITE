import { getEnv } from "@/platform/env";

export const dynamic = "force-dynamic";

/** Lets Android open the links of this site straight in the driver app. */
export function GET(): Response {
  const fingerprint = getEnv().ANDROID_CERT_SHA256;
  if (!fingerprint) return new Response(null, { status: 404 });
  return Response.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: "hn.trackingsite.conductor",
        sha256_cert_fingerprints: [fingerprint],
      },
    },
  ]);
}
