import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { Toaster } from "react-hot-toast";
import { CancelHoverEffects } from "@/shared/ui/CancelHoverEffects";
import { GlobalHorizontalDragScroll } from "@/shared/ui/GlobalHorizontalDragScroll";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "Maruthi Motors Yamaha | Vehicle Inventory Management",
  description: "Vehicle inventory and showroom yard management system for Yamaha Tirupattur MMC.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} ${poppins.className}`}>
      <head>
        <link rel="icon" href="/logo.png" />
      </head>
      <body className={`${poppins.className} font-sans antialiased bg-slate-50 text-slate-900 min-h-screen`}>
        <CancelHoverEffects />
        <GlobalHorizontalDragScroll />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: "#1e293b",
              color: "#f8fafc",
              fontSize: "14px",
              fontFamily: "var(--font-sans)",
              borderRadius: "8px",
            },
            success: {
              iconTheme: {
                primary: "#10b981",
                secondary: "#ffffff",
              },
            },
            error: {
              iconTheme: {
                primary: "#ef4444",
                secondary: "#ffffff",
              },
            },
          }}
        />
        {children}
      </body>
    </html>
  );
}
