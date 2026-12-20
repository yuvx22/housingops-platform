"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Bot,
  Building2,
  ClipboardCheck,
  Compass,
  DoorOpen,
  LayoutDashboard,
  ListTodo,
  MessageSquarePlus,
  Map,
  Settings,
  TriangleAlert,
  Wrench,
} from "lucide-react";

import AccountPanel from "@/components/auth/AccountPanel";

const navigation = [
  { name: "Dashboard", icon: LayoutDashboard, href: "/" },
  { name: "Checkout", icon: DoorOpen, href: "/checkout" },
  { name: "Inspections", icon: ClipboardCheck, href: "/inspections" },
  { name: "Units", icon: Building2, href: "/units" },
  { name: "Readiness Map", icon: Map, href: "/readiness-map" },
  { name: "Issues", icon: TriangleAlert, href: "/issues" },
  { name: "Tasks", icon: ListTodo, href: "/tasks" },
  { name: "Vendors", icon: Wrench, href: "/vendors" },
  { name: "Administration", icon: Settings, href: "/administration" },
  { name: "AI Assistant", icon: Bot, href: "/assistant" },
  { name: "Pilot Guide", icon: Compass, href: "/pilot" },
  { name: "Feedback", icon: MessageSquarePlus, href: "/feedback" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md lg:hidden">
        <div className="flex h-16 items-center gap-3 px-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-cyan-600 font-bold text-slate-950 shadow-[0_0_20px_-4px_rgba(34,211,238,0.6)]">
            H
          </div>
          <div className="min-w-0">
            <p className="font-semibold leading-tight">HousingOps</p>
            <p className="text-xs text-slate-500">Operations Platform</p>
          </div>
        </div>

        <nav className="scrollbar-thin flex gap-2 overflow-x-auto px-4 pb-3">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "bg-cyan-500 text-slate-950"
                    : "border border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                <Icon size={15} />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </header>

      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-800/80 bg-slate-900/95 backdrop-blur lg:flex">
        <div className="flex h-20 shrink-0 items-center border-b border-slate-800 px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-cyan-600 font-bold text-slate-950 shadow-[0_0_24px_-4px_rgba(34,211,238,0.6)]">
            H
          </div>

          <div className="ml-3">
            <p className="font-semibold">HousingOps</p>
            <p className="text-xs text-slate-500">Operations Platform</p>
          </div>
        </div>

        <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto p-4">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? "bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-950/30"
                    : "text-slate-400 hover:bg-slate-800/80 hover:text-white"
                }`}
              >
                {active ? (
                  <span className="absolute -left-4 h-6 w-1 rounded-r-full bg-cyan-300" aria-hidden />
                ) : null}
                <Icon
                  size={19}
                  className={active ? "" : "transition-transform duration-150 group-hover:scale-110"}
                />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-slate-800 p-4">
          <AccountPanel />
        </div>
      </aside>
    </>
  );
}
