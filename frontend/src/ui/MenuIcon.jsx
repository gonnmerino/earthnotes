import {menuIcon} from "../utils/menuStyles.js";
import {hasIcon} from "../utils/iconPaths.js";
import Icon from "./Icon.jsx";

export default function MenuIcon({icon, compact = false, className = ""}) {
  const size = compact ? "!h-7 !w-7 !text-xs" : "";
  return <span className={`${menuIcon} ${size} ${className}`}>{hasIcon(icon) ? <Icon name={icon} size={compact ? 16 : 18}/> : icon}</span>;
}
