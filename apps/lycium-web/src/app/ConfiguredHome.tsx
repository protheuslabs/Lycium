"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { landingPath } from "../platformReleasePolicy";
import LyciumClientShell from "./LyciumClientShell";

export default function ConfiguredHome() {
  const router = useRouter();
  const destination = landingPath();
  useEffect(() => { if (destination !== "/") router.replace(destination); }, [destination, router]);
  return destination === "/" ? <LyciumClientShell initialPath="/" /> : <p role="status">Opening Lycium…</p>;
}
