import type { ReactNode } from "react";

import PageTransition from "./motion/PageTransition";
import Sidebar from "./Sidebar";

type AppShellProps = {
  children: ReactNode;
};

export default function AppShell({ children }: AppShellProps) {
  return (
    <main className="relative min-h-screen bg-slate-950 text-white">
      <div
        aria-hidden
        className="bg-command-grid pointer-events-none fixed inset-0 opacity-60"
      />

      <Sidebar />

      <section className="relative pt-20 lg:ml-64 lg:pt-0">
        <PageTransition>{children}</PageTransition>
      </section>
    </main>
  );
}
