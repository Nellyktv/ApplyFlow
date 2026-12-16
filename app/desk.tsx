"use client";
import { ChevronLeft, LogOut, Menu } from "lucide-react";
import { accountRequest } from "./account";
import { Logo, tabs } from "./nav";
import { useDesk, type Initial } from "./desk/state";
import { Overview } from "./desk/overview";
import { Jobs } from "./desk/jobs";
import { Board } from "./desk/board";
import { Profile } from "./desk/profile";
import { Assistant } from "./desk/assistant";
import { Analytics } from "./desk/analytics";
import { Settings } from "./desk/settings";
import { Modals } from "./desk/modals";

export function Desk({
  initial,
  first,
  exit,
}: {
  initial: Initial;
  first: number;
  exit: () => void;
}) {
  const desk = useDesk(initial, first, exit);
  const {
    name,
    logout,
    demo,
    w,
    version,
    changed,
    tab,
    modal,
    setModal,
    busy,
    toast,
    navigate,
    leave,
    save,
  } = desk;
  return (
    <div className="desk">
      <aside inert={!!modal}>
        <Logo />
        {tabs.map(([name, Icon], i) => (
          <button
            key={name}
            onClick={() => navigate(i)}
            className={i === tab ? "active" : ""}
          >
            <Icon />
            {name}
          </button>
        ))}
        <button onClick={leave}>
          <ChevronLeft />
          На главную
        </button>
      </aside>
      <main inert={!!modal}>
        <div className="screenhead">
          <button
            className="deskMenu"
            aria-haspopup="dialog"
            aria-label="Разделы кабинета"
            onClick={() => setModal("menu")}
          >
            <Menu />
          </button>
          <strong>{tabs[tab][0]}</strong>
          <span />
          {demo ? (
            <button className="ai" onClick={exit}>
              Закрыть демо
            </button>
          ) : (
            <>
              <button
                className={changed || !version ? "primary" : "secondary"}
                disabled={busy || (!!version && !changed)}
                onClick={save}
              >
                {!version
                  ? "Создать профиль"
                  : changed
                    ? "Сохранить"
                    : "Сохранено"}
              </button>
              {logout === "/api/logout" ? (
                <button
                  aria-label="Выйти из аккаунта"
                  title="Выйти из аккаунта"
                  disabled={busy}
                  onClick={() => {
                    if (
                      changed &&
                      !confirm("Выйти и потерять несохранённые изменения?")
                    )
                      return;
                    void desk.run(async () => {
                      await accountRequest("logout");
                      exit();
                    });
                  }}
                >
                  <LogOut />
                </button>
              ) : (
                <a title="Выйти из аккаунта" href={logout} target="_top">
                  <LogOut />
                </a>
              )}
            </>
          )}
        </div>
        <div className="space">
          <small className="context">
            {demo
              ? "Демо · Без отправки и расходов на AI"
              : name +
                " · " +
                (changed ? "Изменения не сохранены" : "Личный кабинет")}
            {w.role ? " · " + w.role : ""}
          </small>
          {tab === 0 && <Overview desk={desk} />}
          {tab === 1 && <Jobs desk={desk} />}
          {tab === 2 && <Board desk={desk} />}
          {tab === 3 && <Profile desk={desk} />}
          {tab === 4 && <Assistant desk={desk} />}
          {tab === 5 && <Analytics desk={desk} />}
          {tab === 6 && <Settings desk={desk} />}
        </div>
      </main>
      <Modals desk={desk} />
      {(toast || busy) && (
        <div className="toast" role="status">
          {busy ? "Обработка…" : toast}
        </div>
      )}
    </div>
  );
}
