"use client";

import { useState } from "react";
import { CatchphraseGame } from "@/components/catchphrase/CatchphraseGame";
import { createDevTransport } from "@/components/catchphrase/devTransport";

/** /catchphrase?demo=1 under `npm run dev`: the real screens on a made-up room. No server, nothing saved. */
export const DevCatchphrase = () => {
  const [transport] = useState(() => createDevTransport());
  return <CatchphraseGame transport={transport} />;
};
