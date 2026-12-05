"use client";
import dynamic from "next/dynamic";

// the 3D scene touches window and canvas, so it only renders in the browser
const WarehouseScreen = dynamic(() => import("@/features/warehouse/WarehouseScreen").then((m) => m.WarehouseScreen), {
  ssr: false,
  loading: () => <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-sm text-zinc-400">Loading the distribution centre…</div>,
});

export default function WarehousePage() {
  return <WarehouseScreen />;
}
