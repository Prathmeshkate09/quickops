import "./globals.css";

export const metadata = {
  title: "Request queue | QuickOps",
  description:
    "Triage operational requests and assign work by skill and capacity.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
