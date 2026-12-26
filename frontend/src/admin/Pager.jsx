import Icon from "../ui/Icon.jsx";

const pageButton = "grid h-11 w-11 cursor-pointer place-items-center rounded-ui bg-tint text-ink-soft transition-[transform,scale,color,background-color,box-shadow] duration-500 ease-expo hover:text-ink active:scale-90 active:duration-100 disabled:cursor-default disabled:opacity-40"

export default function Pager({data, size, noun, onPage}) {
  if (!data) return null

  const first = (data.page - 1) * size + 1
  const last = first + data.items.length - 1

  return (
    <footer className="flex items-center justify-between gap-4">
      <p className="text-sm font-semibold text-ink-faint">
        {data.total === 0 ? `0 ${noun}` : `${first}–${last} de ${data.total}`}
      </p>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Página anterior" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)} className={pageButton}>
          <Icon name="chevronLeft"/>
        </button>
        <p className="min-w-16 text-center text-sm font-bold text-ink">{data.page} / {data.pages}</p>
        <button type="button" aria-label="Página siguiente" disabled={data.page >= data.pages} onClick={() => onPage(data.page + 1)} className={pageButton}>
          <Icon name="chevronRight"/>
        </button>
      </div>
    </footer>
  );
}
