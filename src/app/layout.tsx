import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";

// Fonts are bundled from npm (fontsource) so builds do not depend on fonts.googleapis.com.

export const metadata: Metadata = {
    title: "Off-Radar | The Real Truth About Tech Salaries & Job Offers",
    description: "Decode your job offer with Off-Radar. Compare real in-hand salaries, verify company culture signals, and calculate true ROI. Built for India's engineering talent to make informed career decisions.",
    keywords: ["CTC Calculator", "Tech Salaries India", "Job Offer Comparison", "In-hand Salary", "Startup vs MNC", "Engineering Careers", "Off-Radar"],
    icons: {
        icon: '/icon.png',
        apple: '/apple-icon.png',
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" suppressHydrationWarning className="dark">
            <body suppressHydrationWarning className="min-h-screen bg-background font-sans antialiased">
                <AuthProvider>
                    {children}
                </AuthProvider>
            </body>
        </html>
    );
}
