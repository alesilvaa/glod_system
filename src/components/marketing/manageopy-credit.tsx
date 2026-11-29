import Image from "next/image";
import { ArrowUpRight } from "lucide-react";

export function ManageopyCredit() {
  return (
    <a href="https://www.manageopy.com/" className="glod-brand-credit">
      <span>Un producto de</span>
      <span className="glod-brand-partner">
        <Image src="/manageopy-mark.webp" alt="" width={19} height={14} unoptimized />
        <strong>Manageopy</strong>
      </span>
      <ArrowUpRight aria-hidden />
    </a>
  );
}
