import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Daypage — a calm calendar for your days",
  description: "Daypage is a fictional reference calendar inspired by Notion Calendar. Plan weeks, protect focus time, and keep meeting notes together.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
