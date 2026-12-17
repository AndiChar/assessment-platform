import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Assessment Platform",
  description: "Анонимный аудит компании перед внедрением AI-TaskFlow",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}