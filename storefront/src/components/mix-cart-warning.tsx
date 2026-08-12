export function MixCartWarning({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="border border-accent bg-accent/[0.08] rounded-md p-3.5 mb-[18px] flex justify-between items-start gap-3">
      <div>
        <div className="font-semibold text-accent-700 mb-1">Nggak bisa digabung</div>
        <div className="text-[13px] opacity-80">
          Keranjang nggak bisa mencampur barang Ready Stock dengan Pre-Order dalam satu order.
          Selesaikan checkout salah satu dulu, ya.
        </div>
      </div>
      <button
        onClick={onDismiss}
        aria-label="Tutup"
        className="bg-transparent border-none cursor-pointer text-accent-700"
      >
        ✕
      </button>
    </div>
  );
}
