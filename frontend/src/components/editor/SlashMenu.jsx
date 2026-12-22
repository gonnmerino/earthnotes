import {forwardRef, useEffect, useImperativeHandle, useRef, useState} from "react";
import {menuItemActive, menuItemCompact, menuSurface, menuTitle, sectionLabel} from "../../utils/menuStyles.js";
import MenuIcon from "../../ui/MenuIcon.jsx";
import {useI18n} from "../../i18n/useI18n.js";

export const SlashMenu = forwardRef((props, ref) => {
  const {t} = useI18n();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const listRef = useRef(null);

  const selectItem = (index) => {
    const item = props.items[index]
    if (item) {
      props.command(item);
    }
  }

  useEffect(() => {
    setSelectedIndex(0);
  }, [props.items]);

  useEffect(() => {
    listRef.current
      ?.querySelector('[data-selected="true"]')
      ?.scrollIntoView({block: "nearest"});
  }, [selectedIndex]);

  useImperativeHandle(ref, () => ({
    onKeyDown: ({event}) => {
      if (!props.items.length) return false;

      if (event.key === "ArrowUp") {
        setSelectedIndex((selectedIndex - 1 + props.items.length) % props.items.length);
        return true;
      }
      if (event.key === "ArrowDown") {
        setSelectedIndex((selectedIndex + 1) % props.items.length);
        return true;
      }
      if (event.key === "Enter") {
        selectItem(selectedIndex);
        return true;
      }
      return false;
    },
  }));

  return (
    <div
      ref={listRef}
      role="listbox"
      className={`${menuSurface} scroll-soft flex max-h-[min(20rem,45dvh)] w-64 max-w-[calc(100vw-1.5rem)] flex-col overflow-y-auto`}
    >
      {props.items.length ? (
        props.items.map((item, index) => {
          const isSelected = index === selectedIndex;
          const showGroup = index === 0 || props.items[index - 1].group !== item.group;

          return (
            <div key={item.title}>
              {showGroup && (
                <p className={`${sectionLabel} px-2 pb-1 ${index === 0 ? "pt-1" : "pt-3"}`}>{t(item.group)}</p>
              )}
              <button
                type="button"
                role="option"
                aria-selected={isSelected}
                data-selected={isSelected}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectItem(index);
                }}
                onMouseEnter={() => setSelectedIndex(index)}
                className={`${menuItemCompact} ${isSelected ? menuItemActive : ""}`}
              >
                <MenuIcon icon={item.icon} compact/>
                <span className={`${menuTitle} truncate`}>{t(item.title)}</span>
              </button>
            </div>
          );
        })
      ) : (
        <p className="px-2 py-6 text-center text-sm font-semibold text-ink-faint">
          {t("No hay comandos que coincidan")}
        </p>
      )}
    </div>
  );
});
