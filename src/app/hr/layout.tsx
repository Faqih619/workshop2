import AppShell from "@/components/layouts/appshell";

export default function HrLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <AppShell role="hr">{children}</AppShell>;
}
