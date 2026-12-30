"use client";

import { useState } from "react";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { useWebBuilder } from "@/hooks/use-web-builder";
import { Onboarding } from "./onboarding/Onboarding";
import { Overview } from "./overview/Overview";
import { LoadState } from "./shared/LoadState";

export function OnlineStoreView() {
  const { status, isNew, messages, refresh, sendPrompt } = useWebBuilder();
  const { navigate } = useStoreNavigation();
  const [isCreating, setIsCreating] = useState(false);

  // Stays set after success so the overview does not flash before the editor opens.
  const handleCreate = async (request: string) => {
    setIsCreating(true);
    if (await sendPrompt(request)) navigate("/online-store/editor");
    else setIsCreating(false);
  };

  if (status !== "success") {
    return <LoadState hasFailed={status === "failed"} onRetry={refresh} />;
  }
  if (isNew || isCreating) {
    return <Onboarding isCreating={isCreating} onCreate={handleCreate} />;
  }
  return <Overview messages={messages} />;
}
