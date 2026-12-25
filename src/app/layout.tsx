import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Twiggy Genie — Order food from any AI assistant, over MCP",
  description:
    "AI-powered Indian food ordering platform with a Commerce API, authenticated remote MCP server, and Genie chat agent backed by code-level diet, allergen, and confirmation guardrails.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-editorial text-[#1C1612] selection:bg-[#E8501A]/15 selection:text-[#1C1612]">
        {children}
      </body>
    </html>
  );
}
