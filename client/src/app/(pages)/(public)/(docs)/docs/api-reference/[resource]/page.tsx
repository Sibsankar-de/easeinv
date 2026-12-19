import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import {
  API_ENDPOINTS,
  type ApiEndpoint,
  type ApiResponseSpec,
} from "@/lib/api-explorer/endpoints";
import { API_RESOURCES } from "@/constants/docs-nav";
import { MethodBadge } from "@/components/modules/docs/MethodBadge";
import { CodeHighlight } from "@/components/modules/docs/CodeHighlight";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const BASE_URL = "https://api.easeinv.com";

export function generateStaticParams() {
  return API_RESOURCES.map((r) => ({ resource: r.key }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ resource: string }>;
}): Promise<Metadata> {
  const { resource } = await params;
  const meta = API_RESOURCES.find((r) => r.key === resource);
  return {
    title: meta ? `Docs: ${meta.title} API` : "Docs: API reference",
    description: meta
      ? `EaseInv ${meta.title} API — endpoints, parameters, request bodies and scopes.`
      : undefined,
  };
}

function FieldTable({
  rows,
}: {
  rows: { name: string; type: string; required: boolean; desc: string; in?: string }[];
}) {
  return (
    <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[30%] px-4 text-xs">Name</TableHead>
            <TableHead className="w-[18%] px-4 text-xs">Type</TableHead>
            <TableHead className="px-4 text-xs">Description</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={`${r.in ?? "body"}-${r.name}`} className="hover:bg-transparent">
              <TableCell className="px-4 py-2.5 align-top">
                <code className="font-mono text-xs font-semibold">{r.name}</code>
                {r.required && (
                  <Badge variant="danger" className="ml-2 h-4 px-1.5 text-[10px]">
                    required
                  </Badge>
                )}
              </TableCell>
              <TableCell className="px-4 py-2.5 align-top font-mono text-xs text-muted-foreground">
                {r.type}
                {r.in ? ` · ${r.in}` : ""}
              </TableCell>
              <TableCell className="px-4 py-2.5 align-top text-sm whitespace-normal text-foreground/80">
                {r.desc}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function statusBadgeVariant(status: number) {
  if (status >= 200 && status < 300) return "success" as const;
  if (status >= 300 && status < 400) return "info" as const;
  if (status >= 400 && status < 500) return "warning" as const;
  return "danger" as const;
}

function ResponsesSection({ responses }: { responses: ApiResponseSpec[] }) {
  return (
    <div className="space-y-3">
      <h3 className="text-base font-semibold">Responses</h3>
      {responses.map((res) => (
        <div
          key={res.status}
          className="space-y-2.5 rounded-xl border bg-card p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={statusBadgeVariant(res.status)}
              className="font-mono text-xs"
            >
              {res.status}
            </Badge>
            <span className="text-sm text-foreground/80">{res.description}</span>
          </div>

          {res.headers && Object.keys(res.headers).length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Headers</p>
              <CodeHighlight
                code={Object.entries(res.headers)
                  .map(([key, type]) => `${key}: ${type}`)
                  .join("\n")}
                language="yaml"
              />
            </div>
          )}

          {res.template !== undefined && (
            <CodeHighlight
              title="Response schema"
              code={JSON.stringify(res.template, null, 2)}
              language="json"
            />
          )}
        </div>
      ))}
    </div>
  );
}

function EndpointSection({ ep }: { ep: ApiEndpoint }) {
  const params = ep.params ?? [];
  return (
    <section className="space-y-4">
      <h2
        id={ep.id}
        className="mt-12 scroll-mt-6 border-b pb-2 text-2xl font-semibold tracking-tight"
      >
        {ep.name}
      </h2>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2">
        <MethodBadge method={ep.method} />
        <code className="min-w-0 flex-1 truncate font-mono text-sm">{ep.path}</code>
        <Link
          href={`/docs/api?endpoint=${ep.id}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Try it
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      <p className="leading-7 text-foreground/80">{ep.description}</p>

      <div className="flex flex-wrap items-center gap-1.5 text-sm">
        <ShieldCheck className="size-4 text-muted-foreground" />
        <span className="text-muted-foreground">Scopes (any one):</span>
        {ep.scopes.map((s) => (
          <Badge key={s} variant="outline" className="font-mono text-[11px]">
            {s}
          </Badge>
        ))}
      </div>

      {params.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-base font-semibold">Parameters</h3>
          <FieldTable rows={params} />
        </div>
      )}

      {ep.bodyFields && ep.bodyFields.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-base font-semibold">Request body</h3>
          <FieldTable rows={ep.bodyFields} />
        </div>
      )}

      {ep.defaultBody && (
        <div className="space-y-2">
          <h3 className="text-base font-semibold">Example body</h3>
          <CodeHighlight code={JSON.stringify(ep.defaultBody, null, 2)} language="json" />
        </div>
      )}

      {ep.responses && ep.responses.length > 0 && (
        <ResponsesSection responses={ep.responses} />
      )}
    </section>
  );
}

export default async function ApiResourcePage({
  params,
}: {
  params: Promise<{ resource: string }>;
}) {
  const { resource } = await params;
  const meta = API_RESOURCES.find((r) => r.key === resource);
  if (!meta) notFound();
  const endpoints = API_ENDPOINTS.filter((e) => e.collection === resource);

  return (
    <div>
      <h1 className="mb-3 text-3xl font-semibold tracking-tight md:text-4xl">
        {meta.title} API
      </h1>
      <p className="mb-4 leading-7 text-foreground/80">
        {endpoints.length} endpoints. All paths are relative to{" "}
        <code className="rounded-md border bg-muted px-1.5 py-0.5 font-mono text-[0.85em]">
          {BASE_URL}
        </code>{" "}
        and require an API key with one of the listed scopes — see{" "}
        <Link href="/docs/authentication" className="font-medium text-primary underline-offset-4 hover:underline">
          Authentication
        </Link>
        . Responses use the standard envelope described in the{" "}
        <Link href="/docs/api-reference" className="font-medium text-primary underline-offset-4 hover:underline">
          API reference overview
        </Link>
        .
      </p>

      <div className="my-6 overflow-hidden rounded-xl ring-1 ring-foreground/10">
        {endpoints.map((ep) => (
          <a
            key={ep.id}
            href={`#${ep.id}`}
            className="flex items-center gap-3 border-b px-4 py-2.5 text-sm last:border-0 hover:bg-muted/50"
          >
            <MethodBadge method={ep.method} />
            <code className="min-w-0 flex-1 truncate font-mono text-xs">{ep.path}</code>
            <span className="hidden text-muted-foreground sm:inline">{ep.name}</span>
          </a>
        ))}
      </div>

      {endpoints.map((ep) => (
        <EndpointSection key={ep.id} ep={ep} />
      ))}
    </div>
  );
}
