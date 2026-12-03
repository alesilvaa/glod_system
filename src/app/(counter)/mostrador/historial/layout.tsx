import { HistoryTabs } from "@/components/layout/history-tabs";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <HistoryTabs />
      {children}
    </>
  );
}
