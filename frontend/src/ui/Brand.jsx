export default function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-ui bg-ink text-base font-extrabold text-on-ink">
        e
      </span>
      <p className="text-base font-extrabold tracking-tight text-ink max-sm:hidden">my-editor</p>
    </div>
  );
}
