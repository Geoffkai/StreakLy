import { useRef, useState, type ReactNode, type Ref } from "react";
import {
  CaretRightIcon,
  CheckCircleIcon,
  LockKeyIcon,
  SignOutIcon,
  TrashIcon,
  type Icon,
} from "@phosphor-icons/react";
import { HEADING, SHEET } from "../ui/classes";
import ChangePassword from "./ChangePassword";
import DeleteAccount from "./DeleteAccount";
import LogoutConfirm from "./LogoutConfirm";

type Panel = "password" | "logout" | "delete";

type RowProps = {
  id: Panel;
  label: string;
  icon: Icon;
  open: boolean;
  danger?: boolean;
  onToggle: () => void;
  onClose: () => void;
  buttonRef: Ref<HTMLButtonElement>;
  children: ReactNode;
};

function AccountRow({ id, label, icon: RowIcon, open, danger, onToggle, onClose, buttonRef, children }: RowProps) {
  return (
    <li>
      <button
        type="button"
        ref={buttonRef}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={onToggle}
        // inset outline: the list clips its corners, so an outside ring would be cut off
        className={`flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left font-[650] transition hover:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ember-ink ${danger ? "text-danger" : ""}`}
      >
        <RowIcon aria-hidden className="size-5 shrink-0" />
        <span className="min-w-0 flex-1 break-words">{label}</span>
        <CaretRightIcon
          aria-hidden
          className={`size-5 shrink-0 text-ink-3 transition motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
        />
      </button>
      {open && (
        // Escape anywhere inside the panel closes it, like Cancel
        <div
          id={`${id}-panel`}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
          }}
          className="px-4 pt-1 pb-4"
        >
          {children}
        </div>
      )}
    </li>
  );
}

export default function AccountSettings({ email }: { email: string }) {
  const [open, setOpen] = useState<Panel | null>(null); // one panel at a time keeps the list calm
  const [status, setStatus] = useState("");
  const passwordRef = useRef<HTMLButtonElement>(null);
  const logoutRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const rowRefs = { password: passwordRef, logout: logoutRef, delete: deleteRef };

  function toggle(panel: Panel) {
    setStatus("");
    setOpen(open === panel ? null : panel);
  }

  // the row stays on screen, so focus can go straight back to it
  function close(panel: Panel) {
    setOpen(null);
    rowRefs[panel].current?.focus();
  }

  return (
    <section aria-labelledby="account-h" className="mt-7">
      <h2 id="account-h" className={`${HEADING} text-[18px]`}>
        Account
      </h2>
      <ul className={`mt-3 divide-y divide-line overflow-clip ${SHEET}`}>
        <AccountRow
          id="password"
          label="Change password"
          icon={LockKeyIcon}
          open={open === "password"}
          onToggle={() => toggle("password")}
          onClose={() => close("password")}
          buttonRef={passwordRef}
        >
          <ChangePassword
            email={email}
            onChanged={(othersLoggedOut) => {
              close("password");
              setStatus(
                othersLoggedOut
                  ? "Password changed. Other devices were logged out."
                  : "Password changed.",
              );
            }}
            onCancel={() => close("password")}
          />
        </AccountRow>
        <AccountRow
          id="logout"
          label="Log out"
          icon={SignOutIcon}
          open={open === "logout"}
          onToggle={() => toggle("logout")}
          onClose={() => close("logout")}
          buttonRef={logoutRef}
        >
          <LogoutConfirm onCancel={() => close("logout")} />
        </AccountRow>
        <AccountRow
          id="delete"
          label="Delete account"
          icon={TrashIcon}
          danger
          open={open === "delete"}
          onToggle={() => toggle("delete")}
          onClose={() => close("delete")}
          buttonRef={deleteRef}
        >
          <DeleteAccount onCancel={() => close("delete")} />
        </AccountRow>
      </ul>

      {/* always rendered so screen readers hear the message when it appears */}
      <p role="status" className="text-[13px] font-semibold text-ink-2">
        {status && (
          <span className="mt-2.5 flex items-center gap-1.5">
            <CheckCircleIcon aria-hidden className="size-4 text-sage" />
            {status}
          </span>
        )}
      </p>
    </section>
  );
}
