import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { method, path, body, apiKey } = await req.json();

    const url = `${process.env.DOCS_API_URI}${path}`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    };

    const fetchOptions: RequestInit = {
      method,
      headers,
      redirect: "manual",
      ...(body != null ? { body: JSON.stringify(body) } : {}),
    };

    const start = Date.now();
    const serverRes = await fetch(url, fetchOptions);
    const elapsed = Date.now() - start;

    const isRedirect = serverRes.status >= 300 && serverRes.status < 400;
    const redirectUrl = isRedirect ? serverRes.headers.get("location") : null;

    let data: unknown;
    if (isRedirect) {
      data = { location: redirectUrl };
    } else {
      const contentType = serverRes.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        data = await serverRes.json();
      } else {
        data = await serverRes.text();
      }
    }

    return NextResponse.json({
      status: serverRes.status,
      statusText: serverRes.statusText,
      data,
      elapsed,
      ...(redirectUrl ? { redirectUrl } : {}),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Proxy request failed";
    return NextResponse.json(
      { status: 500, statusText: "Proxy Error", data: { message }, elapsed: 0 },
      { status: 500 },
    );
  }
}
