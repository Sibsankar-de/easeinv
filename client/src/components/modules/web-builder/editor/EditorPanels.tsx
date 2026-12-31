"use client";

import { ReactNode, useState } from "react";
import { useDefaultLayout } from "react-resizable-panels";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Tabs } from "@/components/ui/tabs";

const PANELS = [
  { id: "chat", label: "Chat" },
  { id: "preview", label: "Preview" },
];
const PANEL_IDS = PANELS.map((panel) => panel.id);

/** Chat and preview side by side with a draggable divider, or as tabs below `lg`. */
export function EditorPanels({
  chat,
  preview,
}: {
  chat: ReactNode;
  preview: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState("chat");
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: "store-editor-panels",
    panelIds: PANEL_IDS,
  });

  // Both panels stay mounted so an unsent message survives a tab change. The
  // attribute is needed because a panel applies `className` to its inner element.
  const getTabState = (id: string) => ({
    "data-inactive-tab": activeTab === id ? undefined : "",
  });

  return (
    <>
      <Tabs
        tabs={PANELS}
        activeTab={activeTab}
        onChange={setActiveTab}
        className="mb-0 bg-card px-4 pt-3 lg:hidden"
      />
      <div className="min-h-0 flex-1">
        <ResizablePanelGroup
          defaultLayout={defaultLayout}
          onLayoutChanged={onLayoutChanged}
          className="max-lg:*:data-inactive-tab:hidden! max-lg:*:data-panel:grow!"
        >
          <ResizablePanel
            id="chat"
            defaultSize="30%"
            minSize={340}
            {...getTabState("chat")}
          >
            {chat}
          </ResizablePanel>
          <ResizableHandle
            withHandle
            aria-label="Resize chat and preview"
            className="transition-colors hover:bg-primary/50 max-lg:hidden [&>div]:h-10 [&>div]:w-1.5 [&>div]:bg-muted-foreground/50"
          />
          <ResizablePanel
            id="preview"
            defaultSize="70%"
            minSize={280}
            {...getTabState("preview")}
          >
            {preview}
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </>
  );
}
