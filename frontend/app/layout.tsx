import type { Metadata } from "next";
import { Barlow, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "SparePulse Nagpur — Industrial Emergency Spare Network",
  description:
    "Connect stalled production lines in Hingna MIDC, MIHAN, and Butibori directly with nearby factory storerooms, local dealers, and verified repair hubs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${barlow.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try { if (localStorage.getItem('sparepulse_theme') === 'dark') { document.documentElement.classList.add('dark'); } } catch (e) {}`,
          }}
        />
      </head>
      <body className="bg-[#F4F6F9] dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100 antialiased flex flex-col min-h-screen transition-colors duration-150 font-sans">
        {children}
      </body>
    </html>
  );
}
