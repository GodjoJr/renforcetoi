"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, CalendarDays, BarChart3, User, Users } from "lucide-react";
import clsx from "clsx";
import { useMessagesAdmin } from "@/lib/etatAdmin";

const TABS = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/planning", label: "Planning", icon: CalendarDays },
  { href: "/statistiques", label: "Stats", icon: BarChart3 },
  { href: "/club", label: "Club", icon: Users },
  { href: "/profil", label: "Profil", icon: User },
];

export default function BottomNav() {
  const pathname = usePathname();
  const messages = useMessagesAdmin((s) => s.nombre);
  if (pathname.startsWith("/login") || pathname.startsWith("/reinitialiser")) return null;
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href) || (href === "/planning" && pathname.startsWith("/entrainement"));
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className={clsx(
                  "flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors",
                  active ? "text-orange-600" : "text-neutral-400"
                )}
              >
                <span className="relative inline-flex">
                  <Icon size={22} strokeWidth={active ? 2.4 : 2} />
                  {href === "/profil" && messages > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-[#1a1a1d]">
                      {messages > 9 ? "9+" : messages}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
