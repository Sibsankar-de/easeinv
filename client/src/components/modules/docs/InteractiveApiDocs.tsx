"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Copy, KeyRound } from "lucide-react";
import { ApiKeyInput } from "./ApiKeyInput";
import { CollectionAccordion } from "./CollectionAccordion";
import { MethodBadge } from "./MethodBadge";
import { ParamsTable } from "./QueryParamTable";
import { RequestSnippet } from "./RequestSnippet";
import { ResponseConsole, ProxyResponse } from "./ResponseConsole";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useNavContext } from "@/contexts/NavContext";
import { API_ENDPOINTS, ApiEndpoint } from "@/lib/api-explorer/endpoints";

const DUMMY_TEST_KEY = "sk_easeinv_test_dummy_key";
const LS_KEY = "easeinv_docs_api_key";
const DISPLAY_BASE = "https://api.easeinv.com";

/** Extract :paramName tokens from a path string */
function extractPathParams(path: string): string[] {
  return (path.match(/:([a-zA-Z]+)/g) || []).map((p) => p.slice(1));
}

/** Replace :param tokens in path with values from the map */
function resolvePath(
  path: string,
  pathValues: Record<string, string>,
): string {
  let resolved = path;
  for (const [key, val] of Object.entries(pathValues)) {
    resolved = resolved.replace(`:${key}`, encodeURIComponent(val || `:${key}`));
  }
  return resolved;
}

/** Append non-empty query params to a path */
function appendQuery(path: string, queryValues: Record<string, string>): string {
  const qs = Object.entries(queryValues)
    .filter(([, v]) => v.trim() !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
  return qs ? `${path}?${qs}` : path;
}

function buildResolvedPath(
  endpoint: ApiEndpoint,
  pathValues: Record<string, string>,
  queryValues: Record<string, string>,
): string {
  const withPath = resolvePath(endpoint.path, pathValues);
  const queryParams = (endpoint.params || []).filter((p) => p.in === "query");
  const queryOnlyValues: Record<string, string> = {};
  for (const p of queryParams) {
    if (queryValues[p.name]) queryOnlyValues[p.name] = queryValues[p.name];
  }
  return appendQuery(withPath, queryOnlyValues);
}

function initStateForEndpoint(endpoint: ApiEndpoint) {
  const pathParamNames = extractPathParams(endpoint.path);
  const pathValues: Record<string, string> = {};
  for (const n of pathParamNames) pathValues[n] = "";

  const queryValues: Record<string, string> = {};
  for (const p of (endpoint.params || []).filter((p) => p.in === "query")) {
    queryValues[p.name] =
      p.defaultToCurrentUrl && typeof window !== "undefined"
        ? window.location.href
        : "";
  }

  const bodyStr = endpoint.defaultBody
    ? JSON.stringify(endpoint.defaultBody, null, 2)
    : "";

  return { pathValues, queryValues, bodyStr };
}

/** Endpoint from `?endpoint=` or the first one of `?collection=`. */
function endpointFromParams(params: URLSearchParams): ApiEndpoint {
  const byId = API_ENDPOINTS.find((e) => e.id === params.get("endpoint"));
  if (byId) return byId;
  const byCollection = API_ENDPOINTS.find((e) => e.collection === params.get("collection"));
  return byCollection ?? API_ENDPOINTS[0];
}

/**
 * Interactive API explorer (design.md §4.5): endpoint list · request line ·
 * params/body/auth tabs · response console · code snippet.
 */
export function InteractiveApiDocs() {
  const { navHeight } = useNavContext();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeEndpoint = endpointFromParams(searchParams);

  const [apiKey, setApiKey] = useState(DUMMY_TEST_KEY);
  const [inputs, setInputs] = useState(() => ({
    endpointId: activeEndpoint.id,
    ...initStateForEndpoint(activeEndpoint),
  }));
  const [tab, setTab] = useState("params");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<ProxyResponse | null>(null);
  const [copied, setCopied] = useState(false);

  // Reset request inputs whenever the selected endpoint changes (list click or URL).
  if (inputs.endpointId !== activeEndpoint.id) {
    setInputs({ endpointId: activeEndpoint.id, ...initStateForEndpoint(activeEndpoint) });
    setResponse(null);
    setTab("params");
  }
  const { pathValues, queryValues, bodyStr } = inputs;
  const setPathValues = (fn: (p: Record<string, string>) => Record<string, string>) =>
    setInputs((prev) => ({ ...prev, pathValues: fn(prev.pathValues) }));
  const setQueryValues = (fn: (p: Record<string, string>) => Record<string, string>) =>
    setInputs((prev) => ({ ...prev, queryValues: fn(prev.queryValues) }));
  const setBodyStr = (v: string) => setInputs((prev) => ({ ...prev, bodyStr: v }));

  // Populate defaultToCurrentUrl params after hydration when SSR initialized them empty.
  useEffect(() => {
    const defaults = (activeEndpoint.params || []).filter(
      (p) => p.in === "query" && p.defaultToCurrentUrl,
    );
    if (defaults.length === 0) return;

    const currentUrl = window.location.href;
    setInputs((prev) => {
      if (prev.endpointId !== activeEndpoint.id) return prev;
      let changed = false;
      const nextQuery = { ...prev.queryValues };
      for (const p of defaults) {
        if (!nextQuery[p.name]) {
          nextQuery[p.name] = currentUrl;
          changed = true;
        }
      }
      return changed ? { ...prev, queryValues: nextQuery } : prev;
    });
  }, [activeEndpoint]);

  // Load saved API key from localStorage.
  useEffect(() => {
    const saved = localStorage.getItem(LS_KEY);
    if (saved) setApiKey(saved);
  }, []);

  const handleKeyChange = (key: string) => {
    setApiKey(key);
    localStorage.setItem(LS_KEY, key);
  };
  const handleResetKey = () => handleKeyChange(DUMMY_TEST_KEY);

  const handleSelectEndpoint = useCallback(
    (id: string) => {
      router.replace(`${pathname}?endpoint=${id}`, { scroll: false });
    },
    [router, pathname],
  );

  const pathParams = (activeEndpoint.params || []).filter((p) => p.in === "path");
  const queryParams = (activeEndpoint.params || []).filter((p) => p.in === "query");
  const hasBody = ["POST", "PATCH"].includes(activeEndpoint.method);
  const resolvedPath = buildResolvedPath(activeEndpoint, pathValues, queryValues);
  const missingPath = pathParams.filter((p) => !pathValues[p.name]?.trim());

  const runPlayground = useCallback(async () => {
    setLoading(true);
    setResponse(null);

    let parsedBody: unknown = undefined;
    if (hasBody && bodyStr.trim()) {
      try {
        parsedBody = JSON.parse(bodyStr);
      } catch {
        setResponse({
          status: 400,
          statusText: "Bad Request",
          data: { message: "Invalid JSON in request body" },
          elapsed: 0,
        });
        setTab("body");
        setLoading(false);
        return;
      }
    }

    try {
      const res = await fetch("/api/docs-proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: activeEndpoint.method,
          path: resolvedPath,
          body: parsedBody,
          apiKey,
        }),
      });
      const data: ProxyResponse = await res.json();
      setResponse(data);
      if (data.redirectUrl) {
        window.location.assign(data.redirectUrl);
      }
    } catch {
      setResponse({
        status: 500,
        statusText: "Network Error",
        data: { message: "Could not reach the proxy. Is the server running?" },
        elapsed: 0,
      });
    } finally {
      setLoading(false);
    }
  }, [hasBody, bodyStr, activeEndpoint.method, resolvedPath, apiKey]);

  // Ctrl/⌘ + Enter sends the request.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !loading) {
        e.preventDefault();
        runPlayground();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [runPlayground, loading]);

  const fullUrl = `${DISPLAY_BASE}${resolvedPath}`;
  const copyUrl = async () => {
    await navigator.clipboard?.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const paramCount = pathParams.length + queryParams.length;
  const stickyStyle = useMemo(
    () => ({
      top: `${navHeight + 16}px`,
      maxHeight: `calc(100vh - ${navHeight + 32}px)`,
    }),
    [navHeight],
  );

  return (
    <div className="not-prose space-y-5">
      <ApiKeyInput apiKey={apiKey} onKeyChange={handleKeyChange} onReset={handleResetKey} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
        {/* Endpoint list */}
        <aside
          className="overflow-y-auto rounded-xl bg-card p-3 ring-1 ring-foreground/10 lg:sticky"
          style={stickyStyle}
        >
          <CollectionAccordion
            endpoints={API_ENDPOINTS}
            activeEndpointId={activeEndpoint.id}
            onSelectEndpoint={handleSelectEndpoint}
          />
        </aside>

        {/* Request / response */}
        <section className="min-w-0 space-y-5">
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold tracking-tight">{activeEndpoint.name}</h2>
            <p className="text-sm leading-6 text-muted-foreground">
              {activeEndpoint.description}
            </p>
          </div>

          {/* Request line */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-card py-1.5 pr-1.5 pl-2">
              <MethodBadge method={activeEndpoint.method} />
              <code className="min-w-0 flex-1 truncate font-mono text-xs" title={fullUrl}>
                <span className="text-muted-foreground">{DISPLAY_BASE}</span>
                {resolvedPath}
              </code>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={copyUrl}
                tooltip={copied ? "Copied" : "Copy URL"}
                aria-label="Copy URL"
              >
                {copied ? <Check className="text-success" /> : <Copy />}
              </Button>
            </div>
            <Button
              onClick={runPlayground}
              loading={loading}
              loadingMessage="Sending…"
              className="sm:min-w-28"
              tooltip={
                missingPath.length
                  ? `Fill in: ${missingPath.map((p) => p.name).join(", ")}`
                  : "Send request (Ctrl + Enter)"
              }
            >
              Send
              <ArrowRight />
            </Button>
          </div>

          {/* Request tabs */}
          <div className="rounded-xl bg-card ring-1 ring-foreground/10">
            <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="gap-0">
              <TabsList variant="line" className="h-auto! w-full justify-start gap-5 border-b px-4">
                <TabsTrigger value="params" className="flex-none rounded-none px-0.5 pt-3 pb-2.5 after:bg-primary">
                  Params
                  {paramCount > 0 && (
                    <Badge variant="secondary" className="h-4.5 px-1.5 text-[10px]">
                      {paramCount}
                    </Badge>
                  )}
                </TabsTrigger>
                {hasBody && (
                  <TabsTrigger value="body" className="flex-none rounded-none px-0.5 pt-3 pb-2.5 after:bg-primary">
                    Body
                  </TabsTrigger>
                )}
                <TabsTrigger value="auth" className="flex-none rounded-none px-0.5 pt-3 pb-2.5 after:bg-primary">
                  Auth
                </TabsTrigger>
              </TabsList>

              <TabsContent value="params" className="space-y-5 p-4">
                {paramCount === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    This endpoint has no parameters.
                  </p>
                ) : (
                  <>
                    <ParamsTable
                      title="Path parameters"
                      params={pathParams}
                      values={pathValues}
                      onChange={(name, val) => setPathValues((prev) => ({ ...prev, [name]: val }))}
                    />
                    <ParamsTable
                      title="Query parameters"
                      params={queryParams}
                      values={queryValues}
                      onChange={(name, val) => setQueryValues((prev) => ({ ...prev, [name]: val }))}
                    />
                  </>
                )}
              </TabsContent>

              {hasBody && (
                <TabsContent value="body" className="space-y-2 p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">
                      JSON body
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setBodyStr(initStateForEndpoint(activeEndpoint).bodyStr)}
                    >
                      Reset example
                    </Button>
                  </div>
                  <Textarea
                    value={bodyStr}
                    onValueChange={setBodyStr}
                    rows={12}
                    spellCheck={false}
                    className="min-h-64 font-mono text-xs leading-5"
                    placeholder="{}"
                  />
                  {activeEndpoint.bodyFields && activeEndpoint.bodyFields.length > 0 && (
                    <ul className="grid gap-x-6 gap-y-1.5 pt-2 text-xs sm:grid-cols-2">
                      {activeEndpoint.bodyFields.map((f) => (
                        <li key={f.name} className="flex gap-1.5">
                          <code className="font-mono font-semibold">{f.name}</code>
                          <span className="text-muted-foreground">
                            {f.type}
                            {f.required ? " · required" : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>
              )}

              <TabsContent value="auth" className="space-y-3 p-4 text-sm">
                <p className="flex items-center gap-2 text-muted-foreground">
                  <KeyRound className="size-4" />
                  Sent as <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">Authorization: Bearer &lt;API key&gt;</code>
                </p>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    Required scopes (any one)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeEndpoint.scopes.map((scope) => (
                      <Badge key={scope} variant="outline" className="font-mono text-[11px]">
                        {scope}
                      </Badge>
                    ))}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>

          <ResponseConsole loading={loading} response={response} />

          <RequestSnippet
            endpoint={activeEndpoint}
            apiKey={apiKey}
            resolvedPath={resolvedPath}
            bodyStr={bodyStr}
          />
        </section>
      </div>
    </div>
  );
}
