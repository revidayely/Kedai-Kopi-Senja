import type { Metadata } from "next";
import "./globals.css";

export const Metadata: Metadata = {
  title:"Kedai Kopi Senja",
  description: "Sistem pengelolaan kedai kopi senja",
};

export default function RootLayout({
  children,
}: Readonly<{children: React.ReactNode}>) {
  return (
    <html lang="id">
      <body>
        {children}
      </body>
    </html>
  );
}