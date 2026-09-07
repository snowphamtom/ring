import { createFileRoute } from "@tanstack/react-router";
import { RingApp } from "@/components/ring/ring-app";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <RingApp />;
}
