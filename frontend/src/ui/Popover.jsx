import {useEffect} from "react";
import {glass} from "../utils/menuStyles.js";

export default function Popover({onClose, children}) {
  useEffect(() => {
    const onKeyDown = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <>
      <div onClick={onClose} aria-hidden="true" className="fixed inset-0 z-10"/>
      <div className={`absolute right-6 top-16 z-20 w-[calc(100vw-3rem)] max-w-sm rounded-ui p-6 text-ink ${glass} animate-sheet`}>
        {children}
      </div>
    </>
  );
}
