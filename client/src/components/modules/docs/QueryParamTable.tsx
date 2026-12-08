"use client";

import { ApiParam } from "@/lib/api-explorer/endpoints";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface ParamsTableProps {
  title: string;
  params: ApiParam[];
  values: Record<string, string>;
  onChange: (name: string, value: string) => void;
}

/** Editable parameter table (shadcn Table) for path and query params. */
export function ParamsTable({ title, params, values, onChange }: ParamsTableProps) {
  if (params.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-muted-foreground uppercase">{title}</p>
      <div className="overflow-hidden rounded-lg ring-1 ring-foreground/10">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[38%] px-3 text-xs">Parameter</TableHead>
              <TableHead className="px-3 text-xs">Value</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {params.map((p) => (
              <TableRow key={p.name} className="hover:bg-transparent">
                <TableCell className="px-3 py-2.5 align-top whitespace-normal">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <code className="font-mono text-xs font-semibold">{p.name}</code>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {p.type}
                    </span>
                    {p.required && (
                      <Badge variant="danger" className="h-4 px-1.5 text-[10px]">
                        required
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{p.desc}</p>
                </TableCell>
                <TableCell className="px-3 py-2.5 align-top">
                  <Input
                    value={values[p.name] || ""}
                    onValueChange={(v) => onChange(p.name, v)}
                    placeholder={p.required ? `Enter ${p.name}` : "Optional"}
                    aria-label={p.name}
                    className="font-mono text-xs"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
