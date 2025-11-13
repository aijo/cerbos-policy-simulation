import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "RBAC/ABAC/ReBAC Simulator",
  description: "Simulate authorization decisions",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="container py-6">
          <header className="mb-6">
            <h1 className="text-2xl font-semibold">RBAC/ABAC/ReBAC Simulator</h1>
            <p className="text-sm text-muted-foreground">Simulate authorization decisions</p>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}

