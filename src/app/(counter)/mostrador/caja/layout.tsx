import { CashTabs } from "@/components/layout/cash-tabs";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CashTabs />
      {children}
    </>
  );
}
