"use client";

import { useState } from "react";
import { Terminal } from "lucide-react";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@/components/ui/code-block";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { HighlightedLines } from "./CodeHighlight";
import { ApiEndpoint } from "@/lib/api-explorer/endpoints";

type CodeLang = "curl" | "javascript" | "python";

const LANG_LABELS: Record<CodeLang, string> = {
  curl: "cURL",
  javascript: "JavaScript",
  python: "Python",
};

interface RequestSnippetProps {
  endpoint: ApiEndpoint;
  apiKey: string;
  resolvedPath: string; // path with :params already substituted + query string appended
  bodyStr: string;      // current request body JSON string
}

function buildSnippet(
  endpoint: ApiEndpoint,
  lang: CodeLang,
  apiKey: string,
  resolvedPath: string,
  bodyStr: string,
): string {
  const BASE = "https://api.easeinv.com";
  const url = `${BASE}${resolvedPath}`;
  const hasBody = ["POST", "PATCH"].includes(endpoint.method);
  const bodyFormatted = bodyStr || "{}";

  if (lang === "curl") {
    const methodFlag =
      endpoint.method === "GET" ? "" : `-X ${endpoint.method} `;
    const headerLine = `-H "Authorization: Bearer ${apiKey}"`;
    const contentHeader = hasBody ? ` \\\n  -H "Content-Type: application/json"` : "";
    const bodyLine = hasBody
      ? ` \\\n  -d '${bodyFormatted.replace(/\n/g, "\n  ")}'`
      : "";
    return `curl ${methodFlag}"${url}" \\\n  ${headerLine}${contentHeader}${bodyLine}`;
  }

  if (lang === "javascript") {
    const methodProp =
      endpoint.method === "GET" ? "" : `\n  method: '${endpoint.method}',`;
    const bodyProp = hasBody
      ? `\n  body: JSON.stringify(${bodyFormatted.replace(/\n/g, "\n  ")}),`
      : "";
    const contentTypeProp = hasBody
      ? `\n    'Content-Type': 'application/json',`
      : "";
    return `fetch('${url}', {${methodProp}
  headers: {
    'Authorization': 'Bearer ${apiKey}',${contentTypeProp}
  },${bodyProp}
})
  .then(res => res.json())
  .then(data => console.log(data));`;
  }

  if (lang === "python") {
    const method = endpoint.method.toLowerCase();
    const bodyArg = hasBody ? `, json=${bodyFormatted}` : "";
    return `import requests

url = "${url}"
headers = {
    "Authorization": "Bearer ${apiKey}",${hasBody ? '\n    "Content-Type": "application/json",' : ""}
}

response = requests.${method}(url, headers=headers${bodyArg})
print(response.json())`;
  }

  return "";
}

/** `sk_inv_688f…48cf` — keeps the prefix and last 4 characters. */
function maskKey(key: string): string {
  if (key.length <= 14) return key;
  return `${key.slice(0, 10)}…${key.slice(-4)}`;
}

export function RequestSnippet({
  endpoint,
  apiKey,
  resolvedPath,
  bodyStr,
}: RequestSnippetProps) {
  const [codeLang, setCodeLang] = useState<CodeLang>("curl");

  // The copy button gets the real key; the on-screen snippet shows a masked one
  // so keys don't leak through screenshots or screen sharing.
  const codeSnippet = buildSnippet(endpoint, codeLang, apiKey, resolvedPath, bodyStr);
  const displaySnippet = buildSnippet(endpoint, codeLang, maskKey(apiKey), resolvedPath, bodyStr);

  return (
    <CodeBlock size="sm" className="bg-card">
      <CodeBlockHeader className="border-b pb-2.5">
        <CodeBlockTitle>
          <Terminal />
          Request
        </CodeBlockTitle>
        <CodeBlockActions>
          <ToggleGroup
            size="sm"
            variant="outline"
            value={[codeLang]}
            onValueChange={(vals) => {
              const next = vals[vals.length - 1] as CodeLang | undefined;
              if (next) setCodeLang(next);
            }}
          >
            {(["curl", "javascript", "python"] as CodeLang[]).map((lang) => (
              <ToggleGroupItem
                key={lang}
                value={lang}
                className="h-6 px-2 text-xs data-pressed:bg-accent data-pressed:text-accent-foreground"
              >
                {LANG_LABELS[lang]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <CodeBlockCopyButton value={codeSnippet} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent>
        <HighlightedLines
          code={displaySnippet}
          language={codeLang === "curl" ? "bash" : codeLang}
        />
      </CodeBlockContent>
    </CodeBlock>
  );
}
