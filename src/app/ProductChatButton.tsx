import { MessageCirclePlus } from "lucide-react";
import { Link } from "react-router-dom";

export function ProductChatButton() {
  return (
    <Link
      to="/inventory/new?chat=1"
      state={{ fromProductChatButton: true }}
      aria-label="Open product chat"
      title="Add product by chat"
      className="fixed bottom-[calc(5.4rem+env(safe-area-inset-bottom))] right-4 z-30 grid size-14 place-items-center rounded-full bg-teal-700 text-white shadow-lg shadow-teal-950/20 ring-2 ring-white transition hover:bg-teal-800 active:scale-95 lg:bottom-6 lg:right-6 print:hidden"
    >
      <MessageCirclePlus size={27} strokeWidth={2} aria-hidden />
    </Link>
  );
}
