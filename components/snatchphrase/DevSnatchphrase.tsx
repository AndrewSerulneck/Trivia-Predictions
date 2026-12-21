"use client";

import { useState } from "react";
import { SnatchphraseGame } from "@/components/snatchphrase/SnatchphraseGame";
import { createDevTransport } from "@/components/snatchphrase/devTransport";

/** /snatchphrase?demo=1 under `npm run dev`: the real screens on a made-up room. No server, nothing saved. */
export const DevSnatchphrase = () => {
  const [transport] = useState(() => createDevTransport());
  return <SnatchphraseGame transport={transport} />;
};
