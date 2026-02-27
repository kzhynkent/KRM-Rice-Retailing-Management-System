"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/inventory", label: "Inventory" },
  { href: "/sales", label: "Sales" },
  { href: "/customers", label: "Customers" },
  { href: "/debts", label: "Debts (Utang)", roles: ["owner"] },
  { href: "/branches", label: "Branches", roles: ["owner"] },
  { href: "/users", label: "Users", roles: ["owner"] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const filteredNav = navItems.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role))
  );

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-gray-900 font-sans">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="text-xl font-bold tracking-tight text-gray-900 hover:text-gray-700 transition-colors flex items-center gap-2">
            <div className="w-8 h-8 bg-green-700 rounded-md flex items-center justify-center text-white text-sm font-bold shadow-sm">KR</div>
            <span>KRM Rice Retailing</span>
          </Link>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-600 font-medium">
                {user?.fullName?.charAt(0).toUpperCase() || "U"}
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-gray-900 leading-none">
                  {user?.fullName}
                </span>
                <span className="text-xs text-gray-500 mt-1 capitalize leading-none">
                  {user?.role.replace("_", " ")}
                </span>
              </div>
            </div>
            <div className="h-5 w-px bg-gray-200"></div>
            <button
              onClick={() => {
                logout();
                router.push("/login");
              }}
              className="text-sm font-medium text-gray-500 hover:text-red-600 transition-colors"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="flex mx-auto max-w-[1600px]">
        {/* Sidebar */}
        <aside className="hidden w-64 flex-col border-r border-gray-200 bg-white md:flex min-h-[calc(100vh-4rem)]">
          <nav className="flex-1 px-4 py-6 space-y-1.5">
            {filteredNav.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${isActive
                    ? "bg-green-50 text-green-700 font-semibold"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                    }`}
                >
                  {/* Active Indicator Line */}
                  {isActive && (
                    <div className="absolute left-2 w-1 h-5 bg-green-600 rounded-full" />
                  )}
                  <span className={isActive ? "ml-2" : "ml-2 group-hover:translate-x-0.5 transition-transform"}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          <div className="mx-auto max-w-6xl">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
