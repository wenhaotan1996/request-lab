import { btnIcon, btnOutline, input, kbd } from "@/lib/ui";
type Props = {
  onMenu: () => void;
  envs: { id: string; name: string }[];
  active: string;
  onEnv: (id: string) => void;
  onManage: () => void;
  missing: number;
  sidebarOpen: boolean;
  dark: boolean;
  onTheme: () => void;
  onSettings: () => void;
  onPalette: () => void;
  onShortcuts: () => void;
};

export default function TopBar({
  onMenu,
  envs,
  active,
  onEnv,
  onManage,
  missing,
  sidebarOpen,
  dark,
  onTheme,
  onSettings,
  onPalette,
  onShortcuts,
}: Props) {
  return (
    <header className="flex h-12 flex-none items-center gap-2 border-b border-ln bg-pn px-2.5 max-[699px]:gap-1">
      <button
        id="menuBtn"
        className={btnIcon}
        aria-label="Toggle sidebar"
        aria-expanded={sidebarOpen}
        onClick={onMenu}
      >
        ☰
      </button>
      <div className="flex items-center gap-2 text-sm font-semibold">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <rect width="24" height="24" rx="6" fill="var(--acc)" />
          <path
            d="M8 7h5a3 3 0 010 6H8m4 0l4 4"
            fill="none"
            stroke="var(--acc-i)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
        <b className="text-sm font-semibold max-[699px]:hidden">Request Lab</b>
      </div>
      {/* <button className={`${btnOutline} max-[699px]:hidden`}>Northwind API ▾</button> */}
      <button
        className={`mx-auto inline-flex h-8 min-h-8 max-w-[420px] flex-1 cursor-pointer items-center justify-start gap-1.5 rounded-md border border-ln px-2 text-mut hover:bg-hov max-[699px]:ml-auto max-[699px]:mr-0 max-[699px]:w-9 max-[699px]:flex-none max-[699px]:justify-center max-[699px]:px-0`}
        aria-label="Search or run a command"
        onClick={onPalette}
      >
        <span aria-hidden="true" className="max-[699px]:text-xl max-[699px]:leading-none">⌕</span>
        <span className="max-[699px]:hidden">Search or run a command</span>
        <kbd className={`${kbd} ml-auto max-[699px]:hidden`}>⌘K</kbd>
      </button>
      <select
        className={`${input} font-medium`}
        aria-label="Active environment"
        value={active}
        onChange={(e) => onEnv(e.target.value)}
      >
        {envs.map((e) => (
          <option key={e.id} value={e.id}>
            {e.name}
          </option>
        ))}
      </select>
      <button
        className={`${btnIcon} border-ln! tip ${missing ? "text-warn" : ""}`}
        data-tip="Manage environments"
        aria-label={
          missing
            ? `Manage environments (${missing} missing variables)`
            : "Manage environments"
        }
        onClick={onManage}
      >
        {missing ? "⚠" : "{ }"}
      </button>
      <button
        className={`${btnIcon} max-[699px]:hidden tip`}
        data-tip="Toggle theme"
        aria-label={`Switch to ${dark ? "light" : "dark"} theme`}
        onClick={onTheme}
      >
        ◐
      </button>
      <button
        className={`${btnIcon} max-[1023px]:hidden tip`}
        data-tip="Keyboard shortcuts"
        aria-label="Keyboard shortcuts"
        onClick={onShortcuts}
      >
        ⌨
      </button>
      <button
        className={`${btnIcon} tip`}
        data-tip="Settings"
        aria-label="Settings"
        onClick={onSettings}
      >
        ⚙
      </button>
      {/* <span
        className="grid size-[26px] flex-none place-items-center rounded-full bg-acc-bg text-[11px] font-semibold text-acc"
        title="Local workspace"
      >
        LW
      </span> */}
    </header>
  );
}
