"use client";

import { HorizontalNav } from "@/components/layout/horizontal-nav";
import { usePathname } from "next/navigation";

export default function MainLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();

    // Keyed on the pathname so each route fades in on navigation (tailwindcss-animate classes).
    return (
        <div className="flex flex-col min-h-screen">
            <HorizontalNav />
            <main
                key={pathname}
                className="flex-1 overflow-auto bg-white dark:bg-[#191919] animate-in fade-in duration-200 ease-out"
            >
                {children}
            </main>
        </div>
    );
}
