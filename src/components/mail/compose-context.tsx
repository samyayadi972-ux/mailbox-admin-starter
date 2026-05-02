"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import type { MailMessage, MailThread } from "@/lib/mail-db";

export type ComposeMode = "new" | "reply" | "replyAll" | "forward" | "draft";
export type ComposeSize = "side" | "centered" | "fullscreen";

export type ComposeDraftData = {
  id: string;
  threadId: string | null;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  html: string | null;
  text: string | null;
  replyToMessageId: string | null;
  replyToReferences: string[];
};

export type ComposeOpenOptions =
  | { mode: "new" }
  | { mode: "reply" | "replyAll" | "forward"; thread: MailThread; replyToMessage: MailMessage }
  | { mode: "draft"; draft: ComposeDraftData };

type ComposeState =
  | { open: false }
  | (ComposeOpenOptions & { open: true });

type Ctx = {
  state: ComposeState;
  open: (opts: ComposeOpenOptions) => void;
  close: () => void;
};

const ComposeContext = createContext<Ctx | null>(null);

export function ComposeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ComposeState>({ open: false });

  const open = useCallback((opts: ComposeOpenOptions) => {
    setState({ ...opts, open: true });
  }, []);

  const close = useCallback(() => {
    setState({ open: false });
  }, []);

  return (
    <ComposeContext.Provider value={{ state, open, close }}>
      {children}
    </ComposeContext.Provider>
  );
}

export function useCompose(): Ctx {
  const ctx = useContext(ComposeContext);
  if (!ctx) throw new Error("useCompose must be used inside <ComposeProvider>");
  return ctx;
}
